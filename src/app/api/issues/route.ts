import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { createAndPushNotification } from "@/lib/push";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  const isFacultyOrAdmin = user.role === "ADMIN" || user.role === "TEACHER";
  const where = isFacultyOrAdmin
    ? {}
    : user.batchId
    ? {
        OR: [
          { reportedById: user.id },
          { course: { batchId: user.batchId } },
        ],
      }
    : { reportedById: user.id };

  const issues = await prisma.roomIssue.findMany({
    where,
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    take: 40,
    include: {
      room: true,
      reportedBy: {
        select: isFacultyOrAdmin
          ? { id: true, name: true, role: true, phone: true }
          : { id: true, name: true, role: true },
      },
      course: { select: { id: true, code: true, title: true, teacherId: true } },
    },
  });

  return NextResponse.json({ ok: true, issues });
}

const createIssueSchema = z.object({
  roomId: z.string().min(1),
  courseId: z.string().optional().nullable(),
  category: z.enum([
    "PROJECTOR",
    "LOCKED_ROOM",
    "AUDIO_MIC",
    "POWER_FAN",
    "OTHER",
  ]),
  description: z.string().min(3, "Describe the classroom issue").max(400),
});

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON payload" }, { status: 400 });
  }
  const parsed = createIssueSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: parsed.error.issues[0]?.message || "Invalid issue report" },
      { status: 400 }
    );
  }

  const room = await prisma.room.findUnique({ where: { id: parsed.data.roomId } });
  if (!room) {
    return NextResponse.json({ ok: false, error: "Room not found" }, { status: 404 });
  }

  const issue = await prisma.roomIssue.create({
    data: {
      roomId: room.id,
      reportedById: user.id,
      courseId: parsed.data.courseId || null,
      category: parsed.data.category,
      description: parsed.data.description.trim(),
    },
    include: {
      room: true,
      course: true,
      reportedBy: { select: { id: true, name: true, role: true } },
    },
  });

  // Notify Department Admins + Relevant Course Teacher
  const admins = await prisma.user.findMany({
    where: { role: "ADMIN" },
    select: { id: true },
  });

  const recipients = new Set(admins.map((a) => a.id));
  if (issue.course?.teacherId) {
    recipients.add(issue.course.teacherId);
  }
  recipients.delete(user.id);

  await Promise.all(
    Array.from(recipients).map((uid) =>
      createAndPushNotification({
        userId: uid,
        title: `⚠️ Classroom Issue: ${room.roomNumber} (${parsed.data.category.replace(
          /_/g,
          " "
        )})`,
        body: `Reported by ${user.name}: ${issue.description}`,
        type: "ROOM_ISSUE",
        url: "/dashboard",
        isUrgent: true,
      })
    )
  );

  return NextResponse.json({ ok: true, issue });
}

const patchIssueSchema = z.object({
  id: z.string().min(1, "id is required"),
  status: z.enum(["OPEN", "IN_PROGRESS", "RESOLVED"]),
  resolutionNote: z.string().max(400).optional().nullable(),
});

export async function PATCH(req: Request) {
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

  const parsed = patchIssueSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: parsed.error.issues[0]?.message || "id and valid status are required" },
      { status: 400 }
    );
  }

  const { id, status, resolutionNote } = parsed.data;
  const existing = await prisma.roomIssue.findUnique({ where: { id }, select: { id: true } });
  if (!existing) {
    return NextResponse.json({ ok: false, error: "Room issue not found" }, { status: 404 });
  }

  const updated = await prisma.roomIssue.update({
    where: { id },
    data: {
      status,
      resolutionNote: resolutionNote?.trim() || null,
      resolvedAt: status === "RESOLVED" ? new Date() : null,
    },
    include: { room: true },
  });

  if (status === "RESOLVED" && updated.reportedById !== user.id) {
    await createAndPushNotification({
      userId: updated.reportedById,
      title: `✅ Room Issue Resolved — ${updated.room.roomNumber}`,
      body: `${user.name} marked the ${updated.category.toLowerCase()} issue in ${
        updated.room.roomNumber
      } as resolved.`,
      type: "ROOM_ISSUE",
      url: "/dashboard/cr",
      isUrgent: false,
    });
  }

  return NextResponse.json({ ok: true, issue: updated });
}
