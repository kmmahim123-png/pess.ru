import { prisma } from "@/lib/prisma";
import {
  getDayOfWeekFromDateStr,
  isSharedVenueRoom,
  parseDateOnly,
  RU_DAYS,
  timesOverlap,
  type RuDay,
} from "@/lib/utils";

/**
 * Smart Free Room Finder & Double-Booking Conflict Checker
 */
export async function computeRoomAvailability(opts: {
  dateStr: string;
  startTime: string;
  endTime: string;
  excludeScheduleChangeId?: string;
  excludeRoutineSlotId?: string;
}) {
  const {
    dateStr,
    startTime,
    endTime,
    excludeScheduleChangeId,
    excludeRoutineSlotId,
  } = opts;
  const targetDate = parseDateOnly(dateStr);
  const dayOfWeek = getDayOfWeekFromDateStr(dateStr);

  const allRooms = await prisma.room.findMany({
    orderBy: { roomNumber: "asc" },
    include: {
      issues: {
        where: { status: { not: "RESOLVED" } },
        select: { id: true, category: true, description: true, status: true },
      },
    },
  });

  // 1. Find schedule changes affecting this date
  const changesForDate = await prisma.scheduleChange.findMany({
    where: {
      OR: [{ targetDate }, { originalDate: targetDate }],
      ...(excludeScheduleChangeId ? { NOT: { id: excludeScheduleChangeId } } : {}),
    },
    include: {
      course: true,
      teacher: { select: { id: true, name: true } },
      batch: true,
    },
  });

  // Routine slots freed up on this specific date because they were CANCELLED or RESCHEDULED away
  const vacatedRoutineSlotIds = new Set<string>();
  if (excludeRoutineSlotId) {
    vacatedRoutineSlotIds.add(excludeRoutineSlotId);
  }
  for (const ch of changesForDate) {
    if (
      ch.type === "CANCEL" &&
      ch.routineSlotId &&
      ch.targetDate.getTime() === targetDate.getTime()
    ) {
      vacatedRoutineSlotIds.add(ch.routineSlotId);
    }
    if (
      ch.type === "RESCHEDULE" &&
      ch.routineSlotId &&
      ch.originalDate &&
      ch.originalDate.getTime() === targetDate.getTime()
    ) {
      vacatedRoutineSlotIds.add(ch.routineSlotId);
    }
  }

  // 2. Master Routine slots active on this date's dayOfWeek
  const occupiedByRoom = new Map<
    string,
    {
      reason: string;
      courseCode: string;
      teacherName: string;
      batchName: string;
      time: string;
    }
  >();

  if ((RU_DAYS as readonly string[]).includes(dayOfWeek)) {
    const routineSlots = await prisma.routineSlot.findMany({
      where: { dayOfWeek: dayOfWeek as RuDay },
      include: {
        course: true,
        teacher: { select: { id: true, name: true } },
        batch: true,
      },
    });

    for (const slot of routineSlots) {
      if (vacatedRoutineSlotIds.has(slot.id)) continue;
      if (timesOverlap(startTime, endTime, slot.startTime, slot.endTime)) {
        occupiedByRoom.set(slot.roomId, {
          reason: "Master Routine",
          courseCode: slot.course.code,
          teacherName: slot.teacher.name,
          batchName: slot.batch.name,
          time: `${slot.startTime}–${slot.endTime}`,
        });
      }
    }
  }

  // 3. Ad-hoc Extra or Rescheduled bookings landing ON this exact date
  for (const ch of changesForDate) {
    if (
      (ch.type === "EXTRA" || ch.type === "RESCHEDULE") &&
      ch.roomId &&
      ch.newStartTime &&
      ch.newEndTime &&
      ch.targetDate.getTime() === targetDate.getTime()
    ) {
      if (timesOverlap(startTime, endTime, ch.newStartTime, ch.newEndTime)) {
        occupiedByRoom.set(ch.roomId, {
          reason: ch.type === "EXTRA" ? "Extra Class Booking" : "Rescheduled Class",
          courseCode: ch.course.code,
          teacherName: ch.teacher.name,
          batchName: ch.batch.name,
          time: `${ch.newStartTime}–${ch.newEndTime}`,
        });
      }
    }
  }

  const freeRooms = [];
  const occupiedRooms = [];

  for (const room of allRooms) {
    const conflict = occupiedByRoom.get(room.id);
    if (conflict && !isSharedVenueRoom(room)) {
      occupiedRooms.push({ ...room, conflict });
    } else {
      freeRooms.push(room);
    }
  }

  return { dayOfWeek, freeRooms, occupiedRooms };
}
