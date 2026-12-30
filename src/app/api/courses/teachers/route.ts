import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const courseId = searchParams.get("courseId");
  if (!courseId) {
    return NextResponse.json({ ok: false, error: "courseId is required" }, { status: 400 });
  }

  const course = await prisma.course.findUnique({
    where: { id: courseId },
    select: {
      id: true,
      code: true,
      title: true,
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
        orderBy: { createdAt: "asc" },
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
    },
  });

  if (!course) {
    return NextResponse.json({ ok: false, error: "Course not found" }, { status: 404 });
  }

  return NextResponse.json({
    ok: true,
    courseId: course.id,
    primaryTeacher: course.teacher,
    coTeachers: course.coTeachers.map((ct) => ({
      linkId: ct.id,
      partLabel: ct.partLabel,
      ...ct.teacher,
    })),
  });
}

const addCoTeacherSchema = z.object({
  courseId: z.string().min(1),
  teacherId: z.string().min(1),
  partLabel: z.string().max(60).optional().nullable(),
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

  const parsed = addCoTeacherSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: parsed.error.issues[0]?.message || "Invalid input" },
      { status: 400 }
    );
  }

  const { courseId, teacherId, partLabel } = parsed.data;
  const [course, teacher] = await Promise.all([
    prisma.course.findUnique({ where: { id: courseId }, select: { id: true, teacherId: true } }),
    prisma.user.findFirst({
      where: { id: teacherId, role: { in: ["TEACHER", "ADMIN"] } },
      select: { id: true, name: true },
    }),
  ]);

  if (!course) {
    return NextResponse.json({ ok: false, error: "Course not found" }, { status: 404 });
  }
  if (!teacher) {
    return NextResponse.json({ ok: false, error: "Teacher not found" }, { status: 404 });
  }
  if (course.teacherId === teacherId) {
    return NextResponse.json(
      { ok: false, error: "This teacher is already the primary teacher of this course" },
      { status: 409 }
    );
  }

  const link = await prisma.courseTeacher.upsert({
    where: { courseId_teacherId: { courseId, teacherId } },
    update: { partLabel: partLabel?.trim() || null },
    create: {
      courseId,
      teacherId,
      partLabel: partLabel?.trim() || null,
    },
    include: {
      teacher: {
        select: {
          id: true,
          name: true,
          designation: true,
          isExternal: true,
          homeDepartment: true,
        },
      },
    },
  });

  return NextResponse.json({ ok: true, coTeacher: link });
}

export async function DELETE(req: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== "ADMIN") {
    return NextResponse.json({ ok: false, error: "Admin access required" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const linkId = searchParams.get("linkId");
  const courseId = searchParams.get("courseId");
  const teacherId = searchParams.get("teacherId");

  if (linkId) {
    await prisma.courseTeacher.delete({ where: { id: linkId } }).catch(() => null);
    return NextResponse.json({ ok: true });
  }

  if (courseId && teacherId) {
    await prisma.courseTeacher
      .delete({ where: { courseId_teacherId: { courseId, teacherId } } })
      .catch(() => null);
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json(
    { ok: false, error: "Provide linkId or courseId+teacherId" },
    { status: 400 }
  );
}
