import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { getDayOfWeekFromDateStr, getDhakaNow, parseDateOnly } from "@/lib/utils";

function computeAttendanceMarks(pct: number, maxMarks: number): number {
  if (pct >= 90) return maxMarks;
  if (pct >= 85) return Number((maxMarks * 0.9).toFixed(2));
  if (pct >= 80) return Number((maxMarks * 0.8).toFixed(2));
  if (pct >= 75) return Number((maxMarks * 0.7).toFixed(2));
  if (pct >= 65) return Number((maxMarks * 0.5).toFixed(2));
  if (pct >= 60) return Number((maxMarks * 0.4).toFixed(2));
  return 0;
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }
  if (user.role !== "STUDENT" && user.role !== "CR" && user.role !== "ADMIN") {
    return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
  }

  if (!user.batchId) {
    return NextResponse.json({
      ok: true,
      student: null,
      courses: [],
      routineSlots: [],
      scheduleChanges: [],
      materials: [],
      attendanceSummary: [],
      incourseMarks: [],
    });
  }

  const dhakaNow = getDhakaNow();
  const todayCode = getDayOfWeekFromDateStr(dhakaNow.dateStr);
  const todayStart = parseDateOnly(dhakaNow.dateStr);

  // Match student record strictly by user's own batchId + rollNumber
  const studentRecord = user.rollNumber
    ? await prisma.student.findUnique({
        where: {
          batchId_rollNumber: {
            batchId: user.batchId,
            rollNumber: user.rollNumber,
          },
        },
      })
    : null;

  const [courses, routineSlots, scheduleChanges, materials] = await Promise.all([
    prisma.course.findMany({
      where: { batchId: user.batchId },
      orderBy: { code: "asc" },
      include: {
        teacher: { select: { id: true, name: true, designation: true, phone: true } },
        assessments: {
          orderBy: { createdAt: "desc" },
          include: studentRecord
            ? {
                marks: {
                  where: { studentId: studentRecord.id },
                },
              }
            : undefined,
        },
      },
    }),
    prisma.routineSlot.findMany({
      where: { batchId: user.batchId },
      orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }],
      include: {
        course: true,
        room: true,
        teacher: { select: { id: true, name: true, designation: true } },
      },
    }),
    prisma.scheduleChange.findMany({
      where: {
        batchId: user.batchId,
        approvalStatus: "APPROVED_LIVE",
        targetDate: { gte: todayStart },
      },
      orderBy: { targetDate: "asc" },
      take: 25,
      include: {
        course: true,
        room: true,
        teacher: { select: { id: true, name: true } },
      },
    }),
    prisma.studyMaterial.findMany({
      where: { course: { batchId: user.batchId } },
      orderBy: { createdAt: "desc" },
      take: 25,
      include: {
        course: true,
        teacher: { select: { id: true, name: true } },
      },
    }),
  ]);

  // Compute personal attendance strictly for this student's own roll number
  const attendanceSummary = await Promise.all(
    courses.map(async (course) => {
      const sessions = await prisma.attendanceSession.findMany({
        where: { courseId: course.id },
        select: { id: true },
      });
      const totalClasses = sessions.length;

      let attended = 0;
      if (studentRecord && totalClasses > 0) {
        attended = await prisma.attendanceRecord.count({
          where: {
            studentId: studentRecord.id,
            isPresent: true,
            sessionId: { in: sessions.map((s) => s.id) },
          },
        });
      }

      const percentage =
        totalClasses > 0 ? Number(((attended / totalClasses) * 100).toFixed(2)) : 0;
      const status =
        totalClasses === 0
          ? "NO_CLASSES"
          : percentage >= course.collegiateThreshold
          ? "COLLEGIATE"
          : percentage >= course.nonCollegiateThreshold
          ? "NON_COLLEGIATE"
          : "DIS_COLLEGIATE";

      const topics = Array.isArray(course.syllabusTopics)
        ? (course.syllabusTopics as Array<{ completed?: boolean; title?: string }>)
        : [];
      const completedTopics = topics.filter((t) => t?.completed).length;
      const syllabusPercent =
        topics.length > 0 ? Math.round((completedTopics / topics.length) * 100) : 0;

      return {
        courseId: course.id,
        courseCode: course.code,
        courseTitle: course.title,
        teacherName: course.teacher.name,
        totalClasses,
        attended,
        percentage,
        status,
        attendanceMarks:
          totalClasses > 0
            ? computeAttendanceMarks(percentage, course.attendanceMaxMarks)
            : 0,
        attendanceMaxMarks: course.attendanceMaxMarks,
        syllabusPercent,
        syllabusTotal: topics.length,
        syllabusCompleted: completedTopics,
      };
    })
  );

  // Flatten personal incourse marks (never exposes other students)
  const incourseMarks = courses.flatMap((c) =>
    (c.assessments || []).map((a) => {
      const myMark =
        "marks" in a && Array.isArray(a.marks) && a.marks.length > 0
          ? (a.marks[0] as { marksObtained: number; remarks: string | null })
          : null;
      return {
        assessmentId: a.id,
        courseCode: c.code,
        courseTitle: c.title,
        title: a.title,
        type: a.type,
        maxMarks: a.maxMarks,
        examDate: a.examDate,
        marksObtained: myMark ? myMark.marksObtained : null,
        remarks: myMark ? myMark.remarks : null,
      };
    })
  );

  return NextResponse.json({
    ok: true,
    todayCode,
    todayDate: dhakaNow.dateStr,
    user: {
      id: user.id,
      name: user.name,
      phone: user.phone,
      role: user.role,
      rollNumber: user.rollNumber,
      batchName: user.batch?.name || null,
      session: user.batch?.session || null,
      yearSemester: user.batch?.yearSemester || null,
    },
    studentMatched: Boolean(studentRecord),
    routineSlots,
    scheduleChanges,
    materials,
    attendanceSummary,
    incourseMarks,
  });
}
