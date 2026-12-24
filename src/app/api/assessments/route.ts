import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { calculateRuAttendanceStats, isValidDateStr, parseDateOnly } from "@/lib/utils";

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }
  if (user.role !== "TEACHER" && user.role !== "ADMIN") {
    return NextResponse.json(
      { ok: false, error: "Only Faculty Members and Admin can access incourse assessments" },
      { status: 403 }
    );
  }

  const { searchParams } = new URL(req.url);
  const courseId = searchParams.get("courseId");
  if (!courseId) {
    return NextResponse.json({ ok: false, error: "courseId required" }, { status: 400 });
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
  if (user.role === "TEACHER" && course.teacherId !== user.id) {
    return NextResponse.json(
      { ok: false, error: "You can only view assessments for your own assigned courses" },
      { status: 403 }
    );
  }

  const [students, assessments, attendanceSessions] = await Promise.all([
    prisma.student.findMany({
      where: { batchId: course.batchId },
      orderBy: { rollNumber: "asc" },
    }),
    prisma.assessment.findMany({
      where: { courseId: course.id },
      orderBy: { createdAt: "asc" },
      include: { marks: true },
    }),
    prisma.attendanceSession.findMany({
      where: { courseId: course.id },
      include: { records: true },
    }),
  ]);

  const totalClasses = attendanceSessions.length;
  const attendedByStudent = new Map<string, number>();
  for (const sess of attendanceSessions) {
    for (const r of sess.records) {
      if (r.isPresent) {
        attendedByStudent.set(r.studentId, (attendedByStudent.get(r.studentId) || 0) + 1);
      }
    }
  }

  const studentRows = students.map((st) => {
    const attended = attendedByStudent.get(st.id) || 0;
    const attStats = calculateRuAttendanceStats(
      attended,
      totalClasses,
      course.attendanceMaxMarks,
      course.collegiateThreshold,
      course.nonCollegiateThreshold
    );

    const marksByAssessment: Record<string, number | null> = {};
    let assessmentTotal = 0;

    for (const ass of assessments) {
      const m = ass.marks.find((x) => x.studentId === st.id);
      if (m) {
        marksByAssessment[ass.id] = m.marksObtained;
        assessmentTotal += m.marksObtained;
      } else {
        marksByAssessment[ass.id] = null;
      }
    }

    const grandTotal =
      Math.round((attStats.marks + assessmentTotal + Number.EPSILON) * 100) / 100;

    return {
      studentId: st.id,
      rollNumber: st.rollNumber,
      name: st.name,
      attendancePercentage: attStats.percentage,
      attendanceStatus: attStats.status,
      attendanceMarks: attStats.marks,
      marksByAssessment,
      assessmentTotal: Math.round(assessmentTotal * 100) / 100,
      grandTotal,
    };
  });

  const maxAssessmentsTotal = assessments.reduce((sum, a) => sum + a.maxMarks, 0);

  return NextResponse.json({
    ok: true,
    course,
    students,
    assessments,
    studentRows,
    maxMarksSummary: {
      attendanceMax: course.attendanceMaxMarks,
      assessmentsMax: maxAssessmentsTotal,
      combinedMax: course.attendanceMaxMarks + maxAssessmentsTotal,
    },
  });
}

const createAssessmentSchema = z.object({
  courseId: z.string().min(1),
  title: z.string().trim().min(2).max(100),
  type: z.enum(["INCOURSE", "TUTORIAL", "ASSIGNMENT", "PRESENTATION"]),
  maxMarks: z.number().min(1).max(100),
  examDate: z
    .string()
    .refine((v) => !v || isValidDateStr(v), "Valid YYYY-MM-DD examDate is required")
    .optional()
    .nullable(),
});

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user || (user.role !== "TEACHER" && user.role !== "ADMIN")) {
    return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = createAssessmentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: parsed.error.issues[0]?.message || "Invalid assessment" },
      { status: 400 }
    );
  }

  const course = await prisma.course.findUnique({
    where: { id: parsed.data.courseId },
  });
  if (!course) {
    return NextResponse.json({ ok: false, error: "Course not found" }, { status: 404 });
  }
  if (user.role === "TEACHER" && course.teacherId !== user.id) {
    return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
  }

  const created = await prisma.assessment.create({
    data: {
      courseId: course.id,
      title: parsed.data.title.trim(),
      type: parsed.data.type,
      maxMarks: parsed.data.maxMarks,
      examDate: parsed.data.examDate ? parseDateOnly(parsed.data.examDate) : null,
    },
  });

  return NextResponse.json({ ok: true, assessment: created });
}

const bulkMarksSchema = z.object({
  assessmentId: z.string().min(1),
  marks: z.array(
    z.object({
      studentId: z.string().min(1),
      marksObtained: z.number().min(0).nullable(),
      remarks: z.string().optional().nullable(),
    })
  ),
});

export async function PUT(req: Request) {
  const user = await getCurrentUser();
  if (!user || (user.role !== "TEACHER" && user.role !== "ADMIN")) {
    return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = bulkMarksSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: parsed.error.issues[0]?.message || "Invalid marks payload" },
      { status: 400 }
    );
  }

  const assessment = await prisma.assessment.findUnique({
    where: { id: parsed.data.assessmentId },
    include: { course: true },
  });
  if (!assessment) {
    return NextResponse.json({ ok: false, error: "Assessment not found" }, { status: 404 });
  }
  if (user.role === "TEACHER" && assessment.course.teacherId !== user.id) {
    return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
  }

  const uniqueStudentIds = Array.from(new Set(parsed.data.marks.map((m) => m.studentId)));
  if (uniqueStudentIds.length > 0) {
    const validStudents = await prisma.student.findMany({
      where: {
        batchId: assessment.course.batchId,
        id: { in: uniqueStudentIds },
      },
      select: { id: true },
    });
    if (validStudents.length !== uniqueStudentIds.length) {
      return NextResponse.json(
        { ok: false, error: "One or more students do not belong to this course's batch" },
        { status: 400 }
      );
    }
  }

  for (const item of parsed.data.marks) {
    if (item.marksObtained !== null && item.marksObtained > assessment.maxMarks) {
      return NextResponse.json(
        {
          ok: false,
          error: `Marks cannot exceed max marks (${assessment.maxMarks})`,
        },
        { status: 400 }
      );
    }
  }

  await prisma.$transaction(async (tx) => {
    for (const item of parsed.data.marks) {
      if (item.marksObtained === null) {
        await tx.assessmentMark.deleteMany({
          where: {
            assessmentId: assessment.id,
            studentId: item.studentId,
          },
        });
      } else {
        await tx.assessmentMark.upsert({
          where: {
            assessmentId_studentId: {
              assessmentId: assessment.id,
              studentId: item.studentId,
            },
          },
          update: {
            marksObtained: item.marksObtained,
            remarks: item.remarks || null,
          },
          create: {
            assessmentId: assessment.id,
            studentId: item.studentId,
            marksObtained: item.marksObtained,
            remarks: item.remarks || null,
          },
        });
      }
    }
  });

  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  const user = await getCurrentUser();
  if (!user || (user.role !== "TEACHER" && user.role !== "ADMIN")) {
    return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ ok: false, error: "Assessment id required" }, { status: 400 });
  }

  const assessment = await prisma.assessment.findUnique({
    where: { id },
    include: { course: true },
  });
  if (!assessment) {
    return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });
  }
  if (user.role === "TEACHER" && assessment.course.teacherId !== user.id) {
    return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
  }

  await prisma.assessment.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
