import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createAndPushNotification } from "@/lib/push";
import {
  formatTime12h,
  getDhakaNow,
  parseDateOnly,
  RU_DAYS,
  timeToMinutes,
  type RuDay,
} from "@/lib/utils";
import { getCurrentUser } from "@/lib/auth";

async function runRemindersCheck(req: Request) {
  const cronSecret = process.env.CRON_SECRET?.trim() || "";
  const authHeader = req.headers.get("authorization");
  const { searchParams } = new URL(req.url);
  const querySecret = searchParams.get("secret");

  const hasValidSecret =
    Boolean(cronSecret) &&
    (authHeader === `Bearer ${cronSecret}` || querySecret === cronSecret);

  if (!hasValidSecret) {
    const user = await getCurrentUser();
    if (!user || (user.role !== "ADMIN" && user.role !== "TEACHER")) {
      return NextResponse.json(
        { ok: false, error: "Unauthorized cron trigger" },
        { status: 401 }
      );
    }
  }

  const dhaka = getDhakaNow();
  const todayDate = parseDateOnly(dhaka.dateStr);
  let classRemindersSent = 0;
  let dutyRemindersSent = 0;

  // 1. Check Master Routine Classes for Today (if today is SUN..THU)
  if ((RU_DAYS as readonly string[]).includes(dhaka.dayOfWeek)) {
    const slots = await prisma.routineSlot.findMany({
      where: {
        dayOfWeek: dhaka.dayOfWeek as RuDay,
        OR: [
          { reminderLastSentDate: null },
          { reminderLastSentDate: { not: dhaka.dateStr } },
        ],
      },
      include: {
        teacher: true,
        course: true,
        room: true,
        batch: true,
      },
    });

    // Exclude slots cancelled or rescheduled away on today's date
    const cancelledOrMovedChanges = await prisma.scheduleChange.findMany({
      where: {
        OR: [
          { type: "CANCEL", targetDate: todayDate },
          { type: "RESCHEDULE", originalDate: todayDate },
        ],
      },
      select: { routineSlotId: true },
    });
    const skippedSlotIds = new Set(
      cancelledOrMovedChanges
        .map((c) => c.routineSlotId)
        .filter((x): x is string => Boolean(x))
    );

    for (const slot of slots) {
      if (skippedSlotIds.has(slot.id)) continue;

      const leadMinutes = slot.teacher.reminderMinutes || 20;
      const startMins = timeToMinutes(slot.startTime);
      const diff = startMins - dhaka.minutesSinceMidnight;

      if (diff > 0 && diff <= leadMinutes) {
        // Atomic claim prevents duplicate notifications on concurrent cron runs
        const claimed = await prisma.routineSlot.updateMany({
          where: {
            id: slot.id,
            OR: [
              { reminderLastSentDate: null },
              { reminderLastSentDate: { not: dhaka.dateStr } },
            ],
          },
          data: { reminderLastSentDate: dhaka.dateStr },
        });
        if (claimed.count === 0) continue;

        await createAndPushNotification({
          userId: slot.teacherId,
          title: `⏰ Class in ${diff} min — ${slot.course.code}`,
          body: `${slot.course.title} (${slot.batch.name}) starts at ${formatTime12h(
            slot.startTime
          )} in ${slot.room.roomNumber}.`,
          type: "CLASS_REMINDER",
          url: "/dashboard",
          isUrgent: true,
        });
        classRemindersSent++;
      }
    }
  }

  // 2. Check Ad-Hoc Extra / Rescheduled Classes for Today
  const adhocClasses = await prisma.scheduleChange.findMany({
    where: {
      targetDate: todayDate,
      type: { in: ["EXTRA", "RESCHEDULE"] },
      reminderSent: false,
    },
    include: {
      teacher: true,
      course: true,
      room: true,
      batch: true,
    },
  });

  for (const item of adhocClasses) {
    if (!item.newStartTime) continue;
    const leadMinutes = item.teacher.reminderMinutes || 20;
    const startMins = timeToMinutes(item.newStartTime);
    const diff = startMins - dhaka.minutesSinceMidnight;

    if (diff > 0 && diff <= leadMinutes) {
      const claimed = await prisma.scheduleChange.updateMany({
        where: { id: item.id, reminderSent: false },
        data: { reminderSent: true },
      });
      if (claimed.count === 0) continue;

      await createAndPushNotification({
        userId: item.teacherId,
        title: `⏰ ${item.type === "EXTRA" ? "Extra" : "Rescheduled"} Class in ${diff} min — ${item.course.code}`,
        body: `${item.course.title} (${item.batch.name}) starts at ${formatTime12h(
          item.newStartTime
        )} in ${item.room?.roomNumber || "Assigned Room"}.`,
        type: "CLASS_REMINDER",
        url: "/dashboard",
        isUrgent: true,
      });
      classRemindersSent++;
    }
  }

  // 3. Check Faculty Duties / Invigilation / Deadlines due within next 60 minutes
  const now = new Date();
  const inOneHour = new Date(now.getTime() + 60 * 60 * 1000);
  const dueDuties = await prisma.facultyDuty.findMany({
    where: {
      isCompleted: false,
      reminderSent: false,
      dueDateTime: {
        gte: now,
        lte: inOneHour,
      },
    },
  });

  for (const duty of dueDuties) {
    const claimed = await prisma.facultyDuty.updateMany({
      where: { id: duty.id, reminderSent: false },
      data: { reminderSent: true },
    });
    if (claimed.count === 0) continue;

    await createAndPushNotification({
      userId: duty.teacherId,
      title: `📋 Upcoming Departmental Duty: ${duty.title}`,
      body: `${duty.category.replace(/_/g, " ")} at ${duty.location || "Department"} — starts soon.`,
      type: "DUTY_REMINDER",
      url: "/dashboard/duties",
      isUrgent: true,
    });
    dutyRemindersSent++;
  }

  return NextResponse.json({
    ok: true,
    checkedAtDhaka: `${dhaka.dateStr} ${dhaka.timeStr} (${dhaka.dayOfWeek})`,
    classRemindersSent,
    dutyRemindersSent,
  });
}

export async function GET(req: Request) {
  return runRemindersCheck(req);
}

export async function POST(req: Request) {
  return runRemindersCheck(req);
}
