import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

const createNoticeSchema = z.object({
  title: z.string().trim().min(3, "Notice title is required").max(160),
  body: z.string().trim().min(5, "Notice details are required").max(2000),
  category: z
    .enum(["GENERAL", "EXAM", "PRACTICAL", "CLASS", "URGENT"])
    .optional()
    .default("GENERAL"),
  targetBatch: z.string().trim().max(40).optional().default("ALL"),
  isPinned: z.boolean().optional().default(false),
  isPublic: z.boolean().optional().default(true),
});

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const forcePublic = searchParams.get("public") === "1";
    const user = forcePublic ? null : await getCurrentUser().catch(() => null);
    const publicOnly = forcePublic || !user;

    const notices = await prisma.departmentNotice.findMany({
      where: publicOnly ? { isPublic: true } : undefined,
      include: {
        author: {
          select: { id: true, name: true, designation: true, role: true },
        },
      },
      orderBy: [{ isPinned: "desc" }, { createdAt: "desc" }],
      take: publicOnly ? 12 : 40,
    });

    return NextResponse.json(
      { ok: true, notices },
      publicOnly
        ? {
            headers: {
              // Edge CDN cache: absorbs 100,000+ public homepage visitors with ~1 DB query/min
              "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
            },
          }
        : undefined
    );
  } catch (err) {
    console.error("[notices GET error]:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to load notices" },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user || (user.role !== "TEACHER" && user.role !== "ADMIN")) {
    return NextResponse.json(
      { ok: false, error: "Only faculty or admin can publish notices" },
      { status: 403 }
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = createNoticeSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error: parsed.error.issues[0]?.message || "Invalid notice payload",
      },
      { status: 400 }
    );
  }

  const notice = await prisma.departmentNotice.create({
    data: {
      authorId: user.id,
      title: parsed.data.title,
      body: parsed.data.body,
      category: parsed.data.category,
      targetBatch: parsed.data.targetBatch,
      isPinned: parsed.data.isPinned,
      isPublic: parsed.data.isPublic,
    },
    include: {
      author: {
        select: { id: true, name: true, designation: true, role: true },
      },
    },
  });

  return NextResponse.json({ ok: true, notice }, { status: 201 });
}

export async function DELETE(req: Request) {
  const user = await getCurrentUser();
  if (!user || (user.role !== "TEACHER" && user.role !== "ADMIN")) {
    return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ ok: false, error: "Notice ID required" }, { status: 400 });
  }

  const existing = await prisma.departmentNotice.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ ok: false, error: "Notice not found" }, { status: 404 });
  }
  if (user.role !== "ADMIN" && existing.authorId !== user.id) {
    return NextResponse.json(
      { ok: false, error: "You can only delete your own notices" },
      { status: 403 }
    );
  }

  await prisma.departmentNotice.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
