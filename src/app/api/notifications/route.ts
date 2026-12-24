import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const limit = Math.min(50, Math.max(5, Number(searchParams.get("limit")) || 25));

  const [notifications, unreadCount] = await Promise.all([
    prisma.notificationLog.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: limit,
    }),
    prisma.notificationLog.count({
      where: { userId: user.id, isRead: false },
    }),
  ]);

  return NextResponse.json({
    ok: true,
    notifications,
    unreadCount,
  });
}

export async function PATCH(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  if (body.markAllRead) {
    await prisma.notificationLog.updateMany({
      where: { userId: user.id, isRead: false },
      data: { isRead: true },
    });
  } else if (body.id) {
    await prisma.notificationLog.updateMany({
      where: { id: String(body.id), userId: user.id },
      data: { isRead: true },
    });
  }

  return NextResponse.json({ ok: true });
}
