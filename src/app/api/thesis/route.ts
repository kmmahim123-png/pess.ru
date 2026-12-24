import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { parseDhakaDateTime } from "@/lib/utils";

const THESIS_STATUSES = [
  "PROPOSAL",
  "DATA_COLLECTION",
  "ANALYSIS",
  "DRAFT_REVIEW",
  "SUBMITTED",
  "DEFENDED",
] as const;

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }
  if (user.role !== "TEACHER" && user.role !== "ADMIN") {
    return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
  }

  const thesisStudents = await prisma.thesisStudent.findMany({
    where: user.role === "TEACHER" ? { teacherId: user.id } : {},
    orderBy: { updatedAt: "desc" },
    include: {
      teacher: { select: { id: true, name: true, designation: true } },
    },
  });

  return NextResponse.json({ ok: true, thesisStudents });
}

const thesisSchema = z.object({
  studentName: z.string().trim().min(2).max(100),
  rollNumber: z.string().trim().min(2).max(30),
  batchName: z.string().trim().min(2).max(80),
  topicTitle: z.string().trim().min(4).max(250),
  status: z.enum(THESIS_STATUSES).default("PROPOSAL"),
  nextMeetingAt: z.string().optional().nullable(),
  notes: z.string().max(600).optional().nullable(),
});

const patchThesisSchema = z.object({
  id: z.string().min(1, "id required"),
  status: z.enum(THESIS_STATUSES).optional(),
  topicTitle: z.string().trim().min(4).max(250).optional(),
  notes: z.string().max(600).nullable().optional(),
  nextMeetingAt: z.string().nullable().optional(),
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

  const parsed = thesisSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: parsed.error.issues[0]?.message || "Invalid thesis entry" },
      { status: 400 }
    );
  }

  let nextMeetingDate: Date | null = null;
  if (parsed.data.nextMeetingAt) {
    nextMeetingDate = parseDhakaDateTime(parsed.data.nextMeetingAt);
    if (!nextMeetingDate) {
      return NextResponse.json(
        { ok: false, error: "Invalid nextMeetingAt date/time" },
        { status: 400 }
      );
    }
  }

  const created = await prisma.thesisStudent.create({
    data: {
      teacherId: user.id,
      studentName: parsed.data.studentName,
      rollNumber: parsed.data.rollNumber,
      batchName: parsed.data.batchName,
      topicTitle: parsed.data.topicTitle,
      status: parsed.data.status,
      nextMeetingAt: nextMeetingDate,
      notes: parsed.data.notes?.trim() || null,
    },
  });

  return NextResponse.json({ ok: true, thesisStudent: created });
}

export async function PATCH(req: Request) {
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

  const parsed = patchThesisSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: parsed.error.issues[0]?.message || "Invalid thesis update" },
      { status: 400 }
    );
  }

  const { id, status, notes, topicTitle, nextMeetingAt } = parsed.data;

  const existing = await prisma.thesisStudent.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });
  }
  if (user.role === "TEACHER" && existing.teacherId !== user.id) {
    return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
  }

  const data: Record<string, unknown> = {};
  if (status) data.status = status;
  if (notes !== undefined) data.notes = notes ? notes.trim() : null;
  if (topicTitle) data.topicTitle = topicTitle;
  if (nextMeetingAt !== undefined) {
    if (!nextMeetingAt) {
      data.nextMeetingAt = null;
    } else {
      const dt = parseDhakaDateTime(nextMeetingAt);
      if (!dt) {
        return NextResponse.json(
          { ok: false, error: "Invalid nextMeetingAt date/time" },
          { status: 400 }
        );
      }
      data.nextMeetingAt = dt;
    }
  }

  const updated = await prisma.thesisStudent.update({
    where: { id },
    data,
  });

  return NextResponse.json({ ok: true, thesisStudent: updated });
}

export async function DELETE(req: Request) {
  const user = await getCurrentUser();
  if (!user || (user.role !== "TEACHER" && user.role !== "ADMIN")) {
    return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ ok: false, error: "id required" }, { status: 400 });
  }

  const existing = await prisma.thesisStudent.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });
  }
  if (user.role === "TEACHER" && existing.teacherId !== user.id) {
    return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
  }

  await prisma.thesisStudent.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
