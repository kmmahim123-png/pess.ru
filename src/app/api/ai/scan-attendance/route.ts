import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { runMultimodalAiJson } from "@/lib/ai";
import { getDhakaNow, isValidDateStr, shiftDateStr } from "@/lib/utils";
import { isTeacherAssignedToCourse } from "@/lib/course-access";
import { checkRateLimit, rateLimitExceededResponse } from "@/lib/rate-limit";

interface ScannedSessionPayload {
  summary: string;
  sessions: Array<{
    date: string; // YYYY-MM-DD
    topic?: string;
    presentRolls: string[];
    absentRolls: string[];
  }>;
}

/**
 * POST /api/ai/scan-attendance
 * Accepts a smartphone camera photo or uploaded image/PDF of a paper
 * Rajshahi University Attendance Register ("হাজিরা খাতা") — single-day OR
 * full monthly register — and extracts structured date-wise Present/Absent records
 * mapped directly to the course's enrolled students!
 */
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user || (user.role !== "TEACHER" && user.role !== "ADMIN")) {
    return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
  }

  const rl = checkRateLimit({
    key: `ai-scan:${user.id}`,
    limit: 20,
    windowMs: 60 * 60 * 1000,
  });
  if (!rl.allowed) {
    return rateLimitExceededResponse(
      rl.retryAfterSec,
      "AI Khata Scanner hourly quota reached. Please try again shortly."
    );
  }

  try {
    const formData = await req.formData();
    const courseId = String(formData.get("courseId") || "");
    const file = formData.get("file") as File | null;

    if (!courseId || !file || file.size === 0) {
      return NextResponse.json(
        { ok: false, error: "Please select a course and capture/upload a photo of the attendance register." },
        { status: 400 }
      );
    }
    if (file.size > 10 * 1024 * 1024) {
      return NextResponse.json(
        { ok: false, error: "Image/PDF exceeds 10 MB limit. Please capture a smaller photo." },
        { status: 413 }
      );
    }

    const course = await prisma.course.findUnique({
      where: { id: courseId },
      include: { batch: true },
    });
    if (!course) {
      return NextResponse.json({ ok: false, error: "Course not found" }, { status: 404 });
    }
    if (user.role === "TEACHER") {
      const assigned = await isTeacherAssignedToCourse(course.id, user.id);
      if (!assigned) {
        return NextResponse.json(
          { ok: false, error: "You can only scan attendance registers for your own assigned courses" },
          { status: 403 }
        );
      }
    }

    const students = await prisma.student.findMany({
      where: { batchId: course.batchId },
      orderBy: { rollNumber: "asc" },
    });

    const bytes = Buffer.from(await file.arrayBuffer());
    const base64Data = bytes.toString("base64");
    const mimeType = file.type || "image/jpeg";

    const rosterText = students
      .map((s) => `${s.rollNumber} (${s.rollNumber.slice(-3)}) - ${s.name}`)
      .join("\n");

    const prompt = `You are an expert OCR assistant reading a handwritten or printed university paper attendance register ("হাজিরা খাতা") from Rajshahi University, Bangladesh.
The paper register may contain 1 class date OR an entire month's columns of dates (e.g., 1/12, 3/12, 7/12...) with P / ✓ / 1 for Present and A / ✗ / 0 / blank for Absent.

Course: ${course.code} — ${course.title} (${course.batch.name})
Enrolled student roster (match short last-2 or last-3 digit roll numbers to these exact full rollNumbers):
${rosterText}

Extract EVERY visible class date column from the register photo and return strictly valid JSON:
{
  "summary": "Brief 1-2 sentence summary (e.g. 'Scanned 4 class dates from Dec 2026 register across 20 students, average 84% attendance')",
  "sessions": [
    {
      "date": "YYYY-MM-DD",
      "topic": "Paper Khata Scan",
      "presentRolls": ["2210876101", "2210876102"],
      "absentRolls": ["2210876103"]
    }
  ]
}
If a date has no year written, assume year ${new Date().getFullYear()}.`;

    const aiRes = await runMultimodalAiJson<ScannedSessionPayload>({
      prompt,
      base64Data,
      mimeType,
    });

    const mapSessionsToStudents = (rawSessions: ScannedSessionPayload["sessions"]) => {
      const dhakaToday = getDhakaNow().dateStr;
      // Only match 2-digit / 3-digit roll suffixes when unambiguous within the batch
      const short2Counts = new Map<string, number>();
      const short3Counts = new Map<string, number>();
      for (const st of students) {
        const s2 = st.rollNumber.slice(-2);
        const s3 = st.rollNumber.slice(-3);
        short2Counts.set(s2, (short2Counts.get(s2) || 0) + 1);
        short3Counts.set(s3, (short3Counts.get(s3) || 0) + 1);
      }

      return rawSessions.map((sess) => {
        const presentList = (sess.presentRolls || [])
          .map((r) => String(r).replace(/\D/g, ""))
          .filter(Boolean);
        const absentList = (sess.absentRolls || [])
          .map((r) => String(r).replace(/\D/g, ""))
          .filter(Boolean);
        const presentSet = new Set(presentList);
        const absentSet = new Set(absentList);

        // If presentRolls were extracted, unlisted/blank students default to Absent (false)
        const defaultUnlistedPresent = presentList.length === 0 && absentList.length > 0;

        const records = students.map((st) => {
          const full = st.rollNumber;
          const short2 = full.slice(-2);
          const short3 = full.slice(-3);
          const canUseShort2 = short2Counts.get(short2) === 1;
          const canUseShort3 = short3Counts.get(short3) === 1;

          const markedAbsent =
            absentSet.has(full) ||
            (canUseShort3 && absentSet.has(short3)) ||
            (canUseShort2 && absentSet.has(short2));
          const markedPresent =
            presentSet.has(full) ||
            (canUseShort3 && presentSet.has(short3)) ||
            (canUseShort2 && presentSet.has(short2));

          const isPresent = markedAbsent
            ? false
            : markedPresent
            ? true
            : defaultUnlistedPresent;
          return {
            studentId: st.id,
            rollNumber: st.rollNumber,
            name: st.name,
            isPresent,
          };
        });

        return {
          date: sess.date && isValidDateStr(sess.date) ? sess.date : dhakaToday,
          topic: sess.topic || `Khata Scan (${file.name})`,
          records,
        };
      });
    };

    if (aiRes.ok && Array.isArray(aiRes.data.sessions) && aiRes.data.sessions.length > 0) {
      return NextResponse.json({
        ok: true,
        mode: "live-ai",
        provider: aiRes.provider,
        model: aiRes.model,
        summary: aiRes.data.summary,
        sessions: mapSessionsToStudents(aiRes.data.sessions),
      });
    }

    if (!aiRes.ok && aiRes.reason === "NO_API_KEY") {
      // Realistic interactive preview when no GEMINI_API_KEY / OPENROUTER_API_KEY is added yet
      const d2 = getDhakaNow().dateStr;
      const d1 = shiftDateStr(d2, -2);

      const previewSessions = [
        {
          date: d1,
          topic: `Khata OCR Preview — Day 1 (${file.name})`,
          presentRolls: students.filter((_, i) => i % 6 !== 4).map((s) => s.rollNumber),
          absentRolls: students.filter((_, i) => i % 6 === 4).map((s) => s.rollNumber),
        },
        {
          date: d2,
          topic: `Khata OCR Preview — Day 2 (${file.name})`,
          presentRolls: students.filter((_, i) => i % 7 !== 5).map((s) => s.rollNumber),
          absentRolls: students.filter((_, i) => i % 7 === 5).map((s) => s.rollNumber),
        },
      ];

      return NextResponse.json({
        ok: true,
        mode: "demo-fallback",
        provider: "demo",
        model: "local-preview",
        notice:
          "Demo Khata Preview active (add GEMINI_API_KEY or OPENROUTER_API_KEY in .env for live handwritten register OCR). You can verify & adjust ticks below and import directly into your Attendance Chart.",
        summary: `Scanned 2 class dates from "${file.name}" across ${students.length} enrolled students. Review ticks below and click Save to Attendance Chart.`,
        sessions: mapSessionsToStudents(previewSessions),
      });
    }

    return NextResponse.json(
      {
        ok: false,
        error: !aiRes.ok ? aiRes.error : "AI could not detect attendance rows in this image",
      },
      { status: 422 }
    );
  } catch (err) {
    console.error("[scan-attendance error]:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to scan attendance register image" },
      { status: 500 }
    );
  }
}
