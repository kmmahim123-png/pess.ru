import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { createAndPushNotification } from "@/lib/push";
import { parseDhakaDateTime } from "@/lib/utils";

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }
  if (user.role !== "TEACHER" && user.role !== "ADMIN") {
    return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const category = searchParams.get("category");
  const teacherId = searchParams.get("teacherId");

  const where: Record<string, unknown> = {};
  if (user.role === "TEACHER") {
    where.teacherId = user.id;
  } else if (teacherId) {
    where.teacherId = teacherId;
  }
  if (category && category !== "ALL") {
    where.category = category;
  }

  const duties = await prisma.facultyDuty.findMany({
    where,
    orderBy: [{ isCompleted: "asc" }, { dueDateTime: "asc" }],
    include: {
      teacher: { select: { id: true, name: true, designation: true } },
    },
  });

  return NextResponse.json({ ok: true, duties });
}

const dutySchema = z.object({
  teacherId: z.string().optional(),
  category: z.enum([
    "EXAM_COMMITTEE",
    "INVIGILATION",
    "SCRIPT_DEADLINE",
    "MEETING",
    "VIVA",
  ]),
  title: z.string().min(2).max(160),
  description: z.string().max(400).optional().nullable(),
  dueDateTime: z.string().min(10),
  location: z.string().max(120).optional().nullable(),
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

  const parsed = dutySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: parsed.error.issues[0]?.message || "Invalid duty data" },
      { status: 400 }
    );
  }

  const dueDate = parseDhakaDateTime(parsed.data.dueDateTime);
  if (!dueDate) {
    return NextResponse.json(
      { ok: false, error: "Invalid dueDateTime format" },
      { status: 400 }
    );
  }

  const targetTeacherId =
    user.role === "ADMIN" && parsed.data.teacherId
      ? parsed.data.teacherId
      : user.id;

  if (user.role === "ADMIN" && parsed.data.teacherId) {
    const teacherExists = await prisma.user.findFirst({
      where: { id: parsed.data.teacherId, role: { in: ["TEACHER", "ADMIN"] } },
      select: { id: true },
    });
    if (!teacherExists) {
      return NextResponse.json({ ok: false, error: "Assigned teacher not found" }, { status: 404 });
    }
  }

  const duty = await prisma.facultyDuty.create({
    data: {
      teacherId: targetTeacherId,
      category: parsed.data.category,
      title: parsed.data.title.trim(),
      description: parsed.data.description?.trim() || null,
      dueDateTime: dueDate,
      location: parsed.data.location?.trim() || null,
    },
    include: {
      teacher: { select: { id: true, name: true, designation: true } },
    },
  });

  if (targetTeacherId !== user.id) {
    await createAndPushNotification({
      userId: targetTeacherId,
      title: `📋 New Departmental Duty Assigned`,
      body: `${duty.title} (${duty.category.replace(/_/g, " ")}) — ${
        duty.location || "Dept. of PESS"
      }`,
      type: "DUTY_REMINDER",
      url: "/dashboard/duties",
      isUrgent: false,
    });
  }

  return NextResponse.json({ ok: true, duty });
}

export async function PATCH(req: Request) {
  const user = await getCurrentUser();
  if (!user || (user.role !== "TEACHER" && user.role !== "ADMIN")) {
    return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
  }

  let body: { id?: unknown; isCompleted?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON payload" }, { status: 400 });
  }
  const id = String(body.id || "");
  if (!id) {
    return NextResponse.json({ ok: false, error: "Duty id required" }, { status: 400 });
  }

  const existing = await prisma.facultyDuty.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ ok: false, error: "Duty not found" }, { status: 404 });
  }
  if (user.role === "TEACHER" && existing.teacherId !== user.id) {
    return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
  }

  const updated = await prisma.facultyDuty.update({
    where: { id },
    data: {
      isCompleted:
        typeof body.isCompleted === "boolean"
          ? body.isCompleted
          : !existing.isCompleted,
    },
  });

  return NextResponse.json({ ok: true, duty: updated });
}

export async function DELETE(req: Request) {
  const user = await getCurrentUser();
  if (!user || (user.role !== "TEACHER" && user.role !== "ADMIN")) {
    return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ ok: false, error: "Duty id required" }, { status: 400 });
  }

  const existing = await prisma.facultyDuty.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });
  }
  if (user.role === "TEACHER" && existing.teacherId !== user.id) {
    return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
  }

  await prisma.facultyDuty.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
