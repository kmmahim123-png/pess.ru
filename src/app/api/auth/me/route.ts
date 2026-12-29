import { NextResponse } from "next/server";
import { hashPassword, verifyPassword } from "@/lib/password";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ ok: false, user: null }, { status: 401 });
  }

  const unreadNotifications = await prisma.notificationLog.count({
    where: { userId: user.id, isRead: false },
  });

  const unreadMessages = await prisma.message.count({
    where: { receiverId: user.id, readAt: null },
  });

  return NextResponse.json({
    ok: true,
    user: {
      id: user.id,
      phone: user.phone,
      name: user.name,
      role: user.role,
      designation: user.designation,
      department: user.department,
      batchId: user.batchId,
      batch: user.batch,
      reminderMinutes: user.reminderMinutes,
      isVerified: user.isVerified,
    },
    unreadNotifications,
    unreadMessages,
  });
}

const updateProfileSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(100).optional(),
  designation: z.string().trim().max(120).optional(),
  reminderMinutes: z.number().int().min(5).max(60).optional(),
  currentPassword: z.string().optional(),
  newPassword: z.string().min(6).max(100).optional(),
});

export async function PATCH(req: Request) {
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

  const parsed = updateProfileSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: parsed.error.issues[0]?.message || "Invalid input" },
      { status: 400 }
    );
  }

  const data: Record<string, unknown> = {};
  if (parsed.data.name) data.name = parsed.data.name.trim();
  if (parsed.data.designation !== undefined)
    data.designation = parsed.data.designation.trim();
  if (parsed.data.reminderMinutes !== undefined)
    data.reminderMinutes = parsed.data.reminderMinutes;

  if (parsed.data.newPassword) {
    if (!parsed.data.currentPassword) {
      return NextResponse.json(
        { ok: false, error: "Enter your current password to set a new password" },
        { status: 400 }
      );
    }
    const valid = await verifyPassword(
      parsed.data.currentPassword,
      user.passwordHash
    );
    if (!valid) {
      return NextResponse.json(
        { ok: false, error: "Current password is incorrect" },
        { status: 400 }
      );
    }
    data.passwordHash = await hashPassword(parsed.data.newPassword);
  }

  const updated = await prisma.user.update({
    where: { id: user.id },
    data,
    include: { batch: true },
  });

  return NextResponse.json({
    ok: true,
    user: {
      id: updated.id,
      phone: updated.phone,
      name: updated.name,
      role: updated.role,
      designation: updated.designation,
      department: updated.department,
      batchId: updated.batchId,
      batch: updated.batch,
      reminderMinutes: updated.reminderMinutes,
    },
  });
}
