import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { checkSmsBalance, sendBulkSms, sendSingleSms } from "@/lib/sms";
import { checkRateLimit, rateLimitExceededResponse } from "@/lib/rate-limit";

const singleSmsSchema = z.object({
  phone: z.string().min(10, "Valid Bangladesh phone number is required").max(20),
  message: z.string().trim().min(1, "Message is required").max(480),
});

const bulkSmsSchema = z.object({
  batch: z
    .array(
      z.object({
        phone: z.string().min(10).max(20),
        message: z.string().trim().min(1).max(480),
      })
    )
    .min(1, "At least one recipient is required")
    .max(100, "Maximum 100 recipients per bulk dispatch"),
});

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }
  if (user.role !== "ADMIN" && user.role !== "TEACHER") {
    return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
  }

  const status = await checkSmsBalance();
  return NextResponse.json(status);
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }
  if (user.role !== "ADMIN" && user.role !== "TEACHER") {
    return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
  }

  const rl = checkRateLimit({
    key: `sms:${user.id}`,
    limit: 25,
    windowMs: 60 * 60 * 1000,
  });
  if (!rl.allowed) {
    return rateLimitExceededResponse(
      rl.retryAfterSec,
      "SMS hourly dispatch limit reached. Please wait before sending more SMS alerts."
    );
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON payload" }, { status: 400 });
  }

  try {
    if (Array.isArray(body?.batch)) {
      if (user.role !== "ADMIN") {
        return NextResponse.json(
          { ok: false, error: "Only Department Chairman / Admin can send bulk SMS batches" },
          { status: 403 }
        );
      }
      const parsed = bulkSmsSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { ok: false, error: parsed.error.issues[0]?.message || "Invalid bulk SMS input" },
          { status: 400 }
        );
      }
      const result = await sendBulkSms(parsed.data.batch);
      return NextResponse.json(result, { status: result.ok ? 200 : 400 });
    }

    const parsed = singleSmsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: parsed.error.issues[0]?.message || "phone and message are required" },
        { status: 400 }
      );
    }

    const result = await sendSingleSms(parsed.data.phone, parsed.data.message);
    return NextResponse.json(result, { status: result.ok ? 200 : 400 });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "SMS Gateway dispatch error",
      },
      { status: 500 }
    );
  }
}
