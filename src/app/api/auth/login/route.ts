import { NextResponse } from "next/server";
import { verifyPassword } from "@/lib/password";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { isValidBdPhone, normalizeBdPhoneLocal } from "@/lib/phone";
import { clearAuthCookie, setAuthCookie, signSessionToken } from "@/lib/auth";
import {
  checkRateLimit,
  getClientIp,
  rateLimitExceededResponse,
} from "@/lib/rate-limit";

const loginSchema = z.object({
  phone: z.string().min(10, "Enter your Bangladesh mobile number"),
  password: z.string().min(1, "Enter your password"),
});

export async function POST(req: Request) {
  try {
    const ip = getClientIp(req);
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: parsed.error.issues[0]?.message || "Invalid credentials" },
        { status: 400 }
      );
    }

    const phone = normalizeBdPhoneLocal(parsed.data.phone);
    if (!isValidBdPhone(phone)) {
      return NextResponse.json(
        { ok: false, error: "Please enter a valid BD mobile number (01XXXXXXXXX)" },
        { status: 400 }
      );
    }

    // Brute-force protection: max 12 login attempts per 15 minutes per IP + phone
    const rl = checkRateLimit({
      key: `login:${ip}:${phone}`,
      limit: 12,
      windowMs: 15 * 60 * 1000,
    });
    if (!rl.allowed) {
      return rateLimitExceededResponse(
        rl.retryAfterSec,
        "Too many login attempts. Please wait a few minutes before trying again."
      );
    }

    const user = await prisma.user.findUnique({
      where: { phone },
      include: { batch: true },
    });

    if (!user) {
      return NextResponse.json(
        { ok: false, error: "Invalid mobile number or password" },
        { status: 401 }
      );
    }

    const validPassword = await verifyPassword(
      parsed.data.password,
      user.passwordHash
    );
    if (!validPassword) {
      return NextResponse.json(
        { ok: false, error: "Invalid mobile number or password" },
        { status: 401 }
      );
    }

    if (!user.isVerified) {
      await clearAuthCookie();
      return NextResponse.json(
        {
          ok: false,
          error:
            "Your account is currently awaiting Department Admin verification.",
        },
        { status: 403 }
      );
    }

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
        designation: user.designation,
        department: user.department,
        batchId: user.batchId,
        batchName: user.batch?.name || null,
      },
    });
  } catch (err) {
    console.error("[login error]:", err);
    return NextResponse.json(
      { ok: false, error: "Server error during login" },
      { status: 500 }
    );
  }
}
