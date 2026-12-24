import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { isValidBdPhone, normalizeBdPhoneLocal } from "@/lib/phone";
import { sendBulkSms, sendUrgentSms } from "@/lib/sms";
import { createAndPushNotification } from "@/lib/push";

const notifyClassSchema = z.object({
  courseId: z.string().min(1, "courseId is required"),
  batchId: z.string().optional(),
  message: z
    .string()
    .trim()
    .min(3, "Message must be at least 3 characters")
    .max(480, "Message must be at most 480 characters"),
  sendSms: z.boolean().default(true),
  sendPush: z.boolean().default(true),
  customPhones: z.array(z.string()).max(20).optional().default([]),
});

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }
  if (user.role !== "ADMIN" && user.role !== "TEACHER") {
    return NextResponse.json(
      { ok: false, error: "Only Faculty Members and Admin can send class alerts" },
      { status: 403 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = notifyClassSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: parsed.error.issues[0]?.message || "Invalid notification payload" },
      { status: 400 }
    );
  }

  const { courseId, batchId, message, sendSms, sendPush, customPhones } = parsed.data;

  if (!sendSms && !sendPush) {
    return NextResponse.json(
      { ok: false, error: "Enable at least one delivery channel (SMS or Push Notification)" },
      { status: 400 }
    );
  }

  const course = await prisma.course.findUnique({
    where: { id: courseId },
    include: { batch: true },
  });

  if (!course) {
    return NextResponse.json({ ok: false, error: "Course not found" }, { status: 404 });
  }

  // Teachers must either own the course or teach a routine slot on it
  if (user.role === "TEACHER" && course.teacherId !== user.id) {
    const teachesSlot = await prisma.routineSlot.findFirst({
      where: { courseId: course.id, teacherId: user.id },
      select: { id: true },
    });
    if (!teachesSlot) {
      return NextResponse.json(
        { ok: false, error: "You can only notify batches for courses you teach" },
        { status: 403 }
      );
    }
  }

  if (batchId && batchId !== course.batchId) {
    return NextResponse.json(
      { ok: false, error: "batchId does not match the selected course's batch" },
      { status: 400 }
    );
  }

  const targetBatchId = course.batchId;

  const crs = await prisma.user.findMany({
    where: {
      role: "CR",
      isVerified: true,
      batchId: targetBatchId,
    },
    orderBy: { name: "asc" },
    select: { id: true, name: true, phone: true },
  });

  // Deduplicate SMS recipients: Batch CRs + valid normalized customPhones
  const recipients: Array<{ name: string; phone: string; type: "CR" | "CUSTOM" }> = [];
  const seenPhones = new Set<string>();

  for (const cr of crs) {
    const local = normalizeBdPhoneLocal(cr.phone);
    if (isValidBdPhone(local) && !seenPhones.has(local)) {
      seenPhones.add(local);
      recipients.push({ name: cr.name, phone: local, type: "CR" });
    }
  }

  const invalidCustomPhones: string[] = [];
  for (const rawPhone of customPhones) {
    const trimmed = String(rawPhone || "").trim();
    if (!trimmed) continue;
    const local = normalizeBdPhoneLocal(trimmed);
    if (!isValidBdPhone(local)) {
      invalidCustomPhones.push(trimmed);
      continue;
    }
    if (!seenPhones.has(local)) {
      seenPhones.add(local);
      recipients.push({ name: "Extra Recipient", phone: local, type: "CUSTOM" });
    }
  }

  if (invalidCustomPhones.length > 0 && recipients.length === 0) {
    return NextResponse.json(
      {
        ok: false,
        error: `Invalid Bangladesh mobile number(s): ${invalidCustomPhones.join(", ")}`,
      },
      { status: 400 }
    );
  }

  if (sendSms && recipients.length === 0 && !sendPush) {
    return NextResponse.json(
      {
        ok: false,
        error: "No verified Batch CR or valid Bangladesh mobile number found for this batch",
      },
      { status: 400 }
    );
  }

  const smsText = `[DeptSync RU — ${course.code}] ${message} — ${user.name}`;
  let smsSentCount = 0;
  let smsMode: "mock" | "live" | "skipped" = "skipped";
  let smsError: string | null = null;

  if (sendSms && recipients.length > 0) {
    if (recipients.length === 1) {
      const res = await sendUrgentSms(recipients[0].phone, smsText);
      smsMode = res.mode;
      if (res.ok) {
        smsSentCount = 1;
      } else {
        smsError = res.error || "SMS gateway dispatch failed";
      }
    } else {
      const res = await sendBulkSms(
        recipients.map((r) => ({ phone: r.phone, message: smsText }))
      );
      smsMode = res.mode;
      smsSentCount = res.sent || 0;
      if (!res.ok) {
        smsError = res.error || "Bulk SMS dispatch failed";
      }
    }
  }

  let pushSentCount = 0;
  let notifiedCrsCount = 0;
  let messagesLoggedCount = 0;

  if (sendPush && crs.length > 0) {
    const pushTitle = `📢 Class Alert — ${course.code}`;
    const pushBody = `${user.name}: ${message}`;

    const results = await Promise.all(
      crs.map(async (cr) => {
        const [pushRes] = await Promise.all([
          createAndPushNotification({
            userId: cr.id,
            title: pushTitle,
            body: pushBody,
            type: "CLASS_ALERT",
            url: `/dashboard/messages?courseId=${course.id}`,
            isUrgent: true,
          }),
          prisma.message.create({
            data: {
              courseId: course.id,
              senderId: user.id,
              receiverId: cr.id,
              content: message,
            },
          }),
        ]);
        return pushRes;
      })
    );

    notifiedCrsCount = crs.length;
    messagesLoggedCount = crs.length;
    pushSentCount = results.reduce((acc, r) => acc + (r.pushSent || 0), 0);
  }

  // If SMS was the only requested channel and failed completely, return 502
  if (sendSms && !sendPush && smsSentCount === 0 && smsError) {
    return NextResponse.json(
      {
        ok: false,
        error: smsError,
        smsSentCount: 0,
        smsMode,
        recipients,
      },
      { status: 502 }
    );
  }

  return NextResponse.json({
    ok: true,
    course: {
      id: course.id,
      code: course.code,
      title: course.title,
      batchId: course.batchId,
      batchName: course.batch.name,
    },
    smsSentCount,
    smsMode,
    smsError,
    pushSentCount,
    notifiedCrsCount,
    messagesLoggedCount,
    recipients,
    ...(invalidCustomPhones.length > 0 ? { invalidCustomPhones } : {}),
  });
}
