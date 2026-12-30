import { NextResponse } from "next/server";
import { hashPassword } from "@/lib/password";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { isValidBdPhone, normalizeBdPhoneLocal } from "@/lib/phone";

const SAFE_USER_SELECT = {
  id: true,
  phone: true,
  name: true,
  role: true,
  designation: true,
  isExternal: true,
  homeDepartment: true,
  rollNumber: true,
  batchId: true,
  batch: true,
  isVerified: true,
  createdAt: true,
} as const;

export async function GET() {
  const user = await getCurrentUser();
  if (!user || user.role !== "ADMIN") {
    return NextResponse.json({ ok: false, error: "Admin access required" }, { status: 403 });
  }

  const users = await prisma.user.findMany({
    orderBy: [{ role: "asc" }, { name: "asc" }],
    select: SAFE_USER_SELECT,
  });

  return NextResponse.json({ ok: true, users });
}

const adminCreateUserSchema = z.object({
  phone: z.string().min(10),
  name: z.string().trim().min(2).max(100),
  role: z.enum(["ADMIN", "TEACHER", "CR", "STUDENT"]),
  designation: z.string().trim().max(120).optional(),
  isExternal: z.boolean().optional().default(false),
  homeDepartment: z.string().trim().max(120).optional().nullable(),
  rollNumber: z.string().trim().max(40).optional().nullable(),
  batchId: z.string().optional().nullable(),
  password: z.string().min(6).default("Password123!"),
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

  const parsed = adminCreateUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: parsed.error.issues[0]?.message || "Invalid user data" },
      { status: 400 }
    );
  }

  const phone = normalizeBdPhoneLocal(parsed.data.phone);
  if (!isValidBdPhone(phone)) {
    return NextResponse.json(
      { ok: false, error: "Invalid Bangladesh mobile number" },
      { status: 400 }
    );
  }

  if (parsed.data.role === "CR" || parsed.data.role === "STUDENT") {
    if (!parsed.data.batchId) {
      return NextResponse.json(
        { ok: false, error: "CRs and Students must be assigned to a valid batch" },
        { status: 400 }
      );
    }
    const batchExists = await prisma.batch.findUnique({ where: { id: parsed.data.batchId } });
    if (!batchExists) {
      return NextResponse.json(
        { ok: false, error: "Selected batch was not found" },
        { status: 404 }
      );
    }
  }

  const exists = await prisma.user.findUnique({ where: { phone } });
  if (exists) {
    return NextResponse.json(
      { ok: false, error: "A user with this mobile number already exists" },
      { status: 409 }
    );
  }

  const passwordHash = await hashPassword(parsed.data.password);
  const created = await prisma.user.create({
    data: {
      phone,
      passwordHash,
      name: parsed.data.name,
      role: parsed.data.role,
      designation: parsed.data.designation || null,
      isExternal: parsed.data.role === "TEACHER" ? Boolean(parsed.data.isExternal) : false,
      homeDepartment:
        parsed.data.role === "TEACHER" && parsed.data.isExternal
          ? parsed.data.homeDepartment?.trim() || "Visiting Faculty"
          : null,
      rollNumber: parsed.data.role === "STUDENT" ? parsed.data.rollNumber?.trim() || null : null,
      batchId:
        parsed.data.role === "CR" || parsed.data.role === "STUDENT"
          ? parsed.data.batchId!
          : null,
      isVerified: true,
    },
    select: SAFE_USER_SELECT,
  });

  return NextResponse.json({ ok: true, user: created });
}

const adminPatchUserSchema = z.object({
  id: z.string().min(1, "User id required"),
  name: z.string().trim().min(2).max(100).optional(),
  phone: z.string().min(10).optional(),
  isVerified: z.boolean().optional(),
  role: z.enum(["ADMIN", "TEACHER", "CR", "STUDENT"]).optional(),
  designation: z.string().trim().max(120).nullable().optional(),
  isExternal: z.boolean().optional(),
  homeDepartment: z.string().trim().max(120).nullable().optional(),
  batchId: z.string().nullable().optional(),
});

export async function PATCH(req: Request) {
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

  const parsed = adminPatchUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: parsed.error.issues[0]?.message || "Invalid update payload" },
      { status: 400 }
    );
  }

  const { id, name, phone, isVerified, role, designation, isExternal, homeDepartment, batchId } = parsed.data;

  if (id === user.id) {
    if (isVerified === false) {
      return NextResponse.json(
        { ok: false, error: "You cannot suspend your own Admin account" },
        { status: 400 }
      );
    }
    if (role && role !== "ADMIN") {
      return NextResponse.json(
        { ok: false, error: "You cannot demote your own Admin account" },
        { status: 400 }
      );
    }
  }

  const existing = await prisma.user.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ ok: false, error: "User not found" }, { status: 404 });
  }

  const effectiveRole = role ?? existing.role;
  const effectiveBatchId = batchId !== undefined ? batchId || null : existing.batchId;

  if (effectiveRole === "CR") {
    if (!effectiveBatchId) {
      return NextResponse.json(
        { ok: false, error: "Class Representatives must be assigned to a batch" },
        { status: 400 }
      );
    }
    const batchExists = await prisma.batch.findUnique({ where: { id: effectiveBatchId } });
    if (!batchExists) {
      return NextResponse.json(
        { ok: false, error: "Selected batch was not found" },
        { status: 404 }
      );
    }
  }

  const data: Record<string, unknown> = {};
  if (name !== undefined) data.name = name;
  if (phone !== undefined) {
    const normalizedPhone = normalizeBdPhoneLocal(phone);
    if (!isValidBdPhone(normalizedPhone)) {
      return NextResponse.json(
        { ok: false, error: "Invalid Bangladesh mobile number" },
        { status: 400 }
      );
    }
    if (normalizedPhone !== existing.phone) {
      const phoneTaken = await prisma.user.findUnique({
        where: { phone: normalizedPhone },
        select: { id: true },
      });
      if (phoneTaken && phoneTaken.id !== id) {
        return NextResponse.json(
          { ok: false, error: "This mobile number is already used by another account" },
          { status: 409 }
        );
      }
      data.phone = normalizedPhone;
    }
  }
  if (typeof isVerified === "boolean") data.isVerified = isVerified;
  if (role) data.role = role;
  if (designation !== undefined) data.designation = designation;
  if (typeof isExternal === "boolean") data.isExternal = isExternal;
  if (homeDepartment !== undefined) data.homeDepartment = homeDepartment;
  if (batchId !== undefined || role) {
    data.batchId =
      effectiveRole === "CR" || effectiveRole === "STUDENT"
        ? effectiveBatchId
        : null;
  }

  const updated = await prisma.user.update({
    where: { id },
    data,
    select: SAFE_USER_SELECT,
  });

  return NextResponse.json({ ok: true, user: updated });
}

export async function DELETE(req: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== "ADMIN") {
    return NextResponse.json({ ok: false, error: "Admin access required" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id || id === user.id) {
    return NextResponse.json(
      { ok: false, error: "Cannot delete your own admin account" },
      { status: 400 }
    );
  }

  const existing = await prisma.user.findUnique({ where: { id }, select: { id: true } });
  if (!existing) {
    return NextResponse.json({ ok: false, error: "User not found" }, { status: 404 });
  }

  await prisma.user.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
