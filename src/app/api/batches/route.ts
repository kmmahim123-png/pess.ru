import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    const batches = await prisma.batch.findMany({
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        name: true,
        session: true,
        yearSemester: true,
      },
    });
    return NextResponse.json({ ok: true, batches });
  }

  const batches = await prisma.batch.findMany({
    orderBy: { createdAt: "asc" },
    include: {
      _count: {
        select: { students: true, courses: true, users: true },
      },
    },
  });
  return NextResponse.json({ ok: true, batches });
}

const batchSchema = z.object({
  name: z.string().trim().min(2).max(100),
  session: z.string().trim().min(4).max(30),
  yearSemester: z.string().trim().min(2).max(80),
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

  const parsed = batchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: parsed.error.issues[0]?.message || "Invalid batch data" },
      { status: 400 }
    );
  }

  const batch = await prisma.batch.create({
    data: parsed.data,
  });
  return NextResponse.json({ ok: true, batch });
}

export async function DELETE(req: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== "ADMIN") {
    return NextResponse.json({ ok: false, error: "Admin access required" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ ok: false, error: "Batch id required" }, { status: 400 });
  }

  const existing = await prisma.batch.findUnique({ where: { id }, select: { id: true } });
  if (!existing) {
    return NextResponse.json({ ok: false, error: "Batch not found" }, { status: 404 });
  }

  await prisma.batch.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
