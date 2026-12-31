import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { computeRoomAvailability } from "@/lib/room-availability";
import {
  getCourseTeacherIds,
  getTeacherCourseIds,
  isTeacherAssignedToCourse,
} from "@/lib/course-access";
import {
  createAndPushNotification,
  notifyBatchCRs,
  notifyBatchStudents,
  notifyCourseTeachers,
} from "@/lib/push";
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
  const statusFilter = searchParams.get("status");

  const where: Record<string, unknown> = {};

  if (user.role === "STUDENT") {
    // STRICT ISOLATION: Students ONLY see APPROVED_LIVE changes for their own batch
    if (!user.batchId) {
      return NextResponse.json({ ok: true, changes: [] });
    }
    where.batchId = user.batchId;
    where.approvalStatus = "APPROVED_LIVE";
  } else if (user.role === "CR") {
    // CRs ONLY see changes/proposals for their own batch
    if (!user.batchId) {
      return NextResponse.json({ ok: true, changes: [] });
    }
    where.batchId = user.batchId;
  } else if (user.role === "TEACHER") {
    // Teachers (internal & external) see changes for courses they lead OR co-teach
    const myCourseIds = await getTeacherCourseIds(user.id);
    if (batchId) {
      where.batchId = batchId;
    }
    if (searchParams.get("mine") === "true" || !batchId) {
      where.OR = [
        { teacherId: user.id },
        ...(myCourseIds.length > 0 ? [{ courseId: { in: myCourseIds } }] : []),
      ];
    }
  } else if (batchId) {
    where.batchId = batchId;
  }

  if (
    user.role !== "STUDENT" &&
    statusFilter &&
    ["PENDING_TEACHER", "PENDING_CR", "APPROVED_LIVE", "REJECTED"].includes(
      statusFilter
    )
  ) {
    where.approvalStatus = statusFilter;
  }

  const changes = await prisma.scheduleChange.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: 50,
    include: {
      course: {
        include: {
          coTeachers: {
            include: {
              teacher: { select: { id: true, name: true, isExternal: true } },
            },
          },
        },
      },
      teacher: { select: { id: true, name: true, designation: true, isExternal: true } },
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
  targetDate: z
    .string()
    .refine(isValidDateStr, "Valid YYYY-MM-DD targetDate required"),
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
  lessonTopic: z.string().max(500).optional().nullable(),
  sendSms: z.boolean().optional().default(false),
  publishDirectly: z.boolean().optional().default(false),
});

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user || user.role === "STUDENT") {
    return NextResponse.json(
      { ok: false, error: "Only CRs, Teachers, and Admins can propose or update class schedules" },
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
    lessonTopic,
    sendSms,
    publishDirectly,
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

  // Authorization checks per role:
  if (user.role === "CR") {
    if (!user.batchId || course.batchId !== user.batchId) {
      return NextResponse.json(
        { ok: false, error: "CRs can only propose room/schedule updates for their own batch" },
        { status: 403 }
      );
    }
  } else if (user.role === "TEACHER") {
    const allowed = await isTeacherAssignedToCourse(course.id, user.id);
    if (!allowed) {
      return NextResponse.json(
        { ok: false, error: "You can only reschedule or cancel courses assigned to you" },
        { status: 403 }
      );
    }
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

    // 1. Room double-booking prevention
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

    // 2. Batch & Teacher conflict prevention on targetDate (ignoring REJECTED changes)
    const targetDateObj = parseDateOnly(targetDate);
    const targetDayOfWeek = getDayOfWeekFromDateStr(targetDate);
    const dateChanges = await prisma.scheduleChange.findMany({
      where: {
        approvalStatus: { not: "REJECTED" },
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
      if (ch.approvalStatus !== "APPROVED_LIVE") continue;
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
      if (ch.approvalStatus !== "APPROVED_LIVE") continue;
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
      }
    }

    selectedRoomName =
      freeRooms.find((r) => r.id === roomId)?.roomNumber ||
      selectedRoomName ||
      "Assigned Room";
  }

  // Determine Two-Way Approval starting state
  const now = new Date();
  let initialStatus: "PENDING_TEACHER" | "PENDING_CR" | "APPROVED_LIVE";
  if (user.role === "CR") {
    initialStatus = publishDirectly ? "APPROVED_LIVE" : "PENDING_TEACHER";
  } else if (user.role === "ADMIN" && publishDirectly) {
    initialStatus = "APPROVED_LIVE";
  } else {
    initialStatus = "PENDING_CR";
  }

  const created = await prisma.scheduleChange.create({
    data: {
      type,
      routineSlotId: routineSlotId || null,
      courseId: course.id,
      teacherId: user.role === "TEACHER" ? user.id : course.teacherId,
      batchId: course.batchId,
      roomId: type === "CANCEL" ? roomId || null : roomId!,
      originalDate: originalDate ? parseDateOnly(originalDate) : null,
      targetDate: parseDateOnly(targetDate),
      newStartTime: type === "CANCEL" ? null : newStartTime,
      newEndTime: type === "CANCEL" ? null : newEndTime,
      reason: reason?.trim() || null,
      lessonTopic: lessonTopic?.trim() || null,
      smsSent: false,
      approvalStatus: initialStatus,
      proposedById: user.id,
      proposedByRole: user.role,
      teacherApprovedAt:
        user.role === "TEACHER" || (user.role === "ADMIN" && publishDirectly)
          ? now
          : null,
      teacherApprovedByName:
        user.role === "TEACHER" || (user.role === "ADMIN" && publishDirectly)
          ? user.name
          : null,
      crAcknowledgedAt:
        user.role === "CR" || (user.role === "ADMIN" && publishDirectly)
          ? now
          : null,
      acknowledgedByName:
        user.role === "CR" || (user.role === "ADMIN" && publishDirectly)
          ? user.name
          : null,
    },
    include: {
      course: true,
      batch: true,
      room: true,
      teacher: { select: { id: true, name: true } },
    },
  });

  const actionSummary =
    type === "CANCEL"
      ? `CANCEL ${course.code} on ${targetDate}`
      : type === "RESCHEDULE"
      ? `RESCHEDULE ${course.code} to ${targetDate} (${formatTime12h(
          newStartTime
        )}–${formatTime12h(newEndTime)}) in ${selectedRoomName}`
      : `EXTRA CLASS ${course.code} on ${targetDate} (${formatTime12h(
          newStartTime
        )}–${formatTime12h(newEndTime)}) in ${selectedRoomName}`;

  let notifiedCrsCount = 0;
  let notifiedTeachersCount = 0;
  let notifiedStudentsCount = 0;
  let smsDispatchedCount = 0;

  if (initialStatus === "PENDING_TEACHER") {
    // CR proposed -> notify ALL teachers of this course (primary + co-teachers + external)
    const teacherIds = await getCourseTeacherIds(course.id);
    const { notifiedCount } = await notifyCourseTeachers({
      teacherIds,
      title: `⏳ CR Room Proposal Needs Your Approval — ${course.code}`,
      body: `${user.name} (${course.batch.name} CR) proposed: ${actionSummary}.${
        reason ? ` Note: ${reason}` : ""
      } Tap to Approve & Publish Live to students.`,
      type: "SCHEDULE_PROPOSAL",
      url: "/dashboard",
      isUrgent: true,
      scheduleChangeId: created.id,
    });
    notifiedTeachersCount = notifiedCount;
  } else if (initialStatus === "PENDING_CR") {
    // Teacher proposed -> notify Batch CR(s) to confirm & publish live to students
    const { crs } = await notifyBatchCRs({
      batchId: course.batchId,
      title: `⏳ Confirm & Publish — ${course.code} (${type})`,
      body: `${user.name} proposed: ${actionSummary}.${
        reason ? ` Reason: ${reason}` : ""
      } Confirm to publish live to ${course.batch.name} students.`,
      type: "SCHEDULE_CHANGE",
      url: "/dashboard/cr",
      isUrgent: true,
      scheduleChangeId: created.id,
    });
    notifiedCrsCount = crs.length;

    if (sendSms && crs.length > 0) {
      for (const cr of crs) {
        const res = await sendUrgentSms(
          cr.phone,
          `DeptSync RU: ${user.name} proposed ${actionSummary}. Please confirm in CR Portal to publish.`
        );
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
  } else if (initialStatus === "APPROVED_LIVE") {
    // Direct publish (CR direct or Admin direct) -> notify Batch Students + Teacher(s) FYI
    const teacherIds = await getCourseTeacherIds(course.id);
    const topicNote = lessonTopic?.trim() ? ` Topic: ${lessonTopic.trim()}` : "";
    const [{ crs }, { studentsCount }] = await Promise.all([
      notifyBatchCRs({
        batchId: course.batchId,
        title: `📢 Live Schedule Update — ${course.code}`,
        body: `${actionSummary}${reason ? ` • ${reason}` : ""}${topicNote}`,
        type: "SCHEDULE_CHANGE",
        url: "/dashboard/cr",
        isUrgent: true,
        scheduleChangeId: created.id,
      }),
      notifyBatchStudents({
        batchId: course.batchId,
        title: `📢 ${course.code} Schedule Update`,
        body: `${actionSummary}${reason ? ` • ${reason}` : ""}${topicNote}`,
        type: "SCHEDULE_CHANGE",
        url: "/dashboard/student",
        isUrgent: true,
        scheduleChangeId: created.id,
      }),
      user.role === "CR"
        ? notifyCourseTeachers({
            teacherIds,
            title: `ℹ️ CR Published Direct Update — ${course.code}`,
            body: `${user.name} (${course.batch.name} CR) directly posted: ${actionSummary}.${topicNote}`,
            type: "SCHEDULE_LIVE",
            url: "/dashboard",
            isUrgent: false,
            scheduleChangeId: created.id,
          })
        : Promise.resolve(),
    ]);
    notifiedCrsCount = crs.length;
    notifiedStudentsCount = studentsCount;
  }

  return NextResponse.json({
    ok: true,
    scheduleChange: created,
    notifiedCrsCount,
    notifiedTeachersCount,
    notifiedStudentsCount,
    smsDispatchedCount,
  });
}

const patchSchema = z.object({
  id: z.string().min(1),
  action: z.enum(["APPROVE", "REJECT", "COUNTER"]).optional().default("APPROVE"),
  rejectedReason: z.string().max(250).optional().nullable(),
  newStartTime: z.string().refine(isValidTimeStr, "Valid HH:MM start time").optional().nullable(),
  newEndTime: z.string().refine(isValidTimeStr, "Valid HH:MM end time").optional().nullable(),
  roomId: z.string().optional().nullable(),
  lessonTopic: z.string().max(500).optional().nullable(),
  reason: z.string().max(250).optional().nullable(),
});

// Two-Way Approval Handler:
// - CR proposal (PENDING_TEACHER) -> Teacher/Co-Teacher/Admin Approves -> APPROVED_LIVE + notify Batch Students
// - Teacher proposal (PENDING_CR) -> Batch CR/Admin Approves -> APPROVED_LIVE + notify Batch Students
export async function PATCH(req: Request) {
  const user = await getCurrentUser();
  if (!user || user.role === "STUDENT") {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: parsed.error.issues[0]?.message || "Invalid payload" },
      { status: 400 }
    );
  }

  const { id, action, rejectedReason, newStartTime, newEndTime, roomId, lessonTopic, reason } =
    parsed.data;
  const existing = await prisma.scheduleChange.findUnique({
    where: { id },
    include: { course: true, batch: true, room: true },
  });

  if (!existing) {
    return NextResponse.json({ ok: false, error: "Schedule request not found" }, { status: 404 });
  }

  const isCourseTeacher =
    user.role === "TEACHER"
      ? await isTeacherAssignedToCourse(existing.courseId, user.id)
      : false;
  const isBatchCr = user.role === "CR" && user.batchId === existing.batchId;
  const isAdmin = user.role === "ADMIN";

  if (existing.approvalStatus === "PENDING_TEACHER") {
    if (!isCourseTeacher && !isAdmin) {
      return NextResponse.json(
        { ok: false, error: "Only the assigned Course Teacher (or co-teacher/Admin) can approve this CR proposal" },
        { status: 403 }
      );
    }
  } else if (existing.approvalStatus === "PENDING_CR") {
    if (!isBatchCr && !isAdmin) {
      return NextResponse.json(
        { ok: false, error: "Only the matching Batch CR (or Admin) can confirm this schedule notice" },
        { status: 403 }
      );
    }
  } else if (existing.approvalStatus === "APPROVED_LIVE" && action === "APPROVE") {
    // Allow CR acknowledgement idempotently if already live
    if (!isBatchCr && !isAdmin) {
      return NextResponse.json({ ok: true, scheduleChange: existing });
    }
  }

  const dateLabel = existing.targetDate.toISOString().slice(0, 10);
  const timeLabel = existing.newStartTime
    ? ` (${formatTime12h(existing.newStartTime)}–${formatTime12h(existing.newEndTime)})`
    : "";
  const roomLabel = existing.room?.roomNumber ? ` • Room: ${existing.room.roomNumber}` : "";

  if (action === "REJECT") {
    const updated = await prisma.scheduleChange.update({
      where: { id },
      data: {
        approvalStatus: "REJECTED",
        rejectedReason: rejectedReason?.trim() || "Declined during approval review",
      },
    });

    if (existing.proposedById && existing.proposedById !== user.id) {
      await createAndPushNotification({
        userId: existing.proposedById,
        title: `❌ Schedule Proposal Declined — ${existing.course.code}`,
        body: `${user.name} declined the ${existing.type.toLowerCase()} proposal for ${dateLabel}.${
          rejectedReason ? ` Reason: ${rejectedReason}` : ""
        }`,
        type: "SCHEDULE_REJECTED",
        url: existing.proposedByRole === "CR" ? "/dashboard/cr" : "/dashboard",
        isUrgent: true,
        scheduleChangeId: existing.id,
      });
    }

    return NextResponse.json({ ok: true, scheduleChange: updated });
  }

  if (action === "COUNTER") {
    const nextStatus =
      user.role === "CR" ? "PENDING_TEACHER" : "PENDING_CR";
    const counterData: Record<string, unknown> = {
      approvalStatus: nextStatus,
      proposedById: user.id,
      proposedByRole: user.role,
    };
    if (newStartTime) counterData.newStartTime = newStartTime;
    if (newEndTime) counterData.newEndTime = newEndTime;
    if (roomId) counterData.roomId = roomId;
    if (lessonTopic !== undefined) counterData.lessonTopic = lessonTopic?.trim() || null;
    if (reason !== undefined) counterData.reason = reason?.trim() || null;

    const updated = await prisma.scheduleChange.update({
      where: { id },
      data: counterData,
      include: { course: true, batch: true, room: true },
    });

    const newTimeLabel = updated.newStartTime
      ? ` (${formatTime12h(updated.newStartTime)}–${formatTime12h(updated.newEndTime)})`
      : "";
    const newRoomLabel = updated.room?.roomNumber ? ` • ${updated.room.roomNumber}` : "";

    if (nextStatus === "PENDING_CR") {
      await notifyBatchCRs({
        batchId: existing.batchId,
        title: `🔁 Teacher Suggested New Time — ${existing.course.code}`,
        body: `${user.name} suggested ${dateLabel}${newTimeLabel}${newRoomLabel}.${
          updated.lessonTopic ? ` Topic: ${updated.lessonTopic}` : ""
        } Tap to Approve or adjust.`,
        type: "SCHEDULE_COUNTER",
        url: "/dashboard/cr",
        isUrgent: true,
        scheduleChangeId: existing.id,
      });
    } else {
      const teacherIds = await getCourseTeacherIds(existing.courseId);
      await notifyCourseTeachers({
        teacherIds,
        title: `🔁 CR Counter-Proposed Time — ${existing.course.code}`,
        body: `${user.name} (${existing.batch.name} CR) proposed ${dateLabel}${newTimeLabel}${newRoomLabel}. Tap to Approve or adjust.`,
        type: "SCHEDULE_COUNTER",
        url: "/dashboard",
        isUrgent: true,
        scheduleChangeId: existing.id,
      });
    }

    return NextResponse.json({ ok: true, scheduleChange: updated });
  }

  // APPROVE -> transitions to APPROVED_LIVE (Both Teacher & CR confirmed!)
  const now = new Date();
  const updateData: Record<string, unknown> = {
    approvalStatus: "APPROVED_LIVE",
  };
  if (lessonTopic !== undefined) {
    updateData.lessonTopic = lessonTopic?.trim() || null;
  }
  if (isCourseTeacher || (isAdmin && !existing.teacherApprovedAt)) {
    updateData.teacherApprovedAt = now;
    updateData.teacherApprovedByName = user.name;
  }
  if (isBatchCr || (isAdmin && !existing.crAcknowledgedAt)) {
    updateData.crAcknowledgedAt = now;
    updateData.acknowledgedByName = user.name;
  }

  const updated = await prisma.scheduleChange.update({
    where: { id },
    data: updateData,
    include: { course: true, batch: true, room: true },
  });

  // Notify ALL STUDENTS of ONLY this specific batch + the counterpart (CR / Teachers)
  const liveTitle =
    existing.type === "CANCEL"
      ? `🚫 Class Cancelled — ${existing.course.code}`
      : existing.type === "EXTRA"
      ? `✅ Extra Class Confirmed — ${existing.course.code}`
      : `🔄 Class Rescheduled — ${existing.course.code}`;
  const liveBody = `${existing.course.code} (${existing.batch.name}) on ${dateLabel}${timeLabel}${roomLabel}.${
    existing.reason ? ` Note: ${existing.reason}` : ""
  } Confirmed by both Teacher & CR.`;

  const teacherIds = await getCourseTeacherIds(existing.courseId);

  const [{ studentsCount }] = await Promise.all([
    notifyBatchStudents({
      batchId: existing.batchId,
      title: liveTitle,
      body: liveBody,
      type: "SCHEDULE_LIVE",
      url: "/dashboard/student",
      isUrgent: true,
      scheduleChangeId: existing.id,
    }),
    existing.approvalStatus === "PENDING_TEACHER"
      ? notifyBatchCRs({
          batchId: existing.batchId,
          title: `✅ Teacher Approved & Published Live — ${existing.course.code}`,
          body: `${user.name} approved your room proposal for ${dateLabel}${timeLabel}${roomLabel}. All ${existing.batch.name} students have been notified.`,
          type: "TEACHER_APPROVED",
          url: "/dashboard/cr",
          isUrgent: false,
          scheduleChangeId: existing.id,
        })
      : notifyCourseTeachers({
          teacherIds,
          title: `✅ CR Confirmed & Live to Students — ${existing.course.code}`,
          body: `${user.name} (${existing.batch.name} CR) confirmed the ${existing.type.toLowerCase()} for ${dateLabel}${timeLabel}${roomLabel}. Published live to students.`,
          type: "CR_ACK",
          url: "/dashboard",
          isUrgent: false,
          scheduleChangeId: existing.id,
        }),
  ]);

  return NextResponse.json({
    ok: true,
    scheduleChange: updated,
    notifiedStudentsCount: studentsCount,
  });
}

// Undo / Delete a mistaken Schedule Change notice
export async function DELETE(req: Request) {
  const user = await getCurrentUser();
  if (!user || user.role === "STUDENT") {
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

  if (user.role === "CR") {
    if (existing.proposedById !== user.id || existing.approvalStatus !== "PENDING_TEACHER") {
      return NextResponse.json(
        { ok: false, error: "CRs can only delete their own pending proposals" },
        { status: 403 }
      );
    }
  } else if (user.role === "TEACHER") {
    const allowed = await isTeacherAssignedToCourse(existing.courseId, user.id);
    if (!allowed && existing.teacherId !== user.id) {
      return NextResponse.json(
        { ok: false, error: "You can only delete schedule notices for your own courses" },
        { status: 403 }
      );
    }
  }

  await prisma.scheduleChange.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
