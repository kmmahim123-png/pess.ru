import { NextResponse } from "next/server";
import { hashPassword } from "@/lib/password";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { normalizeBdPhoneLocal } from "@/lib/phone";
import { setAuthCookie, signSessionToken } from "@/lib/auth";

const resetSchema = z.object({
  phone: z.string().min(10),
  verificationToken: z.string().uuid("Invalid OTP verification token"),
  newPassword: z
    .string()
    .min(6, "New password must be at least 6 characters")
    .max(100),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = resetSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: parsed.error.issues[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }

    const phone = normalizeBdPhoneLocal(parsed.data.phone);
    const { verificationToken, newPassword } = parsed.data;

    const otpRecord = await prisma.otpVerification.findFirst({
      where: {
        phone,
        purpose: "RESET",
        verified: true,
        verificationToken,
      },
    });

    if (!otpRecord || Date.now() - otpRecord.createdAt.getTime() > 25 * 60 * 1000) {
      return NextResponse.json(
        { ok: false, error: "Password reset session expired. Please verify OTP again." },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { phone },
      include: { batch: true },
    });
    if (!user) {
      return NextResponse.json(
        { ok: false, error: "User account not found" },
        { status: 404 }
      );
    }

    if (!user.isVerified) {
      return NextResponse.json(
        {
          ok: false,
          error: "Your account is currently suspended. Please contact the Department Chairman.",
        },
        { status: 403 }
      );
    }

    const passwordHash = await hashPassword(newPassword);
    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash },
    });

    await prisma.otpVerification.deleteMany({
      where: { phone, purpose: "RESET" },
    });

    const token = await signSessionToken({
      userId: user.id,
      phone: user.phone,
      role: user.role,
      name: user.name,
      batchId: user.batchId,
    });
    await setAuthCookie(token);

    return NextResponse.json({
      ok: true,
      user: {
        id: user.id,
        phone: user.phone,
        name: user.name,
        role: user.role,
      },
    });
  } catch (err) {
    console.error("[reset-password error]:", err);
    return NextResponse.json(
      { ok: false, error: "Server error while resetting password" },
      { status: 500 }
    );
  }
}
