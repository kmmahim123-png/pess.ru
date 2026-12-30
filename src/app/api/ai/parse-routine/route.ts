import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getAiConfigStatus, runMultimodalAiJson } from "@/lib/ai";
import { getDhakaNow, shiftDateStr } from "@/lib/utils";
import { checkRateLimit, rateLimitExceededResponse } from "@/lib/rate-limit";

export interface ExtractedRoutineClass {
  dayOfWeek: "SUN" | "MON" | "TUE" | "WED" | "THU";
  startTime: string;
  endTime: string;
  courseCode: string;
  courseTitle: string;
  roomNumber: string;
  batchName: string;
  teacherInitials?: string;
}

export interface ExtractedDuty {
  category: "EXAM_COMMITTEE" | "INVIGILATION" | "SCRIPT_DEADLINE" | "MEETING" | "VIVA";
  title: string;
  dueDateTime: string;
  location: string;
  description?: string;
}

export interface ParsedRoutinePayload {
  summary: string;
  classes: ExtractedRoutineClass[];
  duties: ExtractedDuty[];
  syllabusTopics: string[];
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }
  return NextResponse.json({ ok: true, ai: getAiConfigStatus() });
}

function parseTo24Hour(rawTime: string, mer?: string): string {
  const [hStr, mStr] = rawTime.split(":");
  let h = Number(hStr);
  const m = Number(mStr || 0);
  const flag = (mer || "").toUpperCase();
  if (flag === "PM" && h < 12) h += 12;
  if (flag === "AM" && h === 12) h = 0;
  // Standard RU afternoon convention if 01:00–05:00 written without AM/PM
  if (!flag && h >= 1 && h <= 5) h += 12;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function smartLocalFallbackParser(
  rawText: string,
  mode: string,
  fileName?: string,
  teacherFilter?: string
): ParsedRoutinePayload {
  const classes: ExtractedRoutineClass[] = [];
  const duties: ExtractedDuty[] = [];
  const syllabusTopics: string[] = [];

  if (mode === "syllabus" && rawText.trim()) {
    const lines = rawText
      .split(/\r?\n/)
      .map((l) => l.replace(/^[\d.\-*•)\s]+/, "").trim())
      .filter((l) => l.length > 3);
    syllabusTopics.push(...lines.slice(0, 25));
    return {
      summary: `Extracted ${syllabusTopics.length} syllabus chapters/modules ready to import.`,
      classes: [],
      duties: [],
      syllabusTopics,
    };
  }

  const dayRegex = /\b(SUN|MON|TUE|WED|THU|SUNDAY|MONDAY|TUESDAY|WEDNESDAY|THURSDAY)\b/i;
  const timeRegex =
    /(\d{1,2}:\d{2})\s*(AM|PM)?\s*[-–to]+\s*(\d{1,2}:\d{2})\s*(AM|PM)?/i;
  const codeRegex = /\b((?:PESS[-\s]?)?\d{3,4}(?::\s*[A-Za-z()]+)?)\b/;
  const batchRegex =
    /\b(1Y2S|2Y1S|3Y1S|4Y1S|MSc|1st Year|2nd Year|3rd Year|4th Year|Master'?s)\b/i;
  const teacherCodeRegex =
    /\b(MR|RI|RKR|HBH|FRO|MAR|JH|MAA|ARS|KMH|MSR|NIM|RK2|MMU|RL|TBA)\b/;
  const dutyPrefixRegex =
    /^(?:DUTY|TASK|GUARD|INVIGILATION|MEETING|SEMINAR|VIVA|EXAM_COMMITTEE|SCRIPT_DEADLINE)\s*[:|-]\s*(.+)$/i;

  const batchDisplay: Record<string, string> = {
    "1Y2S": "1Y2S (1st Year 2nd Sem)",
    "2Y1S": "2Y1S (2nd Year 1st Sem)",
    "3Y1S": "3Y1S (3rd Year 1st Sem)",
    "4Y1S": "4Y1S (4th Year 1st Sem)",
    MSC: "MSc (Master's)",
  };

  const todayStr = getDhakaNow().dateStr;
  const tomorrowStr = shiftDateStr(todayStr, 1);
  const filterCode =
    teacherFilter && teacherFilter.toUpperCase() !== "ALL"
      ? teacherFilter.trim().toUpperCase()
      : "";

  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#") && !l.startsWith("---"));

  for (const line of lines) {
    // 1. Parse Daily Duty / Task lines (e.g., "DUTY: INVIGILATION | 2026-12-29 10:00 | Room 413 | 3Y1S Hall Guard")
    const dutyMatch = line.match(dutyPrefixRegex);
    if (dutyMatch) {
      const upperLine = line.toUpperCase();
      let category: ExtractedDuty["category"] = "MEETING";
      if (/INVIGILATION|GUARD/.test(upperLine)) category = "INVIGILATION";
      else if (/EXAM_COMMITTEE|MODERATION/.test(upperLine))
        category = "EXAM_COMMITTEE";
      else if (/SCRIPT|EVALUATION|DEADLINE/.test(upperLine))
        category = "SCRIPT_DEADLINE";
      else if (/VIVA|DEFENSE/.test(upperLine)) category = "VIVA";

      const parts = dutyMatch[1].split("|").map((p) => p.trim());
      const dateMatch = line.match(/(\d{4}-\d{2}-\d{2})(?:[T\s]+(\d{1,2}:\d{2}))?/);
      const clockMatch = line.match(/\b(\d{1,2}:\d{2})\s*(AM|PM)?\b/i);
      const roomMatch = line.match(
        /(Room\s*\d+|Seminar Library|Chairman'?s Chamber|Sports Ground|Gym|Conference Room|Lab\s*\d+|Dept\.?\s*Office)/i
      );

      const datePart = dateMatch ? dateMatch[1] : tomorrowStr;
      const timePart = dateMatch?.[2]
        ? parseTo24Hour(dateMatch[2])
        : clockMatch
        ? parseTo24Hour(clockMatch[1], clockMatch[2])
        : "14:00";

      const titleCandidate =
        parts.length >= 4
          ? parts[3]
          : parts.length >= 2
          ? parts[parts.length - 1]
          : dutyMatch[1];

      duties.push({
        category,
        title: titleCandidate.slice(0, 120),
        dueDateTime: `${datePart}T${timePart}`,
        location:
          parts.length >= 3 && parts[2]
            ? parts[2]
            : roomMatch
            ? roomMatch[1]
            : "Dept. of PESS, RU",
        description: parts[4] || `Imported daily task from routine text`,
      });
      continue;
    }

    // 2. Parse Weekly Class lines (supports pipe-delimited OR freeform lines)
    const dMatch = line.match(dayRegex);
    const tMatch = line.match(timeRegex);
    if (dMatch && tMatch) {
      const day = dMatch[1]
        .slice(0, 3)
        .toUpperCase() as ExtractedRoutineClass["dayOfWeek"];
      const startTime = parseTo24Hour(tMatch[1], tMatch[2]);
      const endTime = parseTo24Hour(tMatch[3], tMatch[4]);

      const tCodeMatch = line.match(teacherCodeRegex);
      const rowTeacherCode = tCodeMatch ? tCodeMatch[1] : filterCode || undefined;
      if (filterCode && rowTeacherCode && rowTeacherCode !== filterCode) {
        continue;
      }

      // Check pipe-delimited structure: DAY | START-END | CODE | TITLE | BATCH | ROOM | TEACHER
      const pipeParts = line.includes("|")
        ? line.split("|").map((p) => p.trim())
        : null;

      const codeMatch = line.match(codeRegex);
      const roomMatch = line.match(
        /(Room\s*\d+|\(\d{3}\)|RU Sports Ground(?: \/ Gym)?|Sports Ground|Sports Science Lab|Lab\s*\d+|Gymnasium)/i
      );
      const batchMatch = line.match(batchRegex);

      const rawRoom =
        pipeParts && pipeParts.length >= 6 && pipeParts[5]
          ? pipeParts[5]
          : roomMatch
          ? roomMatch[1]
          : "Room 413";
      const normalizedRoom = /^\(\d{3}\)$/.test(rawRoom)
        ? `Room ${rawRoom.slice(1, 4)}`
        : rawRoom;

      const batchKey = batchMatch ? batchMatch[1].toUpperCase() : "3Y1S";
      const courseCode =
        pipeParts && pipeParts.length >= 3 && pipeParts[2]
          ? pipeParts[2]
          : codeMatch
          ? codeMatch[1].trim()
          : "3101: SN";

      let courseTitle =
        pipeParts && pipeParts.length >= 4 && pipeParts[3]
          ? pipeParts[3]
          : line
              .replace(dayRegex, "")
              .replace(timeRegex, "")
              .replace(codeRegex, "")
              .replace(batchRegex, "")
              .replace(teacherCodeRegex, "")
              .replace(/(Room\s*\d+|\(\d{3}\)|RU Sports Ground(?: \/ Gym)?|Sports Ground|Sports Science Lab)/i, "")
              .replace(/[|•\-–]+/g, " ")
              .replace(/\s+/g, " ")
              .trim();

      if (courseTitle.length < 3) {
        courseTitle = `${courseCode} Departmental Class`;
      }

      classes.push({
        dayOfWeek: day,
        startTime,
        endTime,
        courseCode,
        courseTitle: courseTitle.slice(0, 80),
        roomNumber: normalizedRoom,
        batchName:
          batchDisplay[batchKey] || batchMatch?.[1] || "3Y1S (3rd Year 1st Sem)",
        teacherInitials: rowTeacherCode,
      });
    }
  }

  if (classes.length === 0 && duties.length === 0) {
    const code = filterCode || "RKR";
    classes.push(
      {
        dayOfWeek: "SUN",
        startTime: "10:00",
        endTime: "11:00",
        courseCode: "1203: HAP",
        courseTitle: "Human Anatomy & Physiology",
        roomNumber: "Room 413",
        batchName: "1Y2S (1st Year 2nd Sem)",
        teacherInitials: code,
      },
      {
        dayOfWeek: "SUN",
        startTime: "11:00",
        endTime: "12:00",
        courseCode: "3101: SN",
        courseTitle: "Sports Nutrition",
        roomNumber: "Room 303",
        batchName: "3Y1S (3rd Year 1st Sem)",
        teacherInitials: code,
      },
      {
        dayOfWeek: "THU",
        startTime: "12:00",
        endTime: "13:00",
        courseCode: "502: AEP",
        courseTitle: "Advanced Exercise Physiology & Metabolism",
        roomNumber: "Room 304",
        batchName: "MSc (Master's)",
        teacherInitials: code,
      }
    );
    duties.push({
      category: "MEETING",
      title: "Thursday Departmental Seminar / Workshop",
      dueDateTime: `${tomorrowStr}T14:00`,
      location: "Room 304, Dept. of PESS",
      description: fileName
        ? `Extracted preview from ${fileName}`
        : "Weekly PESS Seminar/Workshop",
    });
  }

  // Compute day breakdown for executive summary
  const dayCounts = new Map<string, number>();
  for (const c of classes) {
    dayCounts.set(c.dayOfWeek, (dayCounts.get(c.dayOfWeek) || 0) + 1);
  }
  const busiest = Array.from(dayCounts.entries()).sort((a, b) => b[1] - a[1])[0];

  return {
    summary: `Summarized ${classes.length} weekly class slot(s) across ${dayCounts.size} day(s)${
      busiest ? ` (busiest day: ${busiest[0]} with ${busiest[1]} classes)` : ""
    } and ${duties.length} daily task / guard duty item(s). Review below and click Import to populate your Calendar & Daily Tasks automatically.`,
    classes,
    duties,
    syllabusTopics,
  };
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user || (user.role !== "TEACHER" && user.role !== "ADMIN")) {
    return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
  }

  const rl = checkRateLimit({
    key: `ai-parse:${user.id}`,
    limit: 20,
    windowMs: 60 * 60 * 1000,
  });
  if (!rl.allowed) {
    return rateLimitExceededResponse(
      rl.retryAfterSec,
      "AI Routine Parser hourly quota reached. Please try again shortly."
    );
  }

  try {
    const formData = await req.formData();
    const mode = String(formData.get("mode") || "routine"); // "routine" | "syllabus"
    const textInput = String(formData.get("text") || "");
    const teacherFilter = String(formData.get("teacherFilter") || "").trim();
    const file = formData.get("file") as File | null;

    let base64Data: string | undefined;
    let mimeType: string | undefined;

    if (file && file.size > 0) {
      const bytes = Buffer.from(await file.arrayBuffer());
      base64Data = bytes.toString("base64");
      mimeType = file.type || "image/jpeg";
    }

    if (!base64Data && !textInput.trim()) {
      return NextResponse.json(
        { ok: false, error: "Please upload a routine image/PDF or paste text." },
        { status: 400 }
      );
    }

    const filterInstruction =
      teacherFilter && teacherFilter.toUpperCase() !== "ALL"
        ? `Extract ONLY the classes assigned to teacher "${teacherFilter}" (check teacher short code or full name).`
        : user.role === "ADMIN"
        ? `Extract ALL classes for the entire department across all batches (1Y2S, 2Y1S, 3Y1S, 4Y1S, MSc) and include each row's teacherInitials (e.g. MR, RI, RKR, HBH, FRO, MAR, JH, MAA, ARS, KMH, MSR, NIM, RK2, MMU, RL, TBA).`
        : `If this is a full department matrix routine, extract classes for "${user.name}" (match short code in parentheses if present) OR all listed classes if it is a personal schedule.`;

    const prompt =
      mode === "syllabus"
        ? `You are an academic assistant for the Department of Physical Education and Sports Science (PESS), University of Rajshahi, Bangladesh.
Extract all syllabus chapters/modules from this image/PDF/text and return strictly valid JSON:
{
  "summary": "Short 1-2 sentence overview of the syllabus",
  "classes": [],
  "duties": [],
  "syllabusTopics": ["Ch 1: ...", "Ch 2: ..."]
}
Additional text provided:
${textInput}`
        : `You are an expert academic routine parser for the Department of Physical Education & Sports Science (PESS), University of Rajshahi, Bangladesh.
Standard RU PESS Routine Structure:
- Working Days: SUN, MON, TUE, WED, THU (Friday & Saturday off).
- Session-I (Morning): 07:00-10:00 (24h: 07:00 to 10:00)
- Session-II (Day): 10:00-11:00, 11:00-12:00, 12:00-01:00 (24h: 12:00 to 13:00)
- Lunch & Prayer Break: 01:00-02:00 PM (13:00 to 14:00)
- Session-III (Afternoon): 02:00-03:00 (14:00 to 15:00), 03:00-04:00 (15:00 to 16:00)
- Batches: 1Y2S (1st Year 2nd Sem), 2Y1S (2nd Year 1st Sem), 3Y1S (3rd Year 1st Sem), 4Y1S (4th Year 1st Sem), MSc (Master's)
- Cell format example: "1203: HAP RKR (413)" => courseCode: "1203: HAP", teacherInitials: "RKR", roomNumber: "Room 413". If no room number in parentheses for practicals/games, use "RU Sports Ground / Gym".

${filterInstruction}

Return strictly valid JSON matching this schema:
{
  "summary": "Concise 2-3 sentence executive summary (total weekly lectures, morning vs day vs afternoon breakdown, busiest day, and any seminar/guard duties found)",
  "classes": [
    {
      "dayOfWeek": "SUN" | "MON" | "TUE" | "WED" | "THU",
      "startTime": "10:00",
      "endTime": "11:00",
      "courseCode": "3101: SN",
      "courseTitle": "Sports Nutrition",
      "roomNumber": "Room 413",
      "batchName": "3Y1S (3rd Year 1st Sem)",
      "teacherInitials": "RKR"
    }
  ],
  "duties": [
    {
      "category": "EXAM_COMMITTEE" | "INVIGILATION" | "SCRIPT_DEADLINE" | "MEETING" | "VIVA",
      "title": "Seminar / Workshop or Hall Guard Duty",
      "dueDateTime": "YYYY-MM-DDTHH:mm",
      "location": "Room 304",
      "description": "Optional details"
    }
  ],
  "syllabusTopics": []
}

Additional text input:
${textInput}`;

    const aiRes = await runMultimodalAiJson<ParsedRoutinePayload>({
      prompt,
      base64Data,
      mimeType,
    });

    if (aiRes.ok) {
      return NextResponse.json({
        ok: true,
        mode: "live-ai",
        provider: aiRes.provider,
        model: aiRes.model,
        result: {
          summary: aiRes.data.summary || "Routine summarized & extracted successfully.",
          classes: Array.isArray(aiRes.data.classes) ? aiRes.data.classes : [],
          duties: Array.isArray(aiRes.data.duties) ? aiRes.data.duties : [],
          syllabusTopics: Array.isArray(aiRes.data.syllabusTopics)
            ? aiRes.data.syllabusTopics
            : [],
        },
      });
    }

    if (aiRes.reason === "NO_API_KEY") {
      const demoParsed = smartLocalFallbackParser(
        textInput,
        mode,
        file?.name,
        teacherFilter
      );
      return NextResponse.json({
        ok: true,
        mode: "demo-fallback",
        provider: "demo",
        model: "local-smart-parser",
        notice:
          "Add GEMINI_API_KEY or OPENROUTER_API_KEY in .env to enable live Vision OCR on PDFs & routine photos. Showing smart local extraction preview (you can edit any cell or switch to Manual Entry).",
        result: demoParsed,
      });
    }

    return NextResponse.json(
      { ok: false, error: aiRes.error },
      { status: 502 }
    );
  } catch (err) {
    console.error("[parse-routine error]:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to analyze routine document" },
      { status: 500 }
    );
  }
}
