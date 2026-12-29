"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  BookOpen,
  CalendarDays,
  CheckCircle2,
  FileUp,
  Loader2,
  PenLine,
  Plus,
  Sparkles,
  Trash2,
  UploadCloud,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useLanguage, useToast } from "@/components/providers/app-providers";
import { DAY_LABELS, formatCourseLabel, formatTime12h, RU_DAYS } from "@/lib/utils";

interface ExtractedClass {
  dayOfWeek: "SUN" | "MON" | "TUE" | "WED" | "THU";
  startTime: string;
  endTime: string;
  courseCode: string;
  courseTitle: string;
  roomNumber: string;
  batchName: string;
  teacherId?: string;
  teacherInitials?: string;
}

interface ExtractedDuty {
  category:
    | "EXAM_COMMITTEE"
    | "INVIGILATION"
    | "SCRIPT_DEADLINE"
    | "MEETING"
    | "VIVA";
  title: string;
  dueDateTime: string;
  location: string;
  description?: string;
}

const RU_PERIOD_PRESETS = [
  { label: "Morning (07:00–10:00)", start: "07:00", end: "10:00" },
  { label: "10:00–11:00", start: "10:00", end: "11:00" },
  { label: "11:00–12:00", start: "11:00", end: "12:00" },
  { label: "12:00–01:00", start: "12:00", end: "13:00" },
  { label: "02:00–03:00", start: "14:00", end: "15:00" },
  { label: "03:00–04:00", start: "15:00", end: "16:00" },
];

const QUICK_AI_SAMPLE_ROUTINES = [
  {
    label: "Sample 1: Habib Sir (HBH) + Daily Tasks",
    text: `MON | 11:00-12:00 | 1201: HE | Health Education in Sports | 1Y2S | Room 413 | HBH
MON | 15:00-16:00 | 509: SBK (Prac) | Sports Biomechanics Practical | MSc | Room 304 | HBH
TUE | 11:00-12:00 | 1203: HAP | Human Anatomy & Physiology | 1Y2S | Room 413 | HBH
WED | 11:00-12:00 | 504: ACR | Athletic Care & Rehabilitation | MSc | Room 304 | HBH
THU | 11:00-12:00 | 2101: EPh | Exercise Physiology | 2Y1S | Room 406 | HBH
DUTY: INVIGILATION | 2026-12-30 10:00 | Room 413 | 1Y2S & 3Y1S Incourse Hall Guard Duty
DUTY: MEETING | 2026-12-31 14:00 | Seminar Library | Thursday PESS Departmental Seminar & Workshop`,
  },
  {
    label: "Sample 2: Rimi Ma'am (RKR) + Exam Duties",
    text: `SUN | 10:00-11:00 | 1203: HAP | Human Anatomy & Physiology | 1Y2S | Room 413 | RKR
SUN | 11:00-12:00 | 3101: SN | Sports Nutrition | 3Y1S | Room 303 | RKR
MON | 14:00-15:00 | 1203: HAP | Human Anatomy & Physiology | 1Y2S | Room 413 | RKR
TUE | 15:00-16:00 | 510: AEP (Prac) | Advanced Exercise Physiology Practical | MSc | Room 304 | RKR
THU | 12:00-13:00 | 502: AEP | Advanced Exercise Physiology | MSc | Room 304 | RKR
DUTY: EXAM_COMMITTEE | 2026-12-29 11:30 | Chairman's Chamber | 3Y1S Question Moderation Meeting
DUTY: SCRIPT_DEADLINE | 2027-01-04 16:00 | Dept. Office | Submit 3101 Sports Nutrition Incourse Scripts`,
  },
  {
    label: "Sample 3: New Practical Batch + Viva Board",
    text: `SUN | 07:00-10:00 | 2106: AG (Pract) | Athletics & Gymnastics Practical | 2Y1S | RU Sports Ground / Gym | JH
TUE | 10:00-11:00 | 4101: TME | Test, Measurement & Evaluation | 4Y1S | Room 303 | JH
WED | 10:00-11:00 | 2101: EPh | Exercise Physiology | 2Y1S | Room 406 | JH
THU | 11:00-12:00 | 505: EI | Exercise Immunology | MSc | Room 304 | JH
DUTY: VIVA | 2027-01-05 10:30 | Conference Room | M.Sc. Thesis Defense & Viva-Voce Board`,
  },
];

function RoutineAndDataHubContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { t } = useLanguage();
  const { toast } = useToast();

  const initialTab =
    searchParams.get("tab") === "ai"
      ? "ai"
      : searchParams.get("tab") === "syllabus"
      ? "syllabus"
      : searchParams.get("tab") === "students"
      ? "students"
      : "manual";

  const [tab, setTab] = useState<"manual" | "ai" | "syllabus" | "students">(
    initialTab
  );
  const [role, setRole] = useState<"ADMIN" | "TEACHER" | "CR">("TEACHER");
  const [userId, setUserId] = useState("");
  const [aiStatus, setAiStatus] = useState<{
    configured: boolean;
    provider: string;
    model: string;
  } | null>(null);

  const [courses, setCourses] = useState<
    Array<{
      id: string;
      code: string;
      title: string;
      batchId: string;
      batch: { id: string; name: string; yearSemester: string };
    }>
  >([]);
  const [batches, setBatches] = useState<
    Array<{ id: string; name: string; yearSemester: string }>
  >([]);
  const [rooms, setRooms] = useState<
    Array<{ id: string; roomNumber: string }>
  >([]);
  const [teachers, setTeachers] = useState<
    Array<{ id: string; name: string; designation: string | null }>
  >([]);
  const [mySlots, setMySlots] = useState<
    Array<{
      id: string;
      dayOfWeek: string;
      startTime: string;
      endTime: string;
      course: { code: string; title: string };
      batch: { name: string; yearSemester: string };
      room: { roomNumber: string };
      teacher: { id: string; name: string };
    }>
  >([]);

  // ================= OPTION 1: MANUAL ROUTINE ENTRY STATE =================
  const [mDay, setMDay] = useState<ExtractedClass["dayOfWeek"]>("SUN");
  const [mStart, setMStart] = useState("10:00");
  const [mEnd, setMEnd] = useState("11:00");
  const [mBatchId, setMBatchId] = useState("");
  const [mExistingCourseId, setMExistingCourseId] = useState("__CUSTOM__");
  const [mCourseCode, setMCourseCode] = useState("");
  const [mCourseTitle, setMCourseTitle] = useState("");
  const [mRoomNumber, setMRoomNumber] = useState("Room 413");
  const [mTeacherId, setMTeacherId] = useState("");
  const [manualQueue, setManualQueue] = useState<ExtractedClass[]>([]);
  const [savingManual, setSavingManual] = useState(false);

  // ================= OPTION 2: AI ROUTINE SUMMARIZER STATE =================
  const [routineFile, setRoutineFile] = useState<File | null>(null);
  const [routineText, setRoutineText] = useState("");
  const [teacherFilter, setTeacherFilter] = useState("");
  const [replaceExisting, setReplaceExisting] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [aiSummary, setAiSummary] = useState("");
  const [aiNotice, setAiNotice] = useState("");
  const [extractedClasses, setExtractedClasses] = useState<ExtractedClass[]>(
    []
  );
  const [extractedDuties, setExtractedDuties] = useState<ExtractedDuty[]>([]);
  const [importing, setImporting] = useState(false);

  // ================= TAB 3: SYLLABUS AI EXTRACTOR STATE =================
  const [syllabusCourseId, setSyllabusCourseId] = useState("");
  const [syllabusFile, setSyllabusFile] = useState<File | null>(null);
  const [syllabusText, setSyllabusText] = useState("");
  const [extractedTopics, setExtractedTopics] = useState<string[]>([]);

  // ================= TAB 4: BULK STUDENT ROSTER STATE =================
  const [studentBatchId, setStudentBatchId] = useState("");
  const [studentListText, setStudentListText] = useState("");

  const loadMetadata = useCallback(async () => {
    try {
      const [aiR, cR, rR, meR] = await Promise.all([
        fetch("/api/ai/parse-routine"),
        fetch("/api/courses?mine=true"),
        fetch("/api/routine"),
        fetch("/api/auth/me"),
      ]);
      const [aiJ, cJ, rJ, meJ] = await Promise.all([
        aiR.json(),
        cR.json(),
        rR.json(),
        meR.json(),
      ]);

      if (aiJ.ok) setAiStatus(aiJ.ai);
      if (meJ.ok && meJ.user) {
        setRole(meJ.user.role);
        setUserId(meJ.user.id);
        setMTeacherId((prev) => prev || meJ.user.id);
      }
      if (cJ.ok && Array.isArray(cJ.courses)) {
        setCourses(cJ.courses);
        if (cJ.courses[0]) {
          setSyllabusCourseId((prev) => prev || cJ.courses[0].id);
        }
      }
      if (rJ.ok) {
        setBatches(rJ.batches || []);
        setRooms(rJ.rooms || []);
        setTeachers(rJ.teachers || []);
        if (rJ.batches?.[0]) {
          setMBatchId((prev) => prev || rJ.batches[0].id);
          setStudentBatchId((prev) => prev || rJ.batches[0].id);
        }
        if (rJ.rooms?.[0]) {
          setMRoomNumber((prev) => prev || rJ.rooms[0].roomNumber);
        }
        const allSlots = rJ.slots || [];
        if (meJ.ok && meJ.user?.role === "TEACHER") {
          setMySlots(
            allSlots.filter(
              (s: { teacher: { id: string } }) => s.teacher.id === meJ.user.id
            )
          );
        } else {
          setMySlots(allSlots);
        }
      }
    } catch {
      // ignore offline
    }
  }, []);

  useEffect(() => {
    loadMetadata();
  }, [loadMetadata]);

  function handleSelectExistingCourse(courseId: string) {
    setMExistingCourseId(courseId);
    if (courseId !== "__CUSTOM__") {
      const found = courses.find((c) => c.id === courseId);
      if (found) {
        setMCourseCode(found.code);
        setMCourseTitle(found.title);
        setMBatchId(found.batchId);
      }
    }
  }

  async function handleSaveSingleManualSlot(e: React.FormEvent) {
    e.preventDefault();
    const batchObj = batches.find((b) => b.id === mBatchId);
    if (!mCourseCode.trim()) {
      toast({
        title: "Course Code Required",
        description: "Pick an existing course or type a Course Code (e.g., 3101: SN).",
        variant: "error",
      });
      return;
    }

    setSavingManual(true);
    try {
      const res = await fetch("/api/routine", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          courseId:
            mExistingCourseId !== "__CUSTOM__" ? mExistingCourseId : undefined,
          courseCode: mCourseCode.trim(),
          courseTitle: mCourseTitle.trim() || mCourseCode.trim(),
          batchId: mBatchId || undefined,
          batchName: batchObj?.name || "1Y2S (1st Year 2nd Sem)",
          roomNumber: mRoomNumber.trim() || "Room 413",
          teacherId: role === "ADMIN" ? mTeacherId : undefined,
          dayOfWeek: mDay,
          startTime: mStart,
          endTime: mEnd,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        toast({
          title: "Could Not Save Class Slot",
          description: data.error || "Check for time/room conflict.",
          variant: "error",
        });
        return;
      }

      toast({
        title: "Manual Routine Slot Saved!",
        description: `${data.slot.course.code} added on ${DAY_LABELS[mDay].en} (${formatTime12h(
          mStart
        )}–${formatTime12h(mEnd)}) in ${data.slot.room.roomNumber}.`,
        variant: "success",
      });
      setMCourseCode("");
      setMCourseTitle("");
      setMExistingCourseId("__CUSTOM__");
      await loadMetadata();
    } catch {
      toast({
        title: "Network Error",
        description: "Unable to save manual slot right now.",
        variant: "error",
      });
    } finally {
      setSavingManual(false);
    }
  }

  function handleAddToManualQueue() {
    const batchObj = batches.find((b) => b.id === mBatchId);
    if (!mCourseCode.trim()) {
      toast({
        title: "Enter Course Code First",
        description: "Select a course or type Course Code & Title to queue.",
        variant: "error",
      });
      return;
    }

    setManualQueue((prev) => [
      ...prev,
      {
        dayOfWeek: mDay,
        startTime: mStart,
        endTime: mEnd,
        courseCode: mCourseCode.trim(),
        courseTitle: mCourseTitle.trim() || mCourseCode.trim(),
        roomNumber: mRoomNumber.trim() || "Room 413",
        batchName: batchObj?.name || "1Y2S (1st Year 2nd Sem)",
        teacherId: role === "ADMIN" ? mTeacherId : undefined,
      },
    ]);
    setMCourseCode("");
    setMCourseTitle("");
    setMExistingCourseId("__CUSTOM__");
  }

  async function handleSaveManualQueue() {
    if (manualQueue.length === 0) return;
    setSavingManual(true);
    try {
      const res = await fetch("/api/ai/import-data", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ classes: manualQueue }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        toast({
          title: "Save Failed",
          description: data.error || "Could not import queued slots",
          variant: "error",
        });
        return;
      }

      toast({
        title: `Saved ${data.importedClasses} Manual Class Slot(s)!`,
        description: "Live on your Master Routine and Dashboard Timeline.",
        variant: "success",
      });
      setManualQueue([]);
      await loadMetadata();
    } catch {
      toast({
        title: "Network Error",
        description: "Unable to save queued slots right now.",
        variant: "error",
      });
    } finally {
      setSavingManual(false);
    }
  }

  async function handleDeleteExistingSlot(id: string) {
    if (!window.confirm("Remove this routine slot from the active schedule?")) {
      return;
    }
    const res = await fetch(`/api/routine?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      toast({ title: "Slot removed from routine", variant: "success" });
      await loadMetadata();
    } else {
      const data = await res.json().catch(() => ({}));
      toast({
        title: "Delete Failed",
        description: data.error || "Could not remove routine slot",
        variant: "error",
      });
    }
  }

  async function handleAnalyzeRoutine(e: React.FormEvent) {
    e.preventDefault();
    if (!routineFile && !routineText.trim()) {
      toast({
        title: "Provide a Routine Photo, PDF, or Text",
        description: "Upload a screenshot/PDF or paste routine text to analyze.",
        variant: "error",
      });
      return;
    }

    setAnalyzing(true);
    setAiNotice("");
    try {
      const fd = new FormData();
      fd.append("mode", "routine");
      fd.append("text", routineText);
      if (teacherFilter.trim()) fd.append("teacherFilter", teacherFilter.trim());
      if (routineFile) fd.append("file", routineFile);

      const res = await fetch("/api/ai/parse-routine", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        toast({
          title: "AI Analysis Failed",
          description: data.error || "Please check your file or AI API key.",
          variant: "error",
        });
        setAnalyzing(false);
        return;
      }

      setAiSummary(data.result.summary || "");
      setExtractedClasses(data.result.classes || []);
      setExtractedDuties(data.result.duties || []);
      if (data.notice) setAiNotice(data.notice);

      toast({
        title: "Routine Summarized by AI!",
        description: `Extracted ${data.result.classes?.length || 0} class slot(s) and ${
          data.result.duties?.length || 0
        } duty item(s). Review below & click Import.`,
        variant: "success",
      });
    } finally {
      setAnalyzing(false);
    }
  }

  async function handleCommitRoutineImport() {
    if (extractedClasses.length === 0 && extractedDuties.length === 0) return;
    setImporting(true);
    try {
      const res = await fetch("/api/ai/import-data", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          replaceExistingRoutine: replaceExisting,
          classes: extractedClasses,
          duties: extractedDuties,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        toast({
          title: "Import Error",
          description: data.error || "Could not save extracted schedule",
          variant: "error",
        });
        return;
      }

      const skipNotes: string[] = [];
      if (data.skippedOtherFaculty > 0) {
        skipNotes.push(`${data.skippedOtherFaculty} other-faculty slot(s) skipped`);
      }
      if (data.skippedConflicts > 0) {
        skipNotes.push(`${data.skippedConflicts} conflicting/existing slot(s) skipped`);
      }

      toast({
        title: "AI Routine Imported to Live Dashboard!",
        description: `Saved ${data.importedClasses} class slot(s) and ${data.importedDuties} duty item(s).${
          skipNotes.length ? ` (${skipNotes.join(", ")})` : ""
        }`,
        variant: "success",
      });
      router.push("/dashboard/routine");
      router.refresh();
    } catch {
      toast({
        title: "Network Error",
        description: "Could not connect to the server while importing routine.",
        variant: "error",
      });
    } finally {
      setImporting(false);
    }
  }

  async function handleAnalyzeSyllabus(e: React.FormEvent) {
    e.preventDefault();
    if (!syllabusFile && !syllabusText.trim()) return;
    setAnalyzing(true);
    try {
      const fd = new FormData();
      fd.append("mode", "syllabus");
      fd.append("text", syllabusText);
      if (syllabusFile) fd.append("file", syllabusFile);

      const res = await fetch("/api/ai/parse-routine", {
        method: "POST",
        body: fd,
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.ok) {
        setExtractedTopics(data.result.syllabusTopics || []);
        toast({
          title: `Extracted ${data.result.syllabusTopics?.length || 0} Chapters`,
          variant: "success",
        });
      } else {
        toast({
          title: "Extraction Failed",
          description: data.error || "Could not extract syllabus chapters.",
          variant: "error",
        });
      }
    } catch {
      toast({
        title: "Network Error",
        description: "Unable to analyze syllabus right now.",
        variant: "error",
      });
    } finally {
      setAnalyzing(false);
    }
  }

  async function handleImportSyllabus() {
    if (!syllabusCourseId || extractedTopics.length === 0) return;
    setImporting(true);
    try {
      const res = await fetch("/api/ai/import-data", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          syllabusCourseId,
          syllabusTopics: extractedTopics,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.ok) {
        toast({
          title: `Imported ${data.importedTopics} Syllabus Chapters!`,
          variant: "success",
        });
        setExtractedTopics([]);
        router.push("/dashboard/assessments");
      } else {
        toast({
          title: "Import Failed",
          description: data.error || "Could not save syllabus chapters.",
          variant: "error",
        });
      }
    } catch {
      toast({
        title: "Network Error",
        description: "Unable to import syllabus right now.",
        variant: "error",
      });
    } finally {
      setImporting(false);
    }
  }

  async function handleBulkImportStudents(e: React.FormEvent) {
    e.preventDefault();
    if (!studentBatchId || !studentListText.trim()) return;

    const parsedStudents = studentListText
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const parts = line.split(/[,\t|]+/).map((p) => p.trim());
        if (parts.length >= 2) {
          return { rollNumber: parts[0], name: parts.slice(1).join(" ") };
        }
        const m = line.match(/^(\d{6,14})\s+(.+)$/);
        if (m) return { rollNumber: m[1], name: m[2].trim() };
        return null;
      })
      .filter((x): x is { rollNumber: string; name: string } => Boolean(x));

    if (parsedStudents.length === 0) {
      toast({
        title: "No Valid Student Lines Found",
        description: "Format each line as: 2210876121, Student Full Name",
        variant: "error",
      });
      return;
    }

    setImporting(true);
    try {
      const res = await fetch("/api/ai/import-data", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bulkStudentsBatchId: studentBatchId,
          bulkStudents: parsedStudents,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.ok) {
        toast({
          title: `Imported ${data.importedStudents} Student(s)!`,
          description: "Ready for Fast Attendance & Paper Khata AI scanning.",
          variant: "success",
        });
        setStudentListText("");
      } else {
        toast({
          title: "Import Failed",
          description: data.error || "Could not import student roster.",
          variant: "error",
        });
      }
    } catch {
      toast({
        title: "Network Error",
        description: "Unable to import students right now.",
        variant: "error",
      });
    } finally {
      setImporting(false);
    }
  }

  const coursesForSelectedBatch = courses.filter(
    (c) => !mBatchId || c.batchId === mBatchId
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-semibold tracking-tight text-foreground">
            {t("Routine & Data Upload Hub", "রুটিন ও ডাটা আপলোড হাব")}
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Add classes <strong>Manually</strong> or upload a Routine PDF/Photo
            for <strong>AI Summarization &amp; Auto-Import</strong> — both
            options stay synced with your Live Routine &amp; Dashboard Timeline.
          </p>
        </div>

        <Button asChild variant="outline" size="sm" className="shrink-0">
          <Link href="/dashboard/routine">
            <CalendarDays className="h-4 w-4" />
            View Master Routine
          </Link>
        </Button>
      </div>

      {/* Mode Switcher — Clear Dual Routine Entry (Manual + AI) */}
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          variant={tab === "manual" ? "default" : "outline"}
          className={tab === "manual" ? "bg-[#0B2239] text-white" : ""}
          onClick={() => setTab("manual")}
        >
          <PenLine className="h-4 w-4" />
          1. Manual Routine Entry
        </Button>
        <Button
          size="sm"
          variant={tab === "ai" ? "default" : "outline"}
          className={tab === "ai" ? "bg-[#0B2239] text-white" : ""}
          onClick={() => setTab("ai")}
        >
          <Sparkles className="h-4 w-4" />
          2. AI Routine Upload &amp; Summarize
        </Button>
        <Button
          size="sm"
          variant={tab === "syllabus" ? "default" : "outline"}
          className={tab === "syllabus" ? "bg-[#0B2239] text-white" : ""}
          onClick={() => setTab("syllabus")}
        >
          <BookOpen className="h-4 w-4" />
          3. Syllabus Chapters
        </Button>
        <Button
          size="sm"
          variant={tab === "students" ? "default" : "outline"}
          className={tab === "students" ? "bg-[#0B2239] text-white" : ""}
          onClick={() => setTab("students")}
        >
          <Users className="h-4 w-4" />
          4. Bulk Student List
        </Button>
      </div>

      {/* ===================================================================== */}
      {/* TAB 1: MANUAL ROUTINE ENTRY (FAST, STRUCTURED, CONFLICT-CHECKED)      */}
      {/* ===================================================================== */}
      {tab === "manual" && (
        <div className="space-y-5">
          <div className="bg-card border border-border rounded-xl p-6 ambient-shadow space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-border/80">
              <div>
                <h2 className="text-base font-semibold text-foreground">
                  Manual Class Routine Entry
                </h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Pick Day, RU Period Slot, Batch, Course &amp; Room — save
                  directly or queue multiple slots at once.
                </p>
              </div>
              <Badge variant="outline" className="w-fit text-[11px]">
                PESS Official Routine (20 Dec 2026) Active
              </Badge>
            </div>

            <form onSubmit={handleSaveSingleManualSlot} className="space-y-5">
              {/* Day Pills */}
              <div className="space-y-2">
                <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Working Day (Sun – Thu)
                </label>
                <div className="flex flex-wrap gap-2">
                  {RU_DAYS.map((day) => (
                    <button
                      key={day}
                      type="button"
                      onClick={() => setMDay(day)}
                      className={`px-3.5 py-2 rounded-lg text-xs font-semibold border transition ${
                        mDay === day
                          ? "bg-[#0B2239] text-white border-[#0B2239]"
                          : "bg-background text-foreground border-border hover:bg-secondary"
                      }`}
                    >
                      {DAY_LABELS[day].en}
                    </button>
                  ))}
                </div>
              </div>

              {/* RU Standard Period Presets + Custom Start/End */}
              <div className="space-y-2">
                <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Time Slot (Quick RU Periods or Custom Time)
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {RU_PERIOD_PRESETS.map((p) => {
                    const active = mStart === p.start && mEnd === p.end;
                    return (
                      <button
                        key={p.label}
                        type="button"
                        onClick={() => {
                          setMStart(p.start);
                          setMEnd(p.end);
                        }}
                        className={`px-2.5 py-1.5 rounded-md text-[11px] font-medium border transition tabular-nums ${
                          active
                            ? "bg-[#137A55] text-white border-[#137A55]"
                            : "bg-secondary/50 text-foreground border-border hover:bg-secondary"
                        }`}
                      >
                        {p.label}
                      </button>
                    );
                  })}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                  <div className="space-y-1">
                    <label className="text-[11px] font-medium text-muted-foreground">
                      Start Time
                    </label>
                    <Input
                      type="time"
                      value={mStart}
                      onChange={(e) => setMStart(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-medium text-muted-foreground">
                      End Time
                    </label>
                    <Input
                      type="time"
                      value={mEnd}
                      onChange={(e) => setMEnd(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-medium text-muted-foreground">
                      Batch / Class
                    </label>
                    <select
                      value={mBatchId}
                      onChange={(e) => {
                        setMBatchId(e.target.value);
                        setMExistingCourseId("__CUSTOM__");
                      }}
                      className="flex h-10 w-full rounded-lg border border-input bg-background px-3 text-xs"
                    >
                      {batches.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-medium text-muted-foreground">
                      Room / Practical Venue
                    </label>
                    <input
                      list="ru-room-options"
                      value={mRoomNumber}
                      onChange={(e) => setMRoomNumber(e.target.value)}
                      placeholder="Room 413"
                      className="flex h-10 w-full rounded-lg border border-input bg-background px-3 text-xs"
                      required
                    />
                    <datalist id="ru-room-options">
                      {rooms.map((r) => (
                        <option key={r.id} value={r.roomNumber} />
                      ))}
                    </datalist>
                  </div>
                </div>
              </div>

              {/* Course Picker OR Custom Course Code & Title */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-muted-foreground">
                    Quick-Pick Existing Course (Optional)
                  </label>
                  <select
                    value={mExistingCourseId}
                    onChange={(e) => handleSelectExistingCourse(e.target.value)}
                    className="flex h-10 w-full rounded-lg border border-input bg-background px-3 text-xs"
                  >
                    <option value="__CUSTOM__">
                      — Type Custom / New Course —
                    </option>
                    {coursesForSelectedBatch.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.code} — {c.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-muted-foreground">
                    Course Code *
                  </label>
                  <Input
                    value={mCourseCode}
                    onChange={(e) => setMCourseCode(e.target.value)}
                    placeholder="e.g., 3101: SN or 1203: HAP"
                    required
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-muted-foreground">
                    Course Title
                  </label>
                  <Input
                    value={mCourseTitle}
                    onChange={(e) => setMCourseTitle(e.target.value)}
                    placeholder="e.g., Sports Nutrition"
                  />
                </div>
              </div>

              {role === "ADMIN" && (
                <div className="max-w-sm space-y-1">
                  <label className="text-[11px] font-medium text-muted-foreground">
                    Assign Faculty Member (Admin Only)
                  </label>
                  <select
                    value={mTeacherId}
                    onChange={(e) => setMTeacherId(e.target.value)}
                    className="flex h-10 w-full rounded-lg border border-input bg-background px-3 text-xs"
                  >
                    {teachers.map((tr) => (
                      <option key={tr.id} value={tr.id}>
                        {tr.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-2.5 pt-3 border-t border-border/80">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleAddToManualQueue}
                >
                  <Plus className="h-4 w-4" />
                  Add to Batch Queue ({manualQueue.length})
                </Button>
                <Button
                  type="submit"
                  disabled={savingManual}
                  className="bg-[#0B2239] hover:bg-[#133252] text-white"
                >
                  {savingManual ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4" />
                  )}
                  Save Class to Routine Now
                </Button>
              </div>
            </form>
          </div>

          {/* Multi-Slot Manual Batch Queue */}
          {manualQueue.length > 0 && (
            <div className="bg-card border border-border rounded-xl p-5 space-y-4 ambient-shadow">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold">
                  Queued Manual Routine Slots ({manualQueue.length})
                </h3>
                <Button
                  size="sm"
                  onClick={handleSaveManualQueue}
                  disabled={savingManual}
                  className="bg-[#137A55] hover:bg-[#0f6445] text-white"
                >
                  {savingManual ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4" />
                  )}
                  Save All {manualQueue.length} Queued Slots
                </Button>
              </div>
              <div className="overflow-x-auto border border-border rounded-lg">
                <table className="w-full text-xs">
                  <thead className="bg-secondary/60 text-muted-foreground uppercase">
                    <tr>
                      <th className="py-2 px-3 text-left">Day</th>
                      <th className="py-2 px-3 text-left">Time</th>
                      <th className="py-2 px-3 text-left">Course</th>
                      <th className="py-2 px-3 text-left">Batch</th>
                      <th className="py-2 px-3 text-left">Room</th>
                      <th className="py-2 px-2"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {manualQueue.map((row, idx) => (
                      <tr key={idx}>
                        <td className="py-2 px-3 font-semibold">{row.dayOfWeek}</td>
                        <td className="py-2 px-3 tabular-nums">
                          {formatTime12h(row.startTime)} – {formatTime12h(row.endTime)}
                        </td>
                        <td className="py-2 px-3">
                          <span className="font-semibold">{row.courseCode}</span>{" "}
                          <span className="text-muted-foreground">
                            {row.courseTitle}
                          </span>
                        </td>
                        <td className="py-2 px-3">{row.batchName}</td>
                        <td className="py-2 px-3">{row.roomNumber}</td>
                        <td className="py-2 px-2 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              setManualQueue((p) => p.filter((_, i) => i !== idx))
                            }
                            className="text-muted-foreground hover:text-destructive"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Compact Preview of Active Saved Routine Slots */}
          <div className="bg-card border border-border rounded-xl p-5 space-y-3 ambient-shadow">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-foreground">
                {role === "ADMIN"
                  ? `Active Department Master Routine (${mySlots.length} total slots)`
                  : `Your Active Weekly Classes (${mySlots.length} slots)`}
              </h3>
              <Link
                href="/dashboard/routine"
                className="text-xs font-semibold text-primary hover:underline"
              >
                Open Official Matrix View →
              </Link>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-72 overflow-y-auto pr-1">
              {mySlots.slice(0, 18).map((s) => (
                <div
                  key={s.id}
                  className="rounded-lg border border-border/80 bg-secondary/20 px-3 py-2 text-xs flex items-start justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-foreground truncate">
                      {s.dayOfWeek} · {formatTime12h(s.startTime)}–{formatTime12h(s.endTime)}
                    </p>
                    <p className="text-[11px] font-medium text-[#0B2239] dark:text-primary truncate">
                      {s.course.code} ({s.batch.yearSemester})
                    </p>
                    <p className="text-[11px] text-muted-foreground truncate">
                      {s.room.roomNumber} · {s.teacher.name}
                    </p>
                  </div>
                  {(role === "ADMIN" || s.teacher.id === userId) && (
                    <button
                      type="button"
                      onClick={() => handleDeleteExistingSlot(s.id)}
                      className="text-muted-foreground hover:text-destructive shrink-0 mt-0.5"
                      title="Delete slot"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 2: AI ROUTINE SUMMARIZER & PDF/PHOTO UPLOADER                     */}
      {/* ===================================================================== */}
      {tab === "ai" && (
        <div className="space-y-5">
          <div className="bg-card border border-border rounded-xl p-6 ambient-shadow space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-border/80">
              <div>
                <h2 className="text-base font-semibold text-foreground">
                  AI Routine Summarizer &amp; Auto-Extractor
                </h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Upload any semester&apos;s routine PDF or photo — AI reads the
                  full RU matrix (Morning/Day/Afternoon), summarizes it, and
                  lets you import in 1 click.
                </p>
              </div>

              {aiStatus && (
                <div className="inline-flex items-center gap-2 rounded-lg border border-border bg-secondary/40 px-3 py-1.5 text-[11px] shrink-0">
                  <span
                    className={`h-2 w-2 rounded-full ${
                      aiStatus.configured ? "bg-[#137A55]" : "bg-[#C47F17]"
                    }`}
                  />
                  <span className="font-medium text-foreground">
                    {aiStatus.configured
                      ? `Live AI: ${aiStatus.provider.toUpperCase()} (${aiStatus.model})`
                      : "Demo Preview Mode (Add Gemini / OpenRouter Key in .env)"}
                  </span>
                </div>
              )}
            </div>

            <form onSubmit={handleAnalyzeRoutine} className="space-y-5">
              <div className="grid md:grid-cols-2 gap-5">
                <label className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-border hover:border-[#0B2239]/50 bg-secondary/30 p-6 text-center cursor-pointer transition">
                  <UploadCloud className="h-8 w-8 text-[#0B2239] dark:text-primary mb-2" />
                  <p className="text-sm font-semibold text-foreground">
                    Upload Routine PDF, Photo, or Screenshot
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Supports official RU PESS Class Routine PDFs, WhatsApp
                    routine photos, and exam invigilation notices
                  </p>
                  <input
                    type="file"
                    accept="image/*,.pdf"
                    className="hidden"
                    onChange={(e) => setRoutineFile(e.target.files?.[0] || null)}
                  />
                  {routineFile && (
                    <Badge variant="success" className="mt-3">
                      Selected: {routineFile.name}
                    </Badge>
                  )}
                </label>

                <div className="flex flex-col space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Or Paste Routine &amp; Daily Tasks Text
                    </label>
                    <div className="flex flex-wrap gap-1">
                      {QUICK_AI_SAMPLE_ROUTINES.map((sp, i) => (
                        <button
                          key={sp.label}
                          type="button"
                          onClick={() => setRoutineText(sp.text)}
                          className="rounded-md border border-[#0D4785]/25 bg-[#EBF3FC] dark:bg-primary/15 px-2 py-0.5 text-[10px] font-semibold text-[#0D4785] dark:text-primary hover:bg-[#0D4785] hover:text-white transition"
                        >
                          Load Sample {i + 1}
                        </button>
                      ))}
                    </div>
                  </div>
                  <textarea
                    rows={6}
                    value={routineText}
                    onChange={(e) => setRoutineText(e.target.value)}
                    placeholder={`Example:\nSUN | 10:00-11:00 | 1203: HAP | Human Anatomy | 1Y2S | Room 413 | RKR\nDUTY: INVIGILATION | 2026-12-30 10:00 | Room 413 | Hall Guard Duty`}
                    className="flex-1 w-full rounded-xl border border-border bg-background p-3 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-ring"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4 items-end pt-2 border-t border-border/70">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-muted-foreground">
                    Filter by Teacher Initials (Optional — leave blank for{" "}
                    {role === "ADMIN" ? "Full Department Routine" : "Auto-Match Your Classes"}
                    )
                  </label>
                  <Input
                    value={teacherFilter}
                    onChange={(e) => setTeacherFilter(e.target.value)}
                    placeholder="e.g., RKR, JH, HBH, MAR, RI, MAA, FRO or ALL"
                  />
                </div>

                <div className="flex flex-wrap justify-end gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setTab("manual")}
                  >
                    <PenLine className="h-3.5 w-3.5" /> Switch to Manual Entry
                  </Button>
                  <Button
                    type="submit"
                    disabled={analyzing}
                    className="bg-[#0B2239] hover:bg-[#133252] text-white"
                  >
                    {analyzing ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Sparkles className="h-4 w-4" />
                    )}
                    Summarize &amp; Extract with AI
                  </Button>
                </div>
              </div>
            </form>
          </div>

          {/* AI Executive Summary & Editable Import Table */}
          {(aiSummary ||
            extractedClasses.length > 0 ||
            extractedDuties.length > 0) && (
            <div className="bg-card border border-border rounded-xl p-6 space-y-5 ambient-shadow">
              {aiNotice && (
                <div className="rounded-lg border border-amber-200 bg-[#FEF3DC]/60 px-3.5 py-2.5 text-xs text-[#8E590B]">
                  {aiNotice}
                </div>
              )}

              {aiSummary && (
                <div className="rounded-xl bg-[#0B2239] text-white p-4 flex items-start gap-3">
                  <Sparkles className="h-5 w-5 text-amber-300 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                      AI Routine Executive Summary
                    </p>
                    <p className="text-sm mt-1 leading-relaxed">{aiSummary}</p>
                  </div>
                </div>
              )}

              {extractedClasses.length > 0 && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-foreground">
                      Extracted Weekly Routine Classes ({extractedClasses.length})
                    </h3>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        setExtractedClasses((prev) => [
                          ...prev,
                          {
                            dayOfWeek: "SUN",
                            startTime: "10:00",
                            endTime: "11:00",
                            courseCode: "3101: SN",
                            courseTitle: "Sports Nutrition",
                            roomNumber: "Room 413",
                            batchName: "3Y1S (3rd Year 1st Sem)",
                            teacherInitials: "RKR",
                          },
                        ])
                      }
                    >
                      <Plus className="h-3.5 w-3.5" /> Add Row
                    </Button>
                  </div>
                  <div className="overflow-x-auto border border-border rounded-xl">
                    <table className="w-full text-xs">
                      <thead className="bg-secondary/60 text-muted-foreground uppercase">
                        <tr>
                          <th className="py-2.5 px-2.5 text-left">Day</th>
                          <th className="py-2.5 px-2.5 text-left">Start</th>
                          <th className="py-2.5 px-2.5 text-left">End</th>
                          <th className="py-2.5 px-2.5 text-left">Course Code</th>
                          <th className="py-2.5 px-2.5 text-left">Title</th>
                          <th className="py-2.5 px-2.5 text-left">Room</th>
                          <th className="py-2.5 px-2.5 text-left">Batch</th>
                          <th className="py-2.5 px-2.5 text-left">Teacher</th>
                          <th className="py-2.5 px-2"></th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {extractedClasses.map((cls, i) => (
                          <tr key={i}>
                            <td className="p-2">
                              <select
                                value={cls.dayOfWeek}
                                onChange={(e) => {
                                  const next = [...extractedClasses];
                                  next[i] = {
                                    ...next[i],
                                    dayOfWeek: e.target
                                      .value as ExtractedClass["dayOfWeek"],
                                  };
                                  setExtractedClasses(next);
                                }}
                                className="h-8 rounded border bg-background px-1.5"
                              >
                                {RU_DAYS.map((d) => (
                                  <option key={d} value={d}>
                                    {d}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="p-2">
                              <Input
                                type="time"
                                value={cls.startTime}
                                onChange={(e) => {
                                  const next = [...extractedClasses];
                                  next[i] = {
                                    ...next[i],
                                    startTime: e.target.value,
                                  };
                                  setExtractedClasses(next);
                                }}
                                className="h-8 w-24 text-xs"
                              />
                            </td>
                            <td className="p-2">
                              <Input
                                type="time"
                                value={cls.endTime}
                                onChange={(e) => {
                                  const next = [...extractedClasses];
                                  next[i] = {
                                    ...next[i],
                                    endTime: e.target.value,
                                  };
                                  setExtractedClasses(next);
                                }}
                                className="h-8 w-24 text-xs"
                              />
                            </td>
                            <td className="p-2">
                              <Input
                                value={cls.courseCode}
                                onChange={(e) => {
                                  const next = [...extractedClasses];
                                  next[i] = {
                                    ...next[i],
                                    courseCode: e.target.value,
                                  };
                                  setExtractedClasses(next);
                                }}
                                className="h-8 w-24 text-xs font-semibold"
                              />
                            </td>
                            <td className="p-2">
                              <Input
                                value={cls.courseTitle}
                                onChange={(e) => {
                                  const next = [...extractedClasses];
                                  next[i] = {
                                    ...next[i],
                                    courseTitle: e.target.value,
                                  };
                                  setExtractedClasses(next);
                                }}
                                className="h-8 min-w-[150px] text-xs"
                              />
                            </td>
                            <td className="p-2">
                              <Input
                                value={cls.roomNumber}
                                onChange={(e) => {
                                  const next = [...extractedClasses];
                                  next[i] = {
                                    ...next[i],
                                    roomNumber: e.target.value,
                                  };
                                  setExtractedClasses(next);
                                }}
                                className="h-8 w-24 text-xs"
                              />
                            </td>
                            <td className="p-2">
                              <Input
                                value={cls.batchName}
                                onChange={(e) => {
                                  const next = [...extractedClasses];
                                  next[i] = {
                                    ...next[i],
                                    batchName: e.target.value,
                                  };
                                  setExtractedClasses(next);
                                }}
                                className="h-8 w-36 text-xs"
                              />
                            </td>
                            <td className="p-2">
                              <Input
                                value={cls.teacherInitials || ""}
                                onChange={(e) => {
                                  const next = [...extractedClasses];
                                  next[i] = {
                                    ...next[i],
                                    teacherInitials: e.target.value,
                                  };
                                  setExtractedClasses(next);
                                }}
                                placeholder="RKR"
                                className="h-8 w-16 text-xs uppercase"
                              />
                            </td>
                            <td className="p-2">
                              <button
                                onClick={() =>
                                  setExtractedClasses((p) =>
                                    p.filter((_, idx) => idx !== i)
                                  )
                                }
                                className="text-muted-foreground hover:text-destructive"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {extractedDuties.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-sm font-semibold text-foreground">
                    Extracted Seminar / Guard Duties ({extractedDuties.length})
                  </h3>
                  <div className="space-y-2">
                    {extractedDuties.map((d, i) => (
                      <div
                        key={i}
                        className="rounded-lg border border-border p-3 text-xs flex items-center justify-between gap-3"
                      >
                        <div>
                          <Badge variant="warning" className="mb-1">
                            {d.category.replace(/_/g, " ")}
                          </Badge>
                          <p className="font-semibold text-sm">{d.title}</p>
                          <p className="text-muted-foreground">
                            {d.dueDateTime} · {d.location}
                          </p>
                        </div>
                        <button
                          onClick={() =>
                            setExtractedDuties((p) =>
                              p.filter((_, idx) => idx !== i)
                            )
                          }
                          className="text-muted-foreground hover:text-destructive"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-border">
                <label className="inline-flex items-center gap-2 text-xs text-muted-foreground cursor-pointer">
                  <input
                    type="checkbox"
                    checked={replaceExisting}
                    onChange={(e) => setReplaceExisting(e.target.checked)}
                  />
                  Replace existing routine slots with this new semester routine
                </label>

                <Button
                  size="lg"
                  onClick={handleCommitRoutineImport}
                  disabled={importing}
                  className="bg-[#137A55] hover:bg-[#0f6445] text-white"
                >
                  {importing ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4" />
                  )}
                  Import All into Live Routine &amp; Dashboard
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 3: SYLLABUS CHAPTERS (MANUAL OR AI)                               */}
      {/* ===================================================================== */}
      {tab === "syllabus" && (
        <div className="bg-card border border-border rounded-xl p-6 space-y-5 ambient-shadow">
          <form onSubmit={handleAnalyzeSyllabus} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold uppercase text-muted-foreground">
                Target Course
              </label>
              <select
                value={syllabusCourseId}
                onChange={(e) => setSyllabusCourseId(e.target.value)}
                className="flex h-10 max-w-md w-full rounded-lg border border-border bg-background px-3 text-sm"
              >
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {formatCourseLabel(c.code, c.title)} ({c.batch.yearSemester})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid md:grid-cols-2 gap-4">
              <label className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-border p-6 text-center cursor-pointer bg-secondary/30">
                <FileUp className="h-7 w-7 text-primary mb-2" />
                <p className="text-sm font-semibold">
                  Upload Syllabus PDF or Photo
                </p>
                <input
                  type="file"
                  accept="image/*,.pdf"
                  className="hidden"
                  onChange={(e) => setSyllabusFile(e.target.files?.[0] || null)}
                />
                {syllabusFile && (
                  <Badge variant="success" className="mt-2">
                    {syllabusFile.name}
                  </Badge>
                )}
              </label>

              <textarea
                rows={5}
                value={syllabusText}
                onChange={(e) => setSyllabusText(e.target.value)}
                placeholder="Or paste/type course chapters manually (one chapter per line)..."
                className="w-full rounded-xl border border-border bg-background p-3 text-xs"
              />
            </div>

            <Button
              type="submit"
              disabled={analyzing}
              className="bg-[#0B2239] text-white"
            >
              {analyzing ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              Extract Chapters
            </Button>
          </form>

          {extractedTopics.length > 0 && (
            <div className="pt-4 border-t border-border space-y-3">
              <p className="text-sm font-semibold">
                Chapters Ready to Save ({extractedTopics.length})
              </p>
              <ul className="space-y-1.5 text-xs">
                {extractedTopics.map((tp, i) => (
                  <li
                    key={i}
                    className="rounded-lg border border-border px-3 py-2 flex justify-between"
                  >
                    <span>{tp}</span>
                    <button
                      onClick={() =>
                        setExtractedTopics((p) =>
                          p.filter((_, idx) => idx !== i)
                        )
                      }
                      className="text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
              <Button
                onClick={handleImportSyllabus}
                disabled={importing}
                className="bg-[#137A55] text-white"
              >
                Save Chapters to Course Syllabus Tracker
              </Button>
            </div>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 4: BULK STUDENT ROLL ROSTER UPLOAD                                */}
      {/* ===================================================================== */}
      {tab === "students" && (
        <div className="bg-card border border-border rounded-xl p-6 space-y-4 ambient-shadow max-w-2xl">
          <h2 className="text-base font-semibold">
            Bulk Import Student Roll Numbers into Batch
          </h2>
          <p className="text-xs text-muted-foreground">
            Paste Roll Number &amp; Student Name (one per line, separated by
            comma or space) so they appear immediately in Digital Attendance and
            Paper Khata AI OCR matching.
          </p>
          <form onSubmit={handleBulkImportStudents} className="space-y-4">
            <select
              value={studentBatchId}
              onChange={(e) => setStudentBatchId(e.target.value)}
              className="flex h-10 w-full rounded-lg border border-border bg-background px-3 text-sm"
            >
              {batches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>

            <textarea
              rows={6}
              value={studentListText}
              onChange={(e) => setStudentListText(e.target.value)}
              placeholder={`2210876121, Md. Ashikur Rahman\n2210876122, Mst. Nafisa Tabassum\n2210876123, Tanvir Hossain`}
              className="w-full rounded-xl border border-border bg-background p-3 text-xs font-mono"
              required
            />

            <Button
              type="submit"
              disabled={importing}
              className="bg-[#0B2239] text-white"
            >
              {importing ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Users className="h-4 w-4" />
              )}
              Import Student Roster
            </Button>
          </form>
        </div>
      )}
    </div>
  );
}

export default function RoutineAndDataHubPage() {
  return (
    <Suspense
      fallback={
        <div className="py-12 flex justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      }
    >
      <RoutineAndDataHubContent />
    </Suspense>
  );
}
