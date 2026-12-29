import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  const rooms = await prisma.room.findMany({
    orderBy: { roomNumber: "asc" },
    include: {
      issues: {
        where: { status: { not: "RESOLVED" } },
        orderBy: { createdAt: "desc" },
      },
    },
  });

  return NextResponse.json({ ok: true, rooms });
}

const roomSchema = z.object({
  roomNumber: z.string().trim().min(2).max(60),
  building: z.string().trim().min(2).max(120),
  capacity: z.number().int().min(5).max(500),
  hasProjector: z.boolean().default(true),
  isLab: z.boolean().default(false),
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

  const parsed = roomSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: parsed.error.issues[0]?.message || "Invalid room data" },
      { status: 400 }
    );
  }

  const existingRooms = await prisma.room.findMany({
    select: { id: true, roomNumber: true },
  });
  const targetRoomNorm = parsed.data.roomNumber.trim().toLowerCase();
  const duplicate = existingRooms.find(
    (r) => r.roomNumber.trim().toLowerCase() === targetRoomNorm
  );
  if (duplicate) {
    return NextResponse.json(
      { ok: false, error: `Room "${parsed.data.roomNumber}" already exists` },
      { status: 409 }
    );
  }

  const room = await prisma.room.create({ data: parsed.data });
  return NextResponse.json({ ok: true, room });
}

export async function DELETE(req: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== "ADMIN") {
    return NextResponse.json({ ok: false, error: "Admin access required" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ ok: false, error: "Room id required" }, { status: 400 });
  }

  const existing = await prisma.room.findUnique({ where: { id }, select: { id: true } });
  if (!existing) {
    return NextResponse.json({ ok: false, error: "Room not found" }, { status: 404 });
  }

  await prisma.room.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
