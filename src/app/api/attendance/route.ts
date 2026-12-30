import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { calculateRuAttendanceStats, isValidDateStr, parseDateOnly } from "@/lib/utils";
import { isTeacherAssignedToCourse } from "@/lib/course-access";

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }
  if (user.role !== "TEACHER" && user.role !== "ADMIN") {
    return NextResponse.json(
      { ok: false, error: "Only Faculty Members and Admin can view attendance registers" },
      { status: 403 }
    );
  }

  const { searchParams } = new URL(req.url);
  const courseId = searchParams.get("courseId");
  if (!courseId) {
    return NextResponse.json(
      { ok: false, error: "courseId is required" },
      { status: 400 }
    );
  }

  const course = await prisma.course.findUnique({
    where: { id: courseId },
    include: {
      batch: true,
      teacher: { select: { id: true, name: true, designation: true } },
    },
  });

  if (!course) {
    return NextResponse.json({ ok: false, error: "Course not found" }, { status: 404 });
  }

  if (user.role === "TEACHER") {
    const allowed = await isTeacherAssignedToCourse(course.id, user.id);
    if (!allowed) {
      return NextResponse.json(
        { ok: false, error: "You can only view attendance for your own assigned courses" },
        { status: 403 }
      );
    }
  }

  const [students, sessions] = await Promise.all([
    prisma.student.findMany({
      where: { batchId: course.batchId },
      orderBy: { rollNumber: "asc" },
    }),
    prisma.attendanceSession.findMany({
      where: { courseId: course.id },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      include: {
        records: true,
      },
    }),
  ]);

  const totalClasses = sessions.length;
  const attendedCountByStudent = new Map<string, number>();

  for (const sess of sessions) {
    for (const rec of sess.records) {
      if (rec.isPresent) {
        attendedCountByStudent.set(
          rec.studentId,
          (attendedCountByStudent.get(rec.studentId) || 0) + 1
        );
      }
    }
  }

  let collegiateCount = 0;
  let nonCollegiateCount = 0;
  let disCollegiateCount = 0;
  let sumPct = 0;

  const analytics = students.map((st) => {
    const attended = attendedCountByStudent.get(st.id) || 0;
    const stats = calculateRuAttendanceStats(
      attended,
      totalClasses,
      course.attendanceMaxMarks,
      course.collegiateThreshold,
      course.nonCollegiateThreshold
    );

    if (stats.status === "COLLEGIATE") collegiateCount++;
    else if (stats.status === "NON_COLLEGIATE") nonCollegiateCount++;
    else disCollegiateCount++;
    sumPct += stats.percentage;

    return {
      studentId: st.id,
      rollNumber: st.rollNumber,
      name: st.name,
      ...stats,
    };
  });

  return NextResponse.json({
    ok: true,
    course,
    students,
    sessions,
    analytics,
    summary: {
      totalClasses,
      totalStudents: students.length,
      collegiateCount,
      nonCollegiateCount,
      disCollegiateCount,
      averagePercentage:
        students.length > 0
          ? Math.round((sumPct / students.length) * 10) / 10
          : 100,
    },
  });
}

const saveAttendanceSchema = z.object({
  sessionId: z.string().optional().nullable(),
  courseId: z.string().min(1),
  date: z.string().refine(isValidDateStr, "Valid YYYY-MM-DD date is required"),
  topic: z.string().max(200).optional().nullable(),
  sessionLabel: z.string().max(60).optional().default("Lecture"),
  records: z
    .array(
      z.object({
        studentId: z.string().min(1),
        isPresent: z.boolean(),
      })
    )
    .min(1),
});

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user || (user.role !== "TEACHER" && user.role !== "ADMIN")) {
    return NextResponse.json(
      { ok: false, error: "Only Teachers and Admins can record attendance" },
      { status: 403 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = saveAttendanceSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: parsed.error.issues[0]?.message || "Invalid attendance payload" },
      { status: 400 }
    );
  }

  const { sessionId, courseId, date, topic, sessionLabel, records } = parsed.data;
  const course = await prisma.course.findUnique({ where: { id: courseId } });
  if (!course) {
    return NextResponse.json({ ok: false, error: "Course not found" }, { status: 404 });
  }

  if (user.role === "TEACHER") {
    const allowed = await isTeacherAssignedToCourse(course.id, user.id);
    if (!allowed) {
      return NextResponse.json(
        { ok: false, error: "You can only record attendance for your assigned courses" },
        { status: 403 }
      );
    }
  }

  // Verify existing session ownership before allowing overwrite (prevents cross-course IDOR)
  if (sessionId) {
    const existingSession = await prisma.attendanceSession.findUnique({
      where: { id: sessionId },
      select: { id: true, courseId: true },
    });
    if (!existingSession) {
      return NextResponse.json({ ok: false, error: "Attendance session not found" }, { status: 404 });
    }
    if (existingSession.courseId !== course.id) {
      return NextResponse.json(
        { ok: false, error: "Session does not belong to the specified course" },
        { status: 403 }
      );
    }
  }

  // Deduplicate records by studentId and verify all students belong to this course's batch
  const dedupedMap = new Map<string, boolean>();
  for (const rec of records) {
    dedupedMap.set(rec.studentId, rec.isPresent);
  }
  const dedupedRecords = Array.from(dedupedMap.entries()).map(([studentId, isPresent]) => ({
    studentId,
    isPresent,
  }));

  const validStudents = await prisma.student.findMany({
    where: {
      batchId: course.batchId,
      id: { in: dedupedRecords.map((r) => r.studentId) },
    },
    select: { id: true },
  });
  if (validStudents.length !== dedupedRecords.length) {
    return NextResponse.json(
      { ok: false, error: "One or more students do not belong to this course's batch" },
      { status: 400 }
    );
  }

  const parsedDate = parseDateOnly(date);

  let targetSessionId = sessionId || null;

  if (targetSessionId) {
    await prisma.attendanceSession.update({
      where: { id: targetSessionId },
      data: {
        date: parsedDate,
        topic: topic?.trim() || null,
        sessionLabel: sessionLabel || "Lecture",
      },
    });
    await prisma.attendanceRecord.deleteMany({
      where: { sessionId: targetSessionId },
    });
  } else {
    const created = await prisma.attendanceSession.create({
      data: {
        courseId: course.id,
        teacherId: user.id,
        batchId: course.batchId,
        date: parsedDate,
        topic: topic?.trim() || null,
        sessionLabel: sessionLabel || "Lecture",
      },
    });
    targetSessionId = created.id;
  }

  for (const r of dedupedRecords) {
    await prisma.attendanceRecord.create({
      data: {
        sessionId: targetSessionId,
        studentId: r.studentId,
        isPresent: r.isPresent,
      },
    });
  }

  const savedSession = await prisma.attendanceSession.findUnique({
    where: { id: targetSessionId },
    include: { records: true },
  });

  return NextResponse.json({ ok: true, session: savedSession });
}

export async function DELETE(req: Request) {
  const user = await getCurrentUser();
  if (!user || (user.role !== "TEACHER" && user.role !== "ADMIN")) {
    return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ ok: false, error: "Session id required" }, { status: 400 });
  }

  const sess = await prisma.attendanceSession.findUnique({
    where: { id },
    include: { course: true },
  });
  if (!sess) {
    return NextResponse.json({ ok: false, error: "Session not found" }, { status: 404 });
  }
  if (user.role === "TEACHER") {
    const allowed = await isTeacherAssignedToCourse(sess.courseId, user.id);
    if (!allowed) {
      return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
    }
  }

  await prisma.attendanceSession.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
