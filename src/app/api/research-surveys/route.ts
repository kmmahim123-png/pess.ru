import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import {
  createAndPushNotification,
  notifyBatchCRs,
  notifyBatchStudents,
} from "@/lib/push";

export interface SurveyQuestion {
  id: string;
  label: string;
  type: "short_text" | "number" | "multiple_choice" | "rating";
  options?: string[];
  required?: boolean;
}

function safeJsonParse<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function normalizeBatchCode(val?: string | null): string {
  return String(val || "").trim().toUpperCase();
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  const userBatchCode = normalizeBatchCode(user.batch?.yearSemester || user.batch?.name);

  const [allSurveys, mySubmissions] = await Promise.all([
    prisma.researchSurvey.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        creator: {
          select: {
            id: true,
            name: true,
            role: true,
            designation: true,
            batch: { select: { name: true, yearSemester: true } },
          },
        },
        _count: { select: { responses: true } },
      },
    }),
    prisma.researchResponse.findMany({
      where: { respondentId: user.id },
      select: { surveyId: true, createdAt: true },
    }),
  ]);

  const submittedMap = new Map(mySubmissions.map((r) => [r.surveyId, r.createdAt]));

  // Determine which surveys this user is allowed to see & view collected responses for
  const visibleSurveys = allSurveys.filter((s) => {
    if (user.role === "ADMIN") return true;
    if (s.creatorId === user.id) return true;

    const targetBatches = safeJsonParse<string[]>(s.targetBatchesJson, []).map(
      normalizeBatchCode
    );
    const approvedBatches = safeJsonParse<string[]>(
      s.approvedBatchesJson,
      []
    ).map(normalizeBatchCode);

    const isTargetedForMyBatch = Boolean(
      userBatchCode && targetBatches.includes(userBatchCode)
    );
    const isApprovedForMyBatch = Boolean(
      userBatchCode &&
        (approvedBatches.includes(userBatchCode) ||
          (s.approvalStatus === "APPROVED_LIVE" && isTargetedForMyBatch))
    );

    if (user.role === "CR") {
      // CR sees all pending requests targeting their batch AND live surveys for their batch
      return isTargetedForMyBatch || isApprovedForMyBatch;
    }

    if (user.role === "STUDENT") {
      // Students ONLY see APPROVED_LIVE surveys for their own batch!
      return s.isActive && s.approvalStatus === "APPROVED_LIVE" && isApprovedForMyBatch;
    }

    // Teachers see active approved surveys
    return s.isActive && s.approvalStatus === "APPROVED_LIVE";
  });

  // Creator, Target-Batch CR, and Admin can view & download collected responses
  const accessibleResultIds = visibleSurveys
    .filter((s) => {
      if (user.role === "ADMIN" || s.creatorId === user.id) return true;
      if (user.role === "CR" && userBatchCode) {
        const targetBatches = safeJsonParse<string[]>(s.targetBatchesJson, []).map(
          normalizeBatchCode
        );
        return targetBatches.includes(userBatchCode);
      }
      return false;
    })
    .map((s) => s.id);

  const collectedResponses = accessibleResultIds.length
    ? await prisma.researchResponse.findMany({
        where: { surveyId: { in: accessibleResultIds } },
        orderBy: { createdAt: "desc" },
      })
    : [];

  const formatted = visibleSurveys.map((s) => {
    const targetBatches = safeJsonParse<string[]>(s.targetBatchesJson, []);
    const approvedBatches = safeJsonParse<string[]>(s.approvedBatchesJson, []);
    const normalizedTargets = targetBatches.map(normalizeBatchCode);
    const normalizedApproved = approvedBatches.map(normalizeBatchCode);
    const isCreator = s.creatorId === user.id;
    const isTargetCr = Boolean(
      user.role === "CR" && userBatchCode && normalizedTargets.includes(userBatchCode)
    );
    const canViewData = user.role === "ADMIN" || isCreator || isTargetCr;
    const canApprove =
      (isTargetCr && !normalizedApproved.includes(userBatchCode) && s.approvalStatus !== "REJECTED") ||
      (user.role === "ADMIN" && s.approvalStatus === "PENDING_CR");

    return {
      id: s.id,
      creatorId: s.creatorId,
      creatorName: s.creator.name,
      creatorRole: s.creator.role,
      creatorBatch: s.creator.batch?.yearSemester || s.creator.designation || s.creator.role,
      title: s.title,
      description: s.description,
      courseCode: s.courseCode,
      targetBatches,
      approvedBatches,
      approvalStatus: s.approvalStatus,
      approvedByName: s.approvedByName,
      rejectedReason: s.rejectedReason,
      consentText: s.consentText,
      questions: safeJsonParse<SurveyQuestion[]>(s.questionsJson, []),
      isActive: s.isActive,
      responseCount: s._count.responses,
      hasSubmitted: submittedMap.has(s.id),
      submittedAt: submittedMap.get(s.id) || null,
      isCreator,
      canViewData,
      canApprove,
      createdAt: s.createdAt,
      responses: canViewData
        ? collectedResponses
            .filter((r) => r.surveyId === s.id)
            .map((r) => ({
              id: r.id,
              respondentRoll: r.respondentRoll || "Anonymous",
              respondentBatch: r.respondentBatch || "N/A",
              answers: safeJsonParse<Record<string, string | number>>(
                r.answersJson,
                {}
              ),
              consentedAt: r.consentedAt,
            }))
        : undefined,
    };
  });

  return NextResponse.json({
    ok: true,
    userRole: user.role,
    userBatchCode: userBatchCode || null,
    surveys: formatted,
  });
}

const createSurveySchema = z.object({
  action: z.literal("create"),
  title: z.string().trim().min(5, "Survey title is too short").max(180),
  description: z.string().trim().min(10, "Please describe your research purpose").max(1000),
  courseCode: z.string().trim().max(40).optional().nullable(),
  targetBatches: z.array(z.string().trim().min(1)).min(1, "Select at least one target batch"),
  consentText: z
    .string()
    .trim()
    .min(10)
    .max(600)
    .default(
      "I voluntarily consent to participate in this University of Rajshahi PESS academic research study. My responses will be used strictly for thesis analysis."
    ),
  questions: z
    .array(
      z.object({
        id: z.string().min(1),
        label: z.string().trim().min(2).max(240),
        type: z.enum(["short_text", "number", "multiple_choice", "rating"]),
        options: z.array(z.string().trim().min(1)).optional(),
        required: z.boolean().optional().default(true),
      })
    )
    .min(1, "Add at least one data collection question")
    .max(25),
});

const submitResponseSchema = z.object({
  action: z.literal("submit"),
  surveyId: z.string().min(1),
  consented: z.literal(true, {
    errorMap: () => ({ message: "You must accept the research consent notice" }),
  }),
  answers: z.record(z.union([z.string(), z.number()])),
});

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON payload" }, { status: 400 });
  }

  const action = (body as { action?: string })?.action;

  if (action === "create") {
    const parsed = createSurveySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: parsed.error.issues[0]?.message || "Invalid survey data" },
        { status: 400 }
      );
    }

    const targets = Array.from(
      new Set(parsed.data.targetBatches.map(normalizeBatchCode))
    );
    const isAdminDirect = user.role === "ADMIN";

    const created = await prisma.researchSurvey.create({
      data: {
        creatorId: user.id,
        title: parsed.data.title,
        description: parsed.data.description,
        courseCode: parsed.data.courseCode || null,
        targetBatchesJson: JSON.stringify(targets),
        approvedBatchesJson: isAdminDirect ? JSON.stringify(targets) : JSON.stringify([]),
        approvalStatus: isAdminDirect ? "APPROVED_LIVE" : "PENDING_CR",
        approvedByName: isAdminDirect ? user.name : null,
        approvedAt: isAdminDirect ? new Date() : null,
        consentText: parsed.data.consentText,
        questionsJson: JSON.stringify(parsed.data.questions),
        isActive: true,
      },
    });

    // Notify the CR(s) of every targeted batch to review & approve!
    const allBatches = await prisma.batch.findMany();
    const matchedBatches = allBatches.filter((b) =>
      targets.includes(normalizeBatchCode(b.yearSemester)) ||
      targets.includes(normalizeBatchCode(b.name))
    );

    if (!isAdminDirect) {
      await Promise.all(
        matchedBatches.map((b) =>
          notifyBatchCRs({
            batchId: b.id,
            title: `📝 Thesis Survey Approval Request`,
            body: `${user.name} requested to send "${created.title}" to ${b.yearSemester} students. Review & Approve in Thesis Research tab.`,
            type: "SURVEY_REQUEST",
            url: "/dashboard/research-surveys",
            isUrgent: false,
          })
        )
      );
    } else {
      await Promise.all(
        matchedBatches.map((b) =>
          notifyBatchStudents({
            batchId: b.id,
            title: `📝 New Thesis Survey — ${created.title}`,
            body: `Please submit your response in the Thesis Research tab.`,
            type: "SURVEY_LIVE",
            url: "/dashboard/research-surveys",
            isUrgent: false,
          })
        )
      );
    }

    return NextResponse.json({ ok: true, survey: created });
  }

  if (action === "submit") {
    const parsed = submitResponseSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: parsed.error.issues[0]?.message || "Invalid survey submission" },
        { status: 400 }
      );
    }

    const survey = await prisma.researchSurvey.findUnique({
      where: { id: parsed.data.surveyId },
    });
    if (!survey || !survey.isActive || survey.approvalStatus !== "APPROVED_LIVE") {
      return NextResponse.json(
        { ok: false, error: "This research survey is not live yet or has been closed" },
        { status: 404 }
      );
    }

    const existing = await prisma.researchResponse.findUnique({
      where: {
        surveyId_respondentId: {
          surveyId: survey.id,
          respondentId: user.id,
        },
      },
    });
    if (existing) {
      return NextResponse.json(
        { ok: false, error: "You have already submitted your response to this study" },
        { status: 409 }
      );
    }

    const response = await prisma.researchResponse.create({
      data: {
        surveyId: survey.id,
        respondentId: user.id,
        respondentRoll: user.rollNumber || user.designation || user.name,
        respondentBatch: user.batch?.yearSemester || user.batch?.name || user.role,
        answersJson: JSON.stringify(parsed.data.answers),
      },
    });

    return NextResponse.json({ ok: true, response });
  }

  return NextResponse.json({ ok: false, error: "Unsupported action" }, { status: 400 });
}

const approveSchema = z.object({
  id: z.string().min(1),
  action: z.enum(["APPROVE", "REJECT"]),
  rejectedReason: z.string().max(250).optional().nullable(),
});

// CR approves or declines a Thesis Survey request for their batch
export async function PATCH(req: Request) {
  const user = await getCurrentUser();
  if (!user || (user.role !== "CR" && user.role !== "ADMIN")) {
    return NextResponse.json(
      { ok: false, error: "Only the target batch CR or Admin can approve thesis surveys" },
      { status: 403 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = approveSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: parsed.error.issues[0]?.message || "Invalid payload" },
      { status: 400 }
    );
  }

  const existing = await prisma.researchSurvey.findUnique({
    where: { id: parsed.data.id },
  });
  if (!existing) {
    return NextResponse.json({ ok: false, error: "Survey not found" }, { status: 404 });
  }

  const targetBatches = safeJsonParse<string[]>(existing.targetBatchesJson, []).map(
    normalizeBatchCode
  );
  const approvedBatches = new Set(
    safeJsonParse<string[]>(existing.approvedBatchesJson, []).map(normalizeBatchCode)
  );
  const userBatchCode = normalizeBatchCode(user.batch?.yearSemester || user.batch?.name);

  if (user.role === "CR" && (!userBatchCode || !targetBatches.includes(userBatchCode))) {
    return NextResponse.json(
      { ok: false, error: "You can only approve surveys targeting your own batch" },
      { status: 403 }
    );
  }

  if (parsed.data.action === "REJECT") {
    const updated = await prisma.researchSurvey.update({
      where: { id: existing.id },
      data: {
        approvalStatus: "REJECTED",
        rejectedReason:
          parsed.data.rejectedReason?.trim() || "Declined by Batch CR during review",
      },
    });

    await createAndPushNotification({
      userId: existing.creatorId,
      title: `❌ Thesis Survey Declined — ${existing.title}`,
      body: `${user.name} (${userBatchCode || "Admin"}) declined your survey request.${
        parsed.data.rejectedReason ? ` Reason: ${parsed.data.rejectedReason}` : ""
      }`,
      type: "SURVEY_REJECTED",
      url: "/dashboard/research-surveys",
      isUrgent: false,
    });

    return NextResponse.json({ ok: true, survey: updated });
  }

  // APPROVE -> make live to this batch's students & notify everyone!
  if (user.role === "ADMIN") {
    targetBatches.forEach((b) => approvedBatches.add(b));
  } else if (userBatchCode) {
    approvedBatches.add(userBatchCode);
  }

  const updated = await prisma.researchSurvey.update({
    where: { id: existing.id },
    data: {
      approvalStatus: "APPROVED_LIVE",
      approvedBatchesJson: JSON.stringify(Array.from(approvedBatches)),
      approvedByName: user.name,
      approvedAt: new Date(),
    },
  });

  // Notify ALL students in the approved batch(es)
  const allBatches = await prisma.batch.findMany();
  const batchesToNotify =
    user.role === "ADMIN"
      ? allBatches.filter((b) => targetBatches.includes(normalizeBatchCode(b.yearSemester)))
      : user.batchId
      ? allBatches.filter((b) => b.id === user.batchId)
      : [];

  let notifiedStudentsCount = 0;
  for (const b of batchesToNotify) {
    const res = await notifyBatchStudents({
      batchId: b.id,
      title: `📝 Thesis Survey — ${existing.title}`,
      body: `Approved by CR (${user.name}). Tap to fill out this quick academic survey!`,
      type: "SURVEY_LIVE",
      url: "/dashboard/research-surveys",
      isUrgent: false,
    });
    notifiedStudentsCount += res.studentsCount;
  }

  // Notify survey creator
  await createAndPushNotification({
    userId: existing.creatorId,
    title: `✅ Thesis Survey Approved & Sent Live!`,
    body: `${user.name} (${userBatchCode || "Admin"}) approved "${existing.title}" and sent it to ${notifiedStudentsCount} student(s).`,
    type: "SURVEY_APPROVED",
    url: "/dashboard/research-surveys",
    isUrgent: false,
  });

  return NextResponse.json({
    ok: true,
    survey: updated,
    notifiedStudentsCount,
  });
}

export async function DELETE(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ ok: false, error: "Survey id required" }, { status: 400 });
  }

  const existing = await prisma.researchSurvey.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });
  }
  if (existing.creatorId !== user.id && user.role !== "ADMIN") {
    return NextResponse.json(
      { ok: false, error: "Only the researcher who created this study or Admin can delete it" },
      { status: 403 }
    );
  }

  await prisma.researchSurvey.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
