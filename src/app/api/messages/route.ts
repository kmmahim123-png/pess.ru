import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { createAndPushNotification } from "@/lib/push";
import { decryptSensitiveText, encryptSensitiveText } from "@/lib/crypto";

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }
  if (user.role === "STUDENT") {
    return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
  }

  // Fail-closed for any CR account without a batchId
  if (user.role === "CR" && !user.batchId) {
    return NextResponse.json({
      ok: true,
      courses: [],
      activeCourseId: null,
      messages: [],
      unreadByCourse: {},
    });
  }

  const { searchParams } = new URL(req.url);
  const requestedCourseId = searchParams.get("courseId");

  // List accessible courses for course-wise Teacher <-> CR chat threads
  const courses = await prisma.course.findMany({
    where:
      user.role === "TEACHER"
        ? { teacherId: user.id }
        : user.role === "CR"
        ? { batchId: user.batchId! }
        : {},
    orderBy: { code: "asc" },
    include: {
      teacher: { select: { id: true, name: true, designation: true, phone: true } },
      batch: {
        include: {
          users: {
            where: { role: "CR" },
            select: { id: true, name: true, designation: true, phone: true },
          },
        },
      },
    },
  });

  // Strict authorization check: caller must own or belong to requestedCourseId
  if (requestedCourseId && !courses.some((c) => c.id === requestedCourseId)) {
    return NextResponse.json(
      { ok: false, error: "You do not have permission to view this course thread" },
      { status: 403 }
    );
  }

  // Unread count per course for current user
  const unreadGroups = await prisma.message.groupBy({
    by: ["courseId"],
    where: {
      receiverId: user.id,
      readAt: null,
    },
    _count: { _all: true },
  });
  const unreadByCourse: Record<string, number> = {};
  for (const g of unreadGroups) {
    unreadByCourse[g.courseId] = g._count._all;
  }

  const activeCourseId = requestedCourseId || courses[0]?.id || null;
  let messages: Array<unknown> = [];

  if (activeCourseId) {
    const rawMessages = await prisma.message.findMany({
      where: {
        courseId: activeCourseId,
        OR: [{ senderId: user.id }, { receiverId: user.id }],
      },
      orderBy: { createdAt: "asc" },
      take: 150,
      include: {
        sender: { select: { id: true, name: true, role: true, designation: true } },
        receiver: { select: { id: true, name: true, role: true } },
      },
    });
    messages = await Promise.all(
      rawMessages.map(async (m) => ({
        ...m,
        content: await decryptSensitiveText(m.content),
      }))
    );

    // Mark messages sent to current user in this thread as read
    await prisma.message.updateMany({
      where: {
        courseId: activeCourseId,
        receiverId: user.id,
        readAt: null,
      },
      data: { readAt: new Date() },
    });
    unreadByCourse[activeCourseId] = 0;
  }

  return NextResponse.json({
    ok: true,
    courses,
    activeCourseId,
    messages,
    unreadByCourse,
  });
}

const sendMessageSchema = z.object({
  courseId: z.string().min(1),
  receiverId: z.string().optional(),
  content: z.string().trim().min(1, "Message cannot be empty").max(1000),
});

export async function POST(req: Request) {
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

  const parsed = sendMessageSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: parsed.error.issues[0]?.message || "Invalid message" },
      { status: 400 }
    );
  }

  const course = await prisma.course.findUnique({
    where: { id: parsed.data.courseId },
    include: {
      batch: {
        include: {
          users: { where: { role: "CR" }, select: { id: true, name: true } },
        },
      },
    },
  });

  if (!course) {
    return NextResponse.json({ ok: false, error: "Course not found" }, { status: 404 });
  }

  // Strict authorization check: prevent cross-batch CR injection and cross-teacher IDOR
  if (user.role === "CR" && (!user.batchId || course.batchId !== user.batchId)) {
    return NextResponse.json(
      { ok: false, error: "You can only message teachers for courses in your own batch" },
      { status: 403 }
    );
  }
  if (user.role === "TEACHER" && course.teacherId !== user.id) {
    return NextResponse.json(
      { ok: false, error: "You can only send messages in your own assigned courses" },
      { status: 403 }
    );
  }

  // Determine recipient(s): CR -> Course Teacher; Teacher/Admin -> Batch CR
  let targetReceiverId = parsed.data.receiverId || "";
  if (user.role === "CR") {
    targetReceiverId = course.teacherId;
  } else if (!targetReceiverId) {
    targetReceiverId = course.batch.users[0]?.id || course.teacherId;
  }

  const encryptedContent = await encryptSensitiveText(parsed.data.content);
  const createdRaw = await prisma.message.create({
    data: {
      courseId: course.id,
      senderId: user.id,
      receiverId: targetReceiverId,
      content: encryptedContent,
    },
    include: {
      sender: { select: { id: true, name: true, role: true, designation: true } },
      receiver: { select: { id: true, name: true, role: true } },
    },
  });
  const created = { ...createdRaw, content: parsed.data.content };

  if (targetReceiverId && targetReceiverId !== user.id) {
    await createAndPushNotification({
      userId: targetReceiverId,
      title: `💬 ${course.code} — Message from ${user.name}`,
      body: parsed.data.content.slice(0, 120),
      type: "CHAT_MESSAGE",
      url: `/dashboard/messages?courseId=${course.id}`,
      isUrgent: false,
    });
  }

  return NextResponse.json({ ok: true, message: created });
}
