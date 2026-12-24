import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { computeRoomAvailability } from "@/lib/room-availability";
import { createAndPushNotification, notifyBatchCRs } from "@/lib/push";
import { sendUrgentSms } from "@/lib/sms";
import {
  formatTime12h,
  getDayOfWeekFromDateStr,
  isValidDateStr,
  isValidTimeStr,
  parseDateOnly,
  RU_DAYS,
  timesOverlap,
  type RuDay,
} from "@/lib/utils";

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const batchId = searchParams.get("batchId");

  const where: Record<string, unknown> = {};
  if (user.role === "CR") {
    if (!user.batchId) {
      return NextResponse.json({ ok: true, changes: [] });
    }
    where.batchId = user.batchId;
  } else if (batchId) {
    where.batchId = batchId;
  } else if (user.role === "TEACHER" && searchParams.get("mine") === "true") {
    where.teacherId = user.id;
  }

  const changes = await prisma.scheduleChange.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: 40,
    include: {
      course: true,
      teacher: { select: { id: true, name: true, designation: true } },
      batch: true,
      room: true,
      routineSlot: true,
    },
  });

  return NextResponse.json({ ok: true, changes });
}

const scheduleChangeSchema = z.object({
  type: z.enum(["CANCEL", "RESCHEDULE", "EXTRA"]),
  routineSlotId: z.string().optional().nullable(),
  courseId: z.string().min(1),
  originalDate: z
    .string()
    .refine(isValidDateStr, "Valid YYYY-MM-DD originalDate required")
    .optional()
    .nullable(),
  targetDate: z.string().refine(isValidDateStr, "Valid YYYY-MM-DD targetDate required"),
  newStartTime: z
    .string()
    .refine(isValidTimeStr, "Valid 24-hour HH:MM start time required")
    .optional()
    .nullable(),
  newEndTime: z
    .string()
    .refine(isValidTimeStr, "Valid 24-hour HH:MM end time required")
    .optional()
    .nullable(),
  roomId: z.string().optional().nullable(),
  reason: z.string().max(250).optional().nullable(),
  sendSms: z.boolean().optional().default(false),
});

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user || (user.role !== "TEACHER" && user.role !== "ADMIN")) {
    return NextResponse.json(
      { ok: false, error: "Only Teachers and Admins can update class schedules" },
      { status: 403 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = scheduleChangeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: parsed.error.issues[0]?.message || "Invalid input" },
      { status: 400 }
    );
  }

  const {
    type,
    routineSlotId,
    courseId,
    originalDate,
    targetDate,
    newStartTime,
    newEndTime,
    roomId,
    reason,
    sendSms,
  } = parsed.data;

  if (type === "RESCHEDULE" && !originalDate) {
    return NextResponse.json(
      { ok: false, error: "originalDate (YYYY-MM-DD) is required when rescheduling a class" },
      { status: 400 }
    );
  }

  const course = await prisma.course.findUnique({
    where: { id: courseId },
    include: { batch: true, teacher: true },
  });

  if (!course) {
    return NextResponse.json({ ok: false, error: "Course not found" }, { status: 404 });
  }

  if (user.role === "TEACHER" && course.teacherId !== user.id) {
    return NextResponse.json(
      { ok: false, error: "You can only reschedule or cancel your own courses" },
      { status: 403 }
    );
  }

  if (routineSlotId) {
    const slotExists = await prisma.routineSlot.findUnique({
      where: { id: routineSlotId },
      select: { id: true, courseId: true },
    });
    if (!slotExists) {
      return NextResponse.json({ ok: false, error: "Routine slot not found" }, { status: 404 });
    }
  }

  let selectedRoomName = "";
  if (roomId) {
    const roomRecord = await prisma.room.findUnique({
      where: { id: roomId },
      select: { id: true, roomNumber: true },
    });
    if (!roomRecord) {
      return NextResponse.json({ ok: false, error: "Selected room not found" }, { status: 404 });
    }
    selectedRoomName = roomRecord.roomNumber;
  }

  if (type === "RESCHEDULE" || type === "EXTRA") {
    if (!roomId || !newStartTime || !newEndTime) {
      return NextResponse.json(
        {
          ok: false,
          error: "Room, Start Time, and End Time are required for Reschedule / Extra Class",
        },
        { status: 400 }
      );
    }
    if (newStartTime >= newEndTime) {
      return NextResponse.json(
        { ok: false, error: "End time must be after start time" },
        { status: 400 }
      );
    }

    const sameDateRescheduleSlotId =
      type === "RESCHEDULE" && routineSlotId && originalDate === targetDate
        ? routineSlotId
        : undefined;

    // 1. Room double-booking prevention (respects shared outdoor venues + excludes self on same-day reschedule)
    const { occupiedRooms, freeRooms } = await computeRoomAvailability({
      dateStr: targetDate,
      startTime: newStartTime,
      endTime: newEndTime,
      excludeRoutineSlotId: sameDateRescheduleSlotId,
    });

    const conflictRoom = occupiedRooms.find((r) => r.id === roomId);
    if (conflictRoom) {
      return NextResponse.json(
        {
          ok: false,
          error: `Double-booking prevented: ${conflictRoom.roomNumber} is occupied by ${conflictRoom.conflict.courseCode} (${conflictRoom.conflict.time}) on ${targetDate}`,
        },
        { status: 409 }
      );
    }

    // 2. Batch & Teacher conflict prevention on targetDate
    const targetDateObj = parseDateOnly(targetDate);
    const targetDayOfWeek = getDayOfWeekFromDateStr(targetDate);
    const dateChanges = await prisma.scheduleChange.findMany({
      where: {
        OR: [{ targetDate: targetDateObj }, { originalDate: targetDateObj }],
      },
      include: {
        course: true,
        teacher: { select: { id: true, name: true } },
        batch: true,
        room: true,
      },
    });

    const vacatedSlotIds = new Set<string>();
    if (sameDateRescheduleSlotId) vacatedSlotIds.add(sameDateRescheduleSlotId);
    for (const ch of dateChanges) {
      if (
        ch.type === "CANCEL" &&
        ch.routineSlotId &&
        ch.targetDate.getTime() === targetDateObj.getTime()
      ) {
        vacatedSlotIds.add(ch.routineSlotId);
      }
      if (
        ch.type === "RESCHEDULE" &&
        ch.routineSlotId &&
        ch.originalDate &&
        ch.originalDate.getTime() === targetDateObj.getTime()
      ) {
        vacatedSlotIds.add(ch.routineSlotId);
      }
    }

    if ((RU_DAYS as readonly string[]).includes(targetDayOfWeek)) {
      const sameDayRoutine = await prisma.routineSlot.findMany({
        where: {
          dayOfWeek: targetDayOfWeek as RuDay,
          OR: [{ batchId: course.batchId }, { teacherId: course.teacherId }],
        },
        include: {
          course: true,
          teacher: { select: { id: true, name: true } },
          batch: true,
          room: true,
        },
      });

      for (const s of sameDayRoutine) {
        if (vacatedSlotIds.has(s.id)) continue;
        if (timesOverlap(newStartTime, newEndTime, s.startTime, s.endTime)) {
          if (s.batchId === course.batchId) {
            return NextResponse.json(
              {
                ok: false,
                error: `Batch conflict: ${s.batch.name} already has ${s.course.code} (${s.startTime}–${s.endTime}) on ${targetDate}`,
              },
              { status: 409 }
            );
          }
          if (s.teacherId === course.teacherId) {
            return NextResponse.json(
              {
                ok: false,
                error: `Teacher conflict: ${s.teacher.name} already has ${s.course.code} in ${s.room.roomNumber} (${s.startTime}–${s.endTime}) on ${targetDate}`,
              },
              { status: 409 }
            );
          }
        }
      }
    }

    for (const ch of dateChanges) {
      if (
        (ch.type === "EXTRA" || ch.type === "RESCHEDULE") &&
        ch.targetDate.getTime() === targetDateObj.getTime() &&
        ch.newStartTime &&
        ch.newEndTime &&
        timesOverlap(newStartTime, newEndTime, ch.newStartTime, ch.newEndTime)
      ) {
        if (ch.batchId === course.batchId) {
          return NextResponse.json(
            {
              ok: false,
              error: `Batch conflict: ${ch.batch.name} already has ${ch.course.code} (${ch.newStartTime}–${ch.newEndTime}) scheduled on ${targetDate}`,
            },
            { status: 409 }
          );
        }
        if (ch.teacherId === course.teacherId) {
          return NextResponse.json(
            {
              ok: false,
              error: `Teacher conflict: ${ch.teacher.name} already has ${ch.course.code} (${ch.newStartTime}–${ch.newEndTime}) scheduled on ${targetDate}`,
            },
            { status: 409 }
          );
        }
      }
    }

    selectedRoomName =
      freeRooms.find((r) => r.id === roomId)?.roomNumber || selectedRoomName || "Assigned Room";
  }

  const created = await prisma.scheduleChange.create({
    data: {
      type,
      routineSlotId: routineSlotId || null,
      courseId: course.id,
      teacherId: course.teacherId,
      batchId: course.batchId,
      roomId: type === "CANCEL" ? roomId || null : roomId!,
      originalDate: originalDate ? parseDateOnly(originalDate) : null,
      targetDate: parseDateOnly(targetDate),
      newStartTime: type === "CANCEL" ? null : newStartTime,
      newEndTime: type === "CANCEL" ? null : newEndTime,
      reason: reason?.trim() || null,
      smsSent: false,
    },
    include: {
      course: true,
      batch: true,
      room: true,
      teacher: { select: { id: true, name: true } },
    },
  });

  // Compose urgent notification message for Batch CR(s)
  let title = "";
  let messageBody = "";

  if (type === "CANCEL") {
    title = `🚫 Class Cancelled — ${course.code}`;
    messageBody = `${course.teacher.name} cancelled ${course.code} (${course.title}) on ${targetDate}.${
      reason ? ` Reason: ${reason}` : ""
    }`;
  } else if (type === "RESCHEDULE") {
    title = `🔄 Class Rescheduled — ${course.code}`;
    messageBody = `${course.code} moved to ${targetDate} (${formatTime12h(
      newStartTime
    )}–${formatTime12h(newEndTime)}) in ${selectedRoomName} by ${course.teacher.name}.${
      reason ? ` Note: ${reason}` : ""
    }`;
  } else {
    title = `➕ Extra Class Scheduled — ${course.code}`;
    messageBody = `Extra class for ${course.code} on ${targetDate} (${formatTime12h(
      newStartTime
    )}–${formatTime12h(newEndTime)}) in ${selectedRoomName} with ${course.teacher.name}.${
      reason ? ` Topic: ${reason}` : ""
    }`;
  }

  // Trigger High-Priority Push Notification (with sound & vibration + requireInteraction) to CR(s)
  const { crs } = await notifyBatchCRs({
    batchId: course.batchId,
    title,
    body: messageBody,
    type: "SCHEDULE_CHANGE",
    url: "/dashboard/cr",
    isUrgent: true,
    scheduleChangeId: created.id,
  });

  // Optional Urgent Bulk SMS to CR(s)
  let smsDispatchedCount = 0;
  if (sendSms && crs.length > 0) {
    for (const cr of crs) {
      const res = await sendUrgentSms(cr.phone, `${title.replace(/^[^\w]+/, "")}: ${messageBody}`);
      if (res.ok) smsDispatchedCount++;
    }
    if (smsDispatchedCount > 0) {
      await prisma.scheduleChange.update({
        where: { id: created.id },
        data: { smsSent: true },
      });
      created.smsSent = true;
    }
  }

  return NextResponse.json({
    ok: true,
    scheduleChange: created,
    notifiedCrsCount: crs.length,
    smsDispatchedCount,
  });
}

// CR 1-Click "Acknowledge & Informed Batch" (CR of matching batch or Admin only)
export async function PATCH(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  if (user.role !== "CR" && user.role !== "ADMIN") {
    return NextResponse.json(
      { ok: false, error: "Only the Batch CR or Department Admin can acknowledge schedule notices" },
      { status: 403 }
    );
  }

  let body: { id?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON payload" }, { status: 400 });
  }

  const id = String(body?.id || "");
  if (!id) {
    return NextResponse.json(
      { ok: false, error: "ScheduleChange id is required" },
      { status: 400 }
    );
  }

  const existing = await prisma.scheduleChange.findUnique({
    where: { id },
    include: { course: true, batch: true },
  });

  if (!existing) {
    return NextResponse.json({ ok: false, error: "Notice not found" }, { status: 404 });
  }

  if (user.role === "CR" && user.batchId !== existing.batchId) {
    return NextResponse.json(
      { ok: false, error: "You can only acknowledge notices for your own batch" },
      { status: 403 }
    );
  }

  const updated = await prisma.scheduleChange.update({
    where: { id },
    data: {
      crAcknowledgedAt: new Date(),
      acknowledgedByName: user.name,
    },
  });

  // Notify Course Teacher immediately that CR confirmed & relayed to the batch
  await createAndPushNotification({
    userId: existing.teacherId,
    title: `✅ CR Confirmed & Informed Batch — ${existing.course.code}`,
    body: `${user.name} (${existing.batch.name} ${user.role === "ADMIN" ? "Admin" : "CR"}) acknowledged your ${existing.type.toLowerCase()} notice and informed the batch.`,
    type: "CR_ACK",
    url: "/dashboard",
    scheduleChangeId: existing.id,
    isUrgent: false,
  });

  return NextResponse.json({ ok: true, scheduleChange: updated });
}

// Undo / Delete a mistaken Schedule Change notice (owning Teacher or Admin)
export async function DELETE(req: Request) {
  const user = await getCurrentUser();
  if (!user || (user.role !== "TEACHER" && user.role !== "ADMIN")) {
    return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ ok: false, error: "ScheduleChange id required" }, { status: 400 });
  }

  const existing = await prisma.scheduleChange.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ ok: false, error: "Schedule change notice not found" }, { status: 404 });
  }

  if (user.role === "TEACHER" && existing.teacherId !== user.id) {
    return NextResponse.json(
      { ok: false, error: "You can only delete your own schedule change notices" },
      { status: 403 }
    );
  }

  await prisma.scheduleChange.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
