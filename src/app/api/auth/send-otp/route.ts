import { NextResponse } from "next/server";
import crypto from "crypto";
import { hashPassword } from "@/lib/password";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { isValidBdPhone, normalizeBdPhoneLocal } from "@/lib/phone";
import { sendOtpSms } from "@/lib/sms";

const sendOtpSchema = z.object({
  phone: z.string().min(10, "Enter a valid Bangladesh mobile number"),
  purpose: z.enum(["REGISTER", "RESET"]),
  role: z.enum(["TEACHER", "CR", "STUDENT"]).optional(),
  batchId: z.string().optional().nullable(),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = sendOtpSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: parsed.error.issues[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }

    const phone = normalizeBdPhoneLocal(parsed.data.phone);
    if (!isValidBdPhone(phone)) {
      return NextResponse.json(
        {
          ok: false,
          error: "Enter a valid 11-digit Bangladesh mobile number (e.g. 017XXXXXXXX)",
        },
        { status: 400 }
      );
    }

    const { purpose, role, batchId } = parsed.data;
    const existingUser = await prisma.user.findUnique({ where: { phone } });

    if (purpose === "REGISTER") {
      if (existingUser) {
        return NextResponse.json(
          {
            ok: false,
            error: "This mobile number is already registered. Please sign in instead.",
          },
          { status: 409 }
        );
      }
      if (!role) {
        return NextResponse.json(
          { ok: false, error: "Please select your role (Teacher or CR)" },
          { status: 400 }
        );
      }
      if (role === "CR" || role === "STUDENT") {
        if (!batchId) {
          return NextResponse.json(
            { ok: false, error: "Students and CRs must select their Batch / Session" },
            { status: 400 }
          );
        }
        const batchExists = await prisma.batch.findUnique({ where: { id: batchId } });
        if (!batchExists) {
          return NextResponse.json(
            { ok: false, error: "Selected batch was not found" },
            { status: 400 }
          );
        }
      }
    } else if (purpose === "RESET") {
      if (!existingUser) {
        return NextResponse.json(
          { ok: false, error: "No registered account found with this mobile number" },
          { status: 404 }
        );
      }
      if (!existingUser.isVerified) {
        return NextResponse.json(
          {
            ok: false,
            error: "Your account is currently suspended. Please contact the Department Chairman.",
          },
          { status: 403 }
        );
      }
    }

    const now = Date.now();
    const fifteenMinAgo = new Date(now - 15 * 60 * 1000);

    // Rate Limit 1: 60-second resend cooldown
    const latestOtp = await prisma.otpVerification.findFirst({
      where: { phone, purpose },
      orderBy: { createdAt: "desc" },
    });

    if (latestOtp) {
      const elapsedSec = Math.floor((now - latestOtp.createdAt.getTime()) / 1000);
      if (elapsedSec < 60) {
        return NextResponse.json(
          {
            ok: false,
            retryAfterSeconds: 60 - elapsedSec,
            error: `Please wait ${60 - elapsedSec}s before requesting another OTP`,
          },
          { status: 429 }
        );
      }
    }

    // Rate Limit 2: Max 3 OTPs per 15 minutes
    const recentCount = await prisma.otpVerification.count({
      where: {
        phone,
        purpose,
        createdAt: { gte: fifteenMinAgo },
      },
    });

    if (recentCount >= 3) {
      return NextResponse.json(
        {
          ok: false,
          error: "Maximum OTP limit (3 per 15 minutes) reached. Please try again shortly.",
        },
        { status: 429 }
      );
    }

    const otp = String(crypto.randomInt(100000, 1000000));
    const otpHash = await hashPassword(otp);
    const expiresAt = new Date(now + 5 * 60 * 1000); // 5-minute expiry

    // Invalidate any previously verified/pending OTP tokens for this phone & purpose
    // without deleting rows (preserving the 15-minute rate-limit audit window)
    await prisma.otpVerification.updateMany({
      where: {
        phone,
        purpose,
        OR: [{ verified: false }, { verificationToken: { not: null } }],
      },
      data: {
        expiresAt: new Date(0),
        verificationToken: null,
      },
    });

    await prisma.otpVerification.create({
      data: {
        phone,
        otpHash,
        purpose,
        role: purpose === "REGISTER" ? role : null,
        batchId: purpose === "REGISTER" && (role === "CR" || role === "STUDENT") ? batchId : null,
        expiresAt,
      },
    });

    const smsResult = await sendOtpSms(phone, otp, purpose);

    if (!smsResult.ok) {
      return NextResponse.json(
        {
          ok: false,
          error: smsResult.error || "Failed to dispatch SMS via Bulk SMS gateway",
        },
        { status: 502 }
      );
    }

    const isExplicitMock =
      (process.env.SMS_PROVIDER_MODE || "mock").toLowerCase() === "mock" &&
      smsResult.mode === "mock";

    return NextResponse.json({
      ok: true,
      phone,
      expiresInSeconds: 300,
      resendCooldownSeconds: 60,
      smsMode: smsResult.mode,
      // Returned ONLY when explicitly configured in mock mode (never in live mode)
      ...(isExplicitMock ? { devOtp: otp } : {}),
    });
  } catch (err) {
    console.error("[send-otp error]:", err);
    return NextResponse.json(
      { ok: false, error: "Server error while sending OTP" },
      { status: 500 }
    );
  }
}
