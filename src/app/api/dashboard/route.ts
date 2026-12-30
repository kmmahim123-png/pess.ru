import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { getTeacherCourseIds } from "@/lib/course-access";
import {
  calculateRuAttendanceStats,
  DAY_LABELS,
  getDayOfWeekFromDateStr,
  getDhakaNow,
  isValidDateStr,
  parseDateOnly,
  RU_DAYS,
  shiftDateStr,
  timeToMinutes,
  type RuDay,
} from "@/lib/utils";

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  const dhaka = getDhakaNow();
  const { searchParams } = new URL(req.url);
  const rawDate = searchParams.get("date");
  if (rawDate && !isValidDateStr(rawDate)) {
    return NextResponse.json(
      { ok: false, error: "Invalid date format. Expected YYYY-MM-DD" },
      { status: 400 }
    );
  }
  const selectedDateStr = rawDate || dhaka.dateStr;
  const selectedDate = parseDateOnly(selectedDateStr);
  const dayOfWeek = getDayOfWeekFromDateStr(selectedDateStr);
  const isToday = selectedDateStr === dhaka.dateStr;

  // Fail-closed for any CR account without an assigned batch
  if (user.role === "CR" && !user.batchId) {
    return NextResponse.json({
      ok: true,
      user: { name: user.name, designation: user.designation, role: user.role },
      dhakaTime: dhaka,
      selectedDate: selectedDateStr,
      dayOfWeek,
      isWeekend: dayOfWeek === "FRI" || dayOfWeek === "SAT",
      timeline: [],
      nextClass: null,
      upcomingDuties: [],
      upcomingAssessments: [],
      weekSummary: RU_DAYS.map((d, idx) => ({
        dateStr: shiftDateStr(
          shiftDateStr(selectedDateStr, -selectedDate.getUTCDay()),
          idx
        ),
        dayOfWeek: d,
        label: DAY_LABELS[d].short,
        classCount: 0,
      })),
      recentNotices: [],
      openIssues: [],
      courseSyllabusProgress: [],
      attendanceHealth: {
        collegiatePct: 0,
        collegiateCount: 0,
        nonCollegiateCount: 0,
        disCollegiateCount: 0,
        analyzedCount: 0,
      },
      stats: {
        todayClassesCount: 0,
        coursesCount: 0,
        studentsCount: 0,
        pendingDutiesCount: 0,
        guardDutiesCount: 0,
        overallSyllabusPct: 0,
      },
    });
  }

  const slotWhere: Record<string, unknown> = {};
  const changeWhere: Record<string, unknown> = {};
  const courseWhere: Record<string, unknown> = {};

  const myCourseIds =
    user.role === "TEACHER" ? await getTeacherCourseIds(user.id) : [];

  if (user.role === "TEACHER") {
    if (myCourseIds.length > 0) {
      slotWhere.OR = [{ teacherId: user.id }, { courseId: { in: myCourseIds } }];
      changeWhere.OR = [{ teacherId: user.id }, { courseId: { in: myCourseIds } }];
      courseWhere.id = { in: myCourseIds };
    } else {
      slotWhere.teacherId = user.id;
      changeWhere.teacherId = user.id;
      courseWhere.teacherId = user.id;
    }
  } else if (user.role === "CR" && user.batchId) {
    slotWhere.batchId = user.batchId;
    changeWhere.batchId = user.batchId;
    courseWhere.batchId = user.batchId;
  }

  const dateChanges = await prisma.scheduleChange.findMany({
    where: {
      AND: [
        changeWhere,
        { approvalStatus: "APPROVED_LIVE" },
        { OR: [{ targetDate: selectedDate }, { originalDate: selectedDate }] },
      ],
    },
    include: {
      course: true,
      teacher: { select: { id: true, name: true, designation: true } },
      batch: true,
      room: true,
    },
  });

  const cancelBySlot = new Map<string, (typeof dateChanges)[number]>();
  const movedAwayBySlot = new Map<string, (typeof dateChanges)[number]>();

  for (const ch of dateChanges) {
    if (
      ch.type === "CANCEL" &&
      ch.routineSlotId &&
      ch.targetDate.getTime() === selectedDate.getTime()
    ) {
      cancelBySlot.set(ch.routineSlotId, ch);
    }
    if (
      ch.type === "RESCHEDULE" &&
      ch.routineSlotId &&
      ch.originalDate &&
      ch.originalDate.getTime() === selectedDate.getTime()
    ) {
      movedAwayBySlot.set(ch.routineSlotId, ch);
    }
  }

  interface TimelineMaterialRef {
    id: string;
    title: string;
    originalFileName: string;
    pdfFileUrl: string | null;
    originalFileUrl: string;
  }

  interface BatchCrRef {
    id: string;
    name: string;
    phone: string;
  }

  interface ScheduleTimelineItem {
    id: string;
    routineSlotId: string | null;
    scheduleChangeId: string | null;
    courseId: string;
    courseCode: string;
    courseTitle: string;
    batchId: string;
    batchName: string;
    teacherId: string;
    teacherName: string;
    roomId: string | null;
    roomNumber: string;
    startTime: string;
    endTime: string;
    liveStatus: "UPCOMING" | "ONGOING" | "COMPLETED" | "CANCELLED" | "MOVED";
    scheduleType: "REGULAR" | "EXTRA" | "RESCHEDULED" | "CANCELLED" | "MOVED";
    reason: string | null;
    crAcknowledgedAt: Date | null;
    acknowledgedByName: string | null;
    latestMaterial: TimelineMaterialRef | null;
    batchCrs: BatchCrRef[];
  }

  const timeline: ScheduleTimelineItem[] = [];

  const computeLiveStatus = (
    start: string,
    end: string,
    cancelledOrMoved: "CANCELLED" | "MOVED" | null
  ): ScheduleTimelineItem["liveStatus"] => {
    if (cancelledOrMoved) return cancelledOrMoved;
    if (selectedDateStr < dhaka.dateStr) return "COMPLETED";
    if (selectedDateStr > dhaka.dateStr) return "UPCOMING";
    const s = timeToMinutes(start);
    const e = timeToMinutes(end);
    if (dhaka.minutesSinceMidnight < s) return "UPCOMING";
    if (dhaka.minutesSinceMidnight >= s && dhaka.minutesSinceMidnight < e)
      return "ONGOING";
    return "COMPLETED";
  };

  if ((RU_DAYS as readonly string[]).includes(dayOfWeek)) {
    const regularSlots = await prisma.routineSlot.findMany({
      where: {
        ...slotWhere,
        dayOfWeek: dayOfWeek as RuDay,
      },
      include: {
        course: true,
        teacher: { select: { id: true, name: true } },
        batch: true,
        room: true,
      },
    });

    for (const slot of regularSlots) {
      const cancelled = cancelBySlot.get(slot.id);
      const moved = movedAwayBySlot.get(slot.id);
      const stateFlag = cancelled ? "CANCELLED" : moved ? "MOVED" : null;
      const changeRef = cancelled || moved || null;

      timeline.push({
        id: `slot-${slot.id}`,
        routineSlotId: slot.id,
        scheduleChangeId: changeRef?.id || null,
        courseId: slot.courseId,
        courseCode: slot.course.code,
        courseTitle: slot.course.title,
        batchId: slot.batchId,
        batchName: slot.batch.name,
        teacherId: slot.teacherId,
        teacherName: slot.teacher.name,
        roomId: slot.roomId,
        roomNumber: slot.room.roomNumber,
        startTime: slot.startTime,
        endTime: slot.endTime,
        liveStatus: computeLiveStatus(slot.startTime, slot.endTime, stateFlag),
        scheduleType: cancelled ? "CANCELLED" : moved ? "MOVED" : "REGULAR",
        reason: changeRef?.reason || null,
        crAcknowledgedAt: changeRef?.crAcknowledgedAt || null,
        acknowledgedByName: changeRef?.acknowledgedByName || null,
        latestMaterial: null,
        batchCrs: [],
      });
    }
  }

  for (const ch of dateChanges) {
    if (
      (ch.type === "EXTRA" || ch.type === "RESCHEDULE") &&
      ch.targetDate.getTime() === selectedDate.getTime() &&
      ch.newStartTime &&
      ch.newEndTime
    ) {
      timeline.push({
        id: `change-${ch.id}`,
        routineSlotId: ch.routineSlotId,
        scheduleChangeId: ch.id,
        courseId: ch.courseId,
        courseCode: ch.course.code,
        courseTitle: ch.course.title,
        batchId: ch.batchId,
        batchName: ch.batch.name,
        teacherId: ch.teacherId,
        teacherName: ch.teacher.name,
        roomId: ch.roomId,
        roomNumber: ch.room?.roomNumber || "TBA",
        startTime: ch.newStartTime,
        endTime: ch.newEndTime,
        liveStatus: computeLiveStatus(ch.newStartTime, ch.newEndTime, null),
        scheduleType: ch.type === "EXTRA" ? "EXTRA" : "RESCHEDULED",
        reason: ch.reason,
        crAcknowledgedAt: ch.crAcknowledgedAt,
        acknowledgedByName: ch.acknowledgedByName,
        latestMaterial: null,
        batchCrs: [],
      });
    }
  }

  timeline.sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));

  // Enrich each timeline class with latestMaterial + batchCrs (CR phones exposed to ADMIN/TEACHER only)
  const timelineCourseIds = Array.from(new Set(timeline.map((t) => t.courseId)));
  const timelineBatchIds = Array.from(new Set(timeline.map((t) => t.batchId)));
  const isFacultyOrAdmin = user.role === "ADMIN" || user.role === "TEACHER";

  const weekSundayStr = shiftDateStr(selectedDateStr, -selectedDate.getUTCDay());
  const weekDaysMeta = RU_DAYS.map((d, idx) => ({
    dayOfWeek: d,
    dateStr: shiftDateStr(weekSundayStr, idx),
    dateObj: parseDateOnly(shiftDateStr(weekSundayStr, idx)),
    label: DAY_LABELS[d].short,
  }));
  const weekStartObj = weekDaysMeta[0].dateObj;
  const weekEndObj = weekDaysMeta[weekDaysMeta.length - 1].dateObj;

  const [
    upcomingDuties,
    recentNotices,
    openIssues,
    coursesList,
    studentsCount,
    timelineMaterials,
    timelineBatchCrUsers,
    upcomingAssessments,
    weekRoutineSlots,
    weekScheduleChanges,
  ] = await Promise.all([
    user.role === "CR"
      ? Promise.resolve([])
      : prisma.facultyDuty.findMany({
          where: {
            ...(user.role === "TEACHER" ? { teacherId: user.id } : {}),
            isCompleted: false,
          },
          orderBy: { dueDateTime: "asc" },
          take: 8,
          include: {
            teacher: { select: { id: true, name: true } },
          },
        }),
    prisma.scheduleChange.findMany({
      where: changeWhere,
      orderBy: { createdAt: "desc" },
      take: 10,
      include: {
        course: true,
        teacher: { select: { id: true, name: true } },
        batch: true,
        room: true,
      },
    }),
    prisma.roomIssue.findMany({
      where: { status: { not: "RESOLVED" } },
      orderBy: { createdAt: "desc" },
      take: 5,
      include: {
        room: true,
        reportedBy: { select: { id: true, name: true, role: true } },
        course: { select: { id: true, code: true } },
      },
    }),
    prisma.course.findMany({
      where: courseWhere,
      orderBy: { code: "asc" },
      include: {
        batch: {
          include: { students: { select: { id: true } } },
        },
        attendanceSessions: {
          include: { records: { select: { studentId: true, isPresent: true } } },
        },
      },
    }),
    user.role === "ADMIN"
      ? prisma.student.count()
      : user.role === "CR" && user.batchId
      ? prisma.student.count({ where: { batchId: user.batchId } })
      : Promise.resolve(0),
    timelineCourseIds.length > 0
      ? prisma.studyMaterial.findMany({
          where: { courseId: { in: timelineCourseIds } },
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            courseId: true,
            title: true,
            originalFileName: true,
            pdfFileUrl: true,
            originalFileUrl: true,
          },
        })
      : Promise.resolve([]),
    isFacultyOrAdmin && timelineBatchIds.length > 0
      ? prisma.user.findMany({
          where: {
            role: "CR",
            isVerified: true,
            batchId: { in: timelineBatchIds },
          },
          orderBy: { name: "asc" },
          select: { id: true, name: true, phone: true, batchId: true },
        })
      : Promise.resolve([]),
    isFacultyOrAdmin
      ? prisma.assessment.findMany({
          where:
            user.role === "TEACHER"
              ? { course: { teacherId: user.id } }
              : {},
          orderBy: [{ examDate: "desc" }, { createdAt: "desc" }],
          take: 6,
          include: {
            course: {
              select: {
                id: true,
                code: true,
                title: true,
                batch: { select: { name: true, yearSemester: true } },
              },
            },
            _count: { select: { marks: true } },
          },
        })
      : Promise.resolve([]),
    prisma.routineSlot.findMany({
      where: slotWhere,
      select: { id: true, dayOfWeek: true },
    }),
    prisma.scheduleChange.findMany({
      where: {
        AND: [
          changeWhere,
          {
            OR: [
              { targetDate: { gte: weekStartObj, lte: weekEndObj } },
              { originalDate: { gte: weekStartObj, lte: weekEndObj } },
            ],
          },
        ],
        approvalStatus: "APPROVED_LIVE",
      },
      select: {
        type: true,
        routineSlotId: true,
        targetDate: true,
        originalDate: true,
      },
    }),
  ]);

  // Attach latestMaterial & batchCrs to each timeline item
  const latestMaterialByCourse = new Map<string, TimelineMaterialRef>();
  for (const m of timelineMaterials) {
    if (!latestMaterialByCourse.has(m.courseId)) {
      latestMaterialByCourse.set(m.courseId, {
        id: m.id,
        title: m.title,
        originalFileName: m.originalFileName,
        pdfFileUrl: m.pdfFileUrl,
        originalFileUrl: m.originalFileUrl,
      });
    }
  }

  const crsByBatch = new Map<string, BatchCrRef[]>();
  for (const cr of timelineBatchCrUsers) {
    if (!cr.batchId) continue;
    const list = crsByBatch.get(cr.batchId) || [];
    list.push({ id: cr.id, name: cr.name, phone: cr.phone });
    crsByBatch.set(cr.batchId, list);
  }

  for (const item of timeline) {
    item.latestMaterial = latestMaterialByCourse.get(item.courseId) || null;
    item.batchCrs = crsByBatch.get(item.batchId) || [];
  }

  // Compute Sun–Thu weekSummary class counts (accounting for CANCEL / RESCHEDULE / EXTRA)
  const weekSummary = weekDaysMeta.map(({ dayOfWeek: d, dateStr, dateObj, label }) => {
    const dayMs = dateObj.getTime();
    const skipped = new Set<string>();
    let added = 0;

    for (const ch of weekScheduleChanges) {
      if (ch.type === "CANCEL" && ch.routineSlotId && ch.targetDate.getTime() === dayMs) {
        skipped.add(ch.routineSlotId);
      }
      if (
        ch.type === "RESCHEDULE" &&
        ch.routineSlotId &&
        ch.originalDate &&
        ch.originalDate.getTime() === dayMs
      ) {
        skipped.add(ch.routineSlotId);
      }
      if (
        (ch.type === "EXTRA" || ch.type === "RESCHEDULE") &&
        ch.targetDate.getTime() === dayMs
      ) {
        added++;
      }
    }

    const activeRegular = weekRoutineSlots.filter(
      (s) => s.dayOfWeek === d && !skipped.has(s.id)
    ).length;

    return {
      dateStr,
      dayOfWeek: d,
      label,
      classCount: activeRegular + added,
    };
  });

  const nextClass = isToday
    ? timeline.find((item) => item.liveStatus === "UPCOMING") || null
    : null;

  // For Teachers, compute unique students across their assigned courses' batches
  const effectiveStudentsCount =
    user.role === "TEACHER"
      ? new Set(coursesList.flatMap((c) => c.batch.students.map((s) => s.id))).size
      : studentsCount;

  // Compute live Syllabus Progress per course + overall %
  const courseSyllabusProgress = coursesList.map((c) => {
    const topics = Array.isArray(c.syllabusTopics)
      ? (c.syllabusTopics as Array<{ completed?: boolean }>)
      : [];
    const done = topics.filter((t) => Boolean(t.completed)).length;
    const pct = topics.length > 0 ? Math.round((done / topics.length) * 100) : 0;
    return {
      courseId: c.id,
      code: c.code,
      title: c.title,
      batchName: c.batch.name,
      completedTopics: done,
      totalTopics: topics.length,
      percentage: pct,
    };
  });

  const overallSyllabusPct =
    courseSyllabusProgress.length > 0
      ? Math.round(
          courseSyllabusProgress.reduce((acc, x) => acc + x.percentage, 0) /
            courseSyllabusProgress.length
        )
      : 0;

  // Compute overall Batch Attendance Health (Collegiate % across assigned courses)
  let collegiateTotal = 0;
  let nonCollegiateTotal = 0;
  let disCollegiateTotal = 0;
  let analyzedPairs = 0;

  for (const c of coursesList) {
    const totalSess = c.attendanceSessions.length;
    if (totalSess === 0 || c.batch.students.length === 0) continue;

    const presentMap = new Map<string, number>();
    for (const s of c.attendanceSessions) {
      for (const r of s.records) {
        if (r.isPresent) {
          presentMap.set(r.studentId, (presentMap.get(r.studentId) || 0) + 1);
        }
      }
    }

    for (const st of c.batch.students) {
      const attended = presentMap.get(st.id) || 0;
      const stats = calculateRuAttendanceStats(
        attended,
        totalSess,
        c.attendanceMaxMarks,
        c.collegiateThreshold,
        c.nonCollegiateThreshold
      );
      if (stats.status === "COLLEGIATE") collegiateTotal++;
      else if (stats.status === "NON_COLLEGIATE") nonCollegiateTotal++;
      else disCollegiateTotal++;
      analyzedPairs++;
    }
  }

  const collegiatePct =
    analyzedPairs > 0 ? Math.round((collegiateTotal / analyzedPairs) * 100) : 0;

  return NextResponse.json({
    ok: true,
    user: {
      name: user.name,
      designation: user.designation,
      role: user.role,
    },
    dhakaTime: dhaka,
    selectedDate: selectedDateStr,
    dayOfWeek,
    isWeekend: dayOfWeek === "FRI" || dayOfWeek === "SAT",
    timeline,
    nextClass,
    upcomingDuties,
    upcomingAssessments,
    weekSummary,
    recentNotices,
    openIssues,
    courseSyllabusProgress,
    attendanceHealth: {
      collegiatePct,
      collegiateCount: collegiateTotal,
      nonCollegiateCount: nonCollegiateTotal,
      disCollegiateCount: disCollegiateTotal,
      analyzedCount: analyzedPairs,
    },
    stats: {
      todayClassesCount: timeline.filter(
        (t) => t.liveStatus !== "CANCELLED" && t.liveStatus !== "MOVED"
      ).length,
      coursesCount: coursesList.length,
      studentsCount: effectiveStudentsCount,
      pendingDutiesCount: upcomingDuties.length,
      guardDutiesCount: upcomingDuties.filter(
        (d) => d.category === "INVIGILATION" || d.category === "EXAM_COMMITTEE"
      ).length,
      overallSyllabusPct,
    },
  });
}
