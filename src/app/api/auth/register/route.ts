import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { normalizeBdPhoneLocal } from "@/lib/phone";
import { setAuthCookie, signSessionToken } from "@/lib/auth";

const registerSchema = z.object({
  phone: z.string().min(10),
  verificationToken: z.string().uuid("Invalid OTP verification session"),
  name: z.string().min(2, "Full Name is required").max(100),
  designation: z.string().min(2, "Designation or Roll Number is required").max(120),
  password: z
    .string()
    .min(6, "Password must be at least 6 characters")
    .max(100),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: parsed.error.issues[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }

    const phone = normalizeBdPhoneLocal(parsed.data.phone);
    const { verificationToken, name, designation, password } = parsed.data;

    const otpRecord = await prisma.otpVerification.findFirst({
      where: {
        phone,
        purpose: "REGISTER",
        verified: true,
        verificationToken,
      },
    });

    if (!otpRecord) {
      return NextResponse.json(
        { ok: false, error: "OTP session invalid or expired. Please verify your phone again." },
        { status: 400 }
      );
    }

    // Ensure registration completes within 25 minutes of OTP request
    if (Date.now() - otpRecord.createdAt.getTime() > 25 * 60 * 1000) {
      return NextResponse.json(
        { ok: false, error: "Registration session timed out. Please verify OTP again." },
        { status: 400 }
      );
    }

    const existing = await prisma.user.findUnique({ where: { phone } });
    if (existing) {
      return NextResponse.json(
        { ok: false, error: "An account with this phone number already exists" },
        { status: 409 }
      );
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const role = otpRecord.role || "TEACHER";

    const user = await prisma.user.create({
      data: {
        phone,
        passwordHash,
        name: name.trim(),
        role,
        designation: designation.trim(),
        department: "Physical Education and Sports Science",
        batchId: role === "CR" ? otpRecord.batchId : null,
        isVerified: true,
      },
      include: { batch: true },
    });

    await prisma.otpVerification.deleteMany({
      where: { phone, purpose: "REGISTER" },
    });

    const token = await signSessionToken({
      userId: user.id,
      phone: user.phone,
      role: user.role,
      name: user.name,
      batchId: user.batchId,
    });
    setAuthCookie(token);

    return NextResponse.json({
      ok: true,
      user: {
        id: user.id,
        phone: user.phone,
        name: user.name,
        role: user.role,
        designation: user.designation,
        batchId: user.batchId,
        batchName: user.batch?.name || null,
      },
    });
  } catch (err) {
    console.error("[register error]:", err);
    return NextResponse.json(
      { ok: false, error: "Server error while completing registration" },
      { status: 500 }
    );
  }
}
