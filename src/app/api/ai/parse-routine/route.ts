import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getAiConfigStatus, runMultimodalAiJson } from "@/lib/ai";
import { getDhakaNow, shiftDateStr } from "@/lib/utils";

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
  const timeRegex = /(\d{1,2}:\d{2})\s*[-–to]+\s*(\d{1,2}:\d{2})/i;
  const codeRegex = /\b((?:PESS[-\s]?)?\d{3,4}(?::\s*[A-Za-z()]+)?)\b/;
  const batchRegex = /\b(1Y2S|2Y1S|3Y1S|4Y1S|MSc|1st Year|2nd Year|3rd Year|4th Year|Master'?s)\b/i;
  const teacherCodeRegex = /\b(MR|RI|RKR|HBH|FRO|MAR|JH|MAA|ARS|KMH|MSR|NIM|RK2|MMU|RL|TBA)\b/;

  const lines = rawText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  for (const line of lines) {
    const dMatch = line.match(dayRegex);
    const tMatch = line.match(timeRegex);
    if (dMatch && tMatch) {
      const day = dMatch[1].slice(0, 3).toUpperCase() as ExtractedRoutineClass["dayOfWeek"];
      const pad = (t: string) => {
        const [h, m] = t.split(":");
        return `${h.padStart(2, "0")}:${m}`;
      };
      const codeMatch = line.match(codeRegex);
      const roomMatch = line.match(/(Room\s*\d+|\(\d{3}\)|Lab\s*\d+|Sports Ground|Gym)/i);
      const batchMatch = line.match(batchRegex);
      const tCodeMatch = line.match(teacherCodeRegex);

      const rawRoom = roomMatch ? roomMatch[1] : "Room 413";
      const normalizedRoom = /^\(\d{3}\)$/.test(rawRoom)
        ? `Room ${rawRoom.slice(1, 4)}`
        : rawRoom;

      const batchKey = batchMatch ? batchMatch[1].toUpperCase() : "3Y1S";
      const batchDisplay: Record<string, string> = {
        "1Y2S": "1Y2S (1st Year 2nd Sem)",
        "2Y1S": "2Y1S (2nd Year 1st Sem)",
        "3Y1S": "3Y1S (3rd Year 1st Sem)",
        "4Y1S": "4Y1S (4th Year 1st Sem)",
        MSC: "MSc (Master's)",
      };

      classes.push({
        dayOfWeek: day,
        startTime: pad(tMatch[1]),
        endTime: pad(tMatch[2]),
        courseCode: codeMatch ? codeMatch[1].trim() : "3101: SN",
        courseTitle:
          line
            .replace(dayRegex, "")
            .replace(timeRegex, "")
            .trim()
            .slice(0, 60) || "PESS Department Lecture",
        roomNumber: normalizedRoom,
        batchName: batchDisplay[batchKey] || batchMatch?.[1] || "3Y1S (3rd Year 1st Sem)",
        teacherInitials: tCodeMatch ? tCodeMatch[1] : teacherFilter || undefined,
      });
    }
  }

  if (classes.length === 0 && duties.length === 0) {
    const tomorrow = shiftDateStr(getDhakaNow().dateStr, 1);
    const code = teacherFilter && teacherFilter !== "ALL" ? teacherFilter.toUpperCase() : "RKR";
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
      dueDateTime: `${tomorrow}T14:00`,
      location: "Room 304, Dept. of PESS",
      description: fileName
        ? `Extracted preview from ${fileName}`
        : "Weekly PESS Seminar/Workshop",
    });
  }

  return {
    summary: `Summarized ${classes.length} weekly class slot(s) and ${duties.length} departmental duty item(s) across Sun–Thu (Morning 07:00–10:00, Day 10:00–13:00, Afternoon 14:00–16:00). Review or edit any row below, then click Import.`,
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
