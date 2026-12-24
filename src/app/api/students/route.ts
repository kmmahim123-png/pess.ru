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
  const batchId = searchParams.get("batchId");

  if (user.role === "CR") {
    if (!user.batchId) {
      return NextResponse.json({ ok: true, students: [] });
    }
    if (batchId && batchId !== user.batchId) {
      return NextResponse.json(
        { ok: false, error: "You can only view students in your own batch" },
        { status: 403 }
      );
    }
    const students = await prisma.student.findMany({
      where: { batchId: user.batchId },
      orderBy: { rollNumber: "asc" },
      include: { batch: true },
    });
    return NextResponse.json({ ok: true, students });
  }

  if (user.role === "TEACHER") {
    const teacherCourses = await prisma.course.findMany({
      where: { teacherId: user.id },
      select: { batchId: true },
    });
    const allowedBatchIds = Array.from(new Set(teacherCourses.map((c) => c.batchId)));
    if (allowedBatchIds.length === 0) {
      return NextResponse.json({ ok: true, students: [] });
    }
    if (batchId && !allowedBatchIds.includes(batchId)) {
      return NextResponse.json(
        { ok: false, error: "You can only view students from batches you teach" },
        { status: 403 }
      );
    }
    const students = await prisma.student.findMany({
      where: batchId ? { batchId } : { batchId: { in: allowedBatchIds } },
      orderBy: { rollNumber: "asc" },
      include: { batch: true },
    });
    return NextResponse.json({ ok: true, students });
  }

  const students = await prisma.student.findMany({
    where: batchId ? { batchId } : {},
    orderBy: { rollNumber: "asc" },
    include: { batch: true },
  });

  return NextResponse.json({ ok: true, students });
}

const addStudentSchema = z.object({
  batchId: z.string().min(1),
  rollNumber: z.string().trim().min(2).max(30),
  name: z.string().trim().min(2).max(100),
});

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user || (user.role !== "ADMIN" && user.role !== "TEACHER")) {
    return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = addStudentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: parsed.error.issues[0]?.message || "Invalid student data" },
      { status: 400 }
    );
  }

  const batchExists = await prisma.batch.findUnique({
    where: { id: parsed.data.batchId },
    select: { id: true },
  });
  if (!batchExists) {
    return NextResponse.json({ ok: false, error: "Selected batch not found" }, { status: 404 });
  }

  try {
    const student = await prisma.student.create({
      data: {
        batchId: parsed.data.batchId,
        rollNumber: parsed.data.rollNumber,
        name: parsed.data.name,
      },
    });
    return NextResponse.json({ ok: true, student });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Roll number already exists in this batch" },
      { status: 409 }
    );
  }
}

export async function DELETE(req: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== "ADMIN") {
    return NextResponse.json({ ok: false, error: "Admin access required" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ ok: false, error: "Student id required" }, { status: 400 });
  }

  const existing = await prisma.student.findUnique({ where: { id }, select: { id: true } });
  if (!existing) {
    return NextResponse.json({ ok: false, error: "Student not found" }, { status: 404 });
  }

  await prisma.student.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
