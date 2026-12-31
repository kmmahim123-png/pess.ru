import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { getTeacherCourseIds, isTeacherAssignedToCourse } from "@/lib/course-access";

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const teacherId = searchParams.get("teacherId");
  const batchId = searchParams.get("batchId");
  const mineOnly = searchParams.get("mine") === "true";

  const where: Record<string, unknown> = {};
  if (user.role === "CR" || user.role === "STUDENT") {
    if (!user.batchId) {
      return NextResponse.json({ ok: true, courses: [] });
    }
    where.batchId = user.batchId;
  } else {
    if (mineOnly && user.role === "TEACHER") {
      const myCourseIds = await getTeacherCourseIds(user.id);
      where.id = { in: myCourseIds.length > 0 ? myCourseIds : ["__none__"] };
    } else if (teacherId) {
      const theirCourseIds = await getTeacherCourseIds(teacherId);
      where.id = { in: theirCourseIds.length > 0 ? theirCourseIds : ["__none__"] };
    }
    if (batchId) {
      where.batchId = batchId;
    }
  }

  const courses = await prisma.course.findMany({
    where,
    orderBy: { code: "asc" },
    include: {
      batch: true,
      teacher: {
        select: {
          id: true,
          name: true,
          designation: true,
          phone: true,
          isExternal: true,
          homeDepartment: true,
        },
      },
      coTeachers: {
        select: {
          id: true,
          partLabel: true,
          teacher: {
            select: {
              id: true,
              name: true,
              designation: true,
              phone: true,
              isExternal: true,
              homeDepartment: true,
            },
          },
        },
      },
      _count: {
        select: {
          materials: true,
          attendanceSessions: true,
          assessments: true,
        },
      },
    },
  });

  return NextResponse.json({ ok: true, courses });
}

const createCourseSchema = z.object({
  code: z.string().min(3).max(30),
  title: z.string().min(3).max(150),
  credits: z.number().min(0.5).max(12).default(4),
  batchId: z.string().min(1),
  teacherId: z.string().min(1),
  attendanceMaxMarks: z.number().min(1).max(30).default(10),
});

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== "ADMIN") {
    return NextResponse.json({ ok: false, error: "Admin access required" }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = createCourseSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: parsed.error.issues[0]?.message || "Invalid course data" },
      { status: 400 }
    );
  }

  const [batchExists, teacherExists, batchCourses] = await Promise.all([
    prisma.batch.findUnique({ where: { id: parsed.data.batchId }, select: { id: true } }),
    prisma.user.findFirst({
      where: { id: parsed.data.teacherId, role: { in: ["TEACHER", "ADMIN"] } },
      select: { id: true },
    }),
    prisma.course.findMany({
      where: { batchId: parsed.data.batchId },
      select: { id: true, code: true },
    }),
  ]);
  const normalizedNewCode = parsed.data.code.trim().toLowerCase();
  const duplicateCourse = batchCourses.find(
    (c) => c.code.trim().toLowerCase() === normalizedNewCode
  );

  if (!batchExists) {
    return NextResponse.json({ ok: false, error: "Selected batch was not found" }, { status: 404 });
  }
  if (!teacherExists) {
    return NextResponse.json({ ok: false, error: "Selected teacher was not found" }, { status: 404 });
  }
  if (duplicateCourse) {
    return NextResponse.json(
      { ok: false, error: `Course "${parsed.data.code.trim()}" already exists for this batch` },
      { status: 409 }
    );
  }

  const course = await prisma.course.create({
    data: {
      ...parsed.data,
      code: parsed.data.code.trim(),
      title: parsed.data.title.trim(),
      syllabusTopics: [],
    },
    include: { batch: true, teacher: { select: { id: true, name: true } } },
  });

  return NextResponse.json({ ok: true, course });
}

const updateCourseSchema = z.object({
  courseId: z.string().min(1),
  syllabusTopics: z
    .array(
      z.object({
        id: z.string(),
        title: z.string().min(1),
        completed: z.boolean(),
        assignedTeacherId: z.string().optional().nullable(),
        assignedTeacherName: z.string().optional().nullable(),
        hasCt: z.boolean().optional().default(false),
        ctQuestions: z
          .array(
            z.object({
              id: z.string(),
              text: z.string().min(1),
              createdAt: z.string().optional(),
            })
          )
          .optional()
          .default([]),
      })
    )
    .optional(),
  attendanceMaxMarks: z.number().min(1).max(30).optional(),
  collegiateThreshold: z.number().min(50).max(95).optional(),
  nonCollegiateThreshold: z.number().min(30).max(85).optional(),
});

export async function PATCH(req: Request) {
  const user = await getCurrentUser();
  if (!user || user.role === "STUDENT") {
    return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = updateCourseSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: parsed.error.issues[0]?.message || "Invalid update" },
      { status: 400 }
    );
  }

  const existing = await prisma.course.findUnique({
    where: { id: parsed.data.courseId },
  });
  if (!existing) {
    return NextResponse.json({ ok: false, error: "Course not found" }, { status: 404 });
  }

  if (user.role === "CR") {
    if (!user.batchId || existing.batchId !== user.batchId) {
      return NextResponse.json(
        { ok: false, error: "CRs can only update chapter progress for their own batch" },
        { status: 403 }
      );
    }
    if (
      parsed.data.attendanceMaxMarks !== undefined ||
      parsed.data.collegiateThreshold !== undefined ||
      parsed.data.nonCollegiateThreshold !== undefined
    ) {
      return NextResponse.json(
        { ok: false, error: "Only teachers can change attendance marks or thresholds" },
        { status: 403 }
      );
    }
  } else if (user.role === "TEACHER") {
    const allowed = await isTeacherAssignedToCourse(existing.id, user.id);
    if (!allowed) {
      return NextResponse.json(
        { ok: false, error: "You can only update your own assigned courses" },
        { status: 403 }
      );
    }
  }

  const nextCollegiate = parsed.data.collegiateThreshold ?? existing.collegiateThreshold;
  const nextNonCollegiate =
    parsed.data.nonCollegiateThreshold ?? existing.nonCollegiateThreshold;
  if (nextNonCollegiate >= nextCollegiate) {
    return NextResponse.json(
      {
        ok: false,
        error: "Non-Collegiate threshold must be strictly lower than Collegiate threshold",
      },
      { status: 400 }
    );
  }

  const data: Record<string, unknown> = {};
  if (parsed.data.syllabusTopics !== undefined)
    data.syllabusTopics = parsed.data.syllabusTopics;
  if (parsed.data.attendanceMaxMarks !== undefined)
    data.attendanceMaxMarks = parsed.data.attendanceMaxMarks;
  if (parsed.data.collegiateThreshold !== undefined)
    data.collegiateThreshold = parsed.data.collegiateThreshold;
  if (parsed.data.nonCollegiateThreshold !== undefined)
    data.nonCollegiateThreshold = parsed.data.nonCollegiateThreshold;

  const updated = await prisma.course.update({
    where: { id: existing.id },
    data,
  });

  return NextResponse.json({ ok: true, course: updated });
}

export async function DELETE(req: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== "ADMIN") {
    return NextResponse.json({ ok: false, error: "Admin access required" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ ok: false, error: "Course id required" }, { status: 400 });
  }

  const existing = await prisma.course.findUnique({ where: { id }, select: { id: true } });
  if (!existing) {
    return NextResponse.json({ ok: false, error: "Course not found" }, { status: 404 });
  }

  await prisma.course.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
