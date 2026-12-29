import { NextResponse } from "next/server";
import crypto from "crypto";
import { verifyPassword } from "@/lib/password";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { bengaliToEnglishDigits, normalizeBdPhoneLocal } from "@/lib/phone";

const verifyOtpSchema = z.object({
  phone: z.string().min(10),
  otp: z
    .string()
    .transform((v) => bengaliToEnglishDigits(v).trim())
    .pipe(z.string().regex(/^\d{6}$/, "OTP must be 6 digits")),
  purpose: z.enum(["REGISTER", "RESET"]),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = verifyOtpSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: parsed.error.issues[0]?.message || "Invalid OTP input" },
        { status: 400 }
      );
    }

    const phone = normalizeBdPhoneLocal(parsed.data.phone);
    const { otp, purpose } = parsed.data;

    const record = await prisma.otpVerification.findFirst({
      where: {
        phone,
        purpose,
        verified: false,
      },
      orderBy: { createdAt: "desc" },
    });

    if (!record) {
      return NextResponse.json(
        { ok: false, error: "No pending OTP found. Please request a new OTP." },
        { status: 400 }
      );
    }

    if (record.expiresAt.getTime() < Date.now()) {
      return NextResponse.json(
        { ok: false, error: "OTP has expired (5-minute limit). Please resend OTP." },
        { status: 400 }
      );
    }

    if (record.attempts >= 5) {
      return NextResponse.json(
        { ok: false, error: "Too many incorrect attempts. Please request a new OTP." },
        { status: 429 }
      );
    }

    const valid = await verifyPassword(otp, record.otpHash);
    if (!valid) {
      await prisma.otpVerification.update({
        where: { id: record.id },
        data: { attempts: { increment: 1 } },
      });
      return NextResponse.json(
        {
          ok: false,
          error: `Incorrect OTP code (${4 - record.attempts} attempts remaining)`,
        },
        { status: 400 }
      );
    }

    const verificationToken = crypto.randomUUID();
    await prisma.otpVerification.update({
      where: { id: record.id },
      data: {
        verified: true,
        verificationToken,
      },
    });

    return NextResponse.json({
      ok: true,
      verificationToken,
      role: record.role,
      batchId: record.batchId,
    });
  } catch (err) {
    console.error("[verify-otp error]:", err);
    return NextResponse.json(
      { ok: false, error: "Server error while verifying OTP" },
      { status: 500 }
    );
  }
}
