import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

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

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  const [allSurveys, mySubmissions] = await Promise.all([
    prisma.researchSurvey.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        creator: {
          select: { id: true, name: true, role: true, designation: true },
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

  // Only the survey creator can access individual responses (strict research data privacy)
  const myCreatedIds = allSurveys
    .filter((s) => s.creatorId === user.id)
    .map((s) => s.id);

  const creatorResponses = myCreatedIds.length
    ? await prisma.researchResponse.findMany({
        where: { surveyId: { in: myCreatedIds } },
        orderBy: { createdAt: "desc" },
      })
    : [];

  const formatted = allSurveys
    .filter((s) => s.isActive || s.creatorId === user.id)
    .map((s) => {
      const targetBatches = safeJsonParse<string[]>(s.targetBatchesJson, []);
      const questions = safeJsonParse<SurveyQuestion[]>(s.questionsJson, []);
      const isCreator = s.creatorId === user.id;

      return {
        id: s.id,
        creatorId: s.creatorId,
        creatorName: s.creator.name,
        creatorRole: s.creator.role,
        creatorDesignation: s.creator.designation,
        title: s.title,
        description: s.description,
        courseCode: s.courseCode,
        targetBatches,
        consentText: s.consentText,
        questions,
        isActive: s.isActive,
        responseCount: s._count.responses,
        hasSubmitted: submittedMap.has(s.id),
        submittedAt: submittedMap.get(s.id) || null,
        isCreator,
        createdAt: s.createdAt,
        responses: isCreator
          ? creatorResponses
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

  return NextResponse.json({ ok: true, surveys: formatted });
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
        label: z.string().trim().min(3).max(240),
        type: z.enum(["short_text", "number", "multiple_choice", "rating"]),
        options: z.array(z.string().trim().min(1)).optional(),
        required: z.boolean().optional().default(true),
      })
    )
    .min(1, "Add at least one data collection question")
    .max(20),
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

    const created = await prisma.researchSurvey.create({
      data: {
        creatorId: user.id,
        title: parsed.data.title,
        description: parsed.data.description,
        courseCode: parsed.data.courseCode || null,
        targetBatchesJson: JSON.stringify(parsed.data.targetBatches),
        consentText: parsed.data.consentText,
        questionsJson: JSON.stringify(parsed.data.questions),
        isActive: true,
      },
    });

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
    if (!survey || !survey.isActive) {
      return NextResponse.json(
        { ok: false, error: "This research survey is closed or not found" },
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
  if (existing.creatorId !== user.id) {
    return NextResponse.json(
      { ok: false, error: "Only the researcher who created this study can delete it" },
      { status: 403 }
    );
  }

  await prisma.researchSurvey.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
