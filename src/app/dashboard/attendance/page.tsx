"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  BarChart3,
  Camera,
  Check,
  CheckCheck,
  CheckCircle2,
  FileDown,
  FileSpreadsheet,
  History,
  ImagePlus,
  Loader2,
  Save,
  Sparkles,
  UserX,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useLanguage, useToast } from "@/components/providers/app-providers";
import { exportOfficialAttendancePdf } from "@/lib/pdf-export";
import { formatCourseLabel, getDhakaNow } from "@/lib/utils";

interface StudentRow {
  id: string;
  rollNumber: string;
  name: string;
}

interface AnalyticsRow {
  studentId: string;
  rollNumber: string;
  name: string;
  attended: number;
  totalClasses: number;
  percentage: number;
  status: "COLLEGIATE" | "NON_COLLEGIATE" | "DIS_COLLEGIATE";
  marks: number;
}

interface AttendanceSessionItem {
  id: string;
  date: string;
  topic: string | null;
  sessionLabel: string;
  records: Array<{ studentId: string; isPresent: boolean }>;
}

interface ScannedKhataSession {
  date: string;
  topic: string;
  records: Array<{
    studentId: string;
    rollNumber: string;
    name: string;
    isPresent: boolean;
  }>;
}

function FastDigitalAttendanceInner() {
  const searchParams = useSearchParams();
  const initialCourseId = searchParams.get("courseId") || "";
  const initialDate = searchParams.get("date") || getDhakaNow().dateStr;
  const initialTab = searchParams.get("tab") === "scan" ? "scan" : "take";

  const { t } = useLanguage();
  const { toast } = useToast();

  const [tab, setTab] = useState<"take" | "scan" | "analytics" | "history">(
    initialTab
  );
  const [courses, setCourses] = useState<
    Array<{
      id: string;
      code: string;
      title: string;
      attendanceMaxMarks: number;
      batch: { name: string };
      teacher: { name: string };
    }>
  >([]);
  const [selectedCourseId, setSelectedCourseId] = useState(initialCourseId);

  const [date, setDate] = useState(initialDate);
  const [topic, setTopic] = useState("");
  const [editingSessionId, setEditingSessionId] = useState<string | null>(null);
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [presenceMap, setPresenceMap] = useState<Record<string, boolean>>({});
  const [tapMode, setTapMode] = useState<"TAP_ABSENT" | "TAP_PRESENT">(
    "TAP_ABSENT"
  );

  // Paper Khata Camera / Photo AI Scanner state
  const [khataFile, setKhataFile] = useState<File | null>(null);
  const [khataPreviewUrl, setKhataPreviewUrl] = useState<string | null>(null);
  const [scanningKhata, setScanningKhata] = useState(false);
  const [khataSummary, setKhataSummary] = useState("");
  const [khataNotice, setKhataNotice] = useState("");
  const [scannedSessions, setScannedSessions] = useState<ScannedKhataSession[]>(
    []
  );
  const [importingKhata, setImportingKhata] = useState(false);

  const [sessions, setSessions] = useState<AttendanceSessionItem[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsRow[]>([]);
  const [courseMeta, setCourseMeta] = useState<{
    code: string;
    title: string;
    attendanceMaxMarks: number;
    batch: { name: string };
    teacher: { name: string };
  } | null>(null);
  const [summary, setSummary] = useState({
    totalClasses: 0,
    totalStudents: 0,
    collegiateCount: 0,
    nonCollegiateCount: 0,
    disCollegiateCount: 0,
    averagePercentage: 100,
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch("/api/courses?mine=true")
      .then((r) => r.json())
      .then((d) => {
        if (d.ok && Array.isArray(d.courses)) {
          setCourses(d.courses);
          if (d.courses.length === 0) {
            setLoading(false);
          } else {
            setSelectedCourseId((prev) => prev || d.courses[0].id);
          }
        } else {
          setLoading(false);
        }
      })
      .catch(() => setLoading(false));
  }, []);

  const loadCourseAttendance = useCallback(async (cId: string) => {
    if (!cId) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/attendance?courseId=${cId}`);
      const data = await res.json();
      if (data.ok) {
        setCourseMeta(data.course);
        setStudents(data.students || []);
        setSessions(data.sessions || []);
        setAnalytics(data.analytics || []);
        setSummary(data.summary);

        const initialMap: Record<string, boolean> = {};
        for (const st of data.students || []) {
          initialMap[st.id] = true;
        }
        setPresenceMap(initialMap);
        setEditingSessionId(null);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (selectedCourseId) {
      loadCourseAttendance(selectedCourseId);
    }
  }, [selectedCourseId, loadCourseAttendance]);

  function toggleStudent(studentId: string) {
    setPresenceMap((prev) => ({
      ...prev,
      [studentId]: !prev[studentId],
    }));
  }

  function applyBulkPresence(present: boolean) {
    const next: Record<string, boolean> = {};
    for (const st of students) next[st.id] = present;
    setPresenceMap(next);
  }

  async function handleSaveAttendance() {
    if (!selectedCourseId || students.length === 0) return;
    setSaving(true);
    try {
      const records = students.map((st) => ({
        studentId: st.id,
        isPresent: Boolean(presenceMap[st.id]),
      }));
      const res = await fetch("/api/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: editingSessionId,
          courseId: selectedCourseId,
          date,
          topic,
          sessionLabel: editingSessionId ? "Updated Lecture" : "Lecture",
          records,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        toast({
          title: "Failed to Save Attendance",
          description: data.error || "Try again",
          variant: "error",
        });
        setSaving(false);
        return;
      }

      const presentCount = records.filter((r) => r.isPresent).length;
      toast({
        title: "Attendance Recorded!",
        description: `Present: ${presentCount} • Absent: ${
          records.length - presentCount
        }.`,
        variant: "success",
      });
      setTopic("");
      setEditingSessionId(null);
      await loadCourseAttendance(selectedCourseId);
      setTab("analytics");
    } catch {
      toast({
        title: "Network Error",
        description: "Unable to save attendance right now.",
        variant: "error",
      });
    } finally {
      setSaving(false);
    }
  }

  // Revoke object URL on change or unmount to avoid memory leaks
  useEffect(() => {
    return () => {
      if (khataPreviewUrl) URL.revokeObjectURL(khataPreviewUrl);
    };
  }, [khataPreviewUrl]);

  // Handle Camera / File Selection for Paper Khata Scanner
  function handlePickKhataFile(file: File | null) {
    setKhataFile(file);
    setKhataPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return file && file.type.startsWith("image/")
        ? URL.createObjectURL(file)
        : null;
    });
  }

  async function handleScanPaperKhata() {
    if (!selectedCourseId || !khataFile) {
      toast({
        title: "Capture or Upload a Register Photo First",
        variant: "error",
      });
      return;
    }

    setScanningKhata(true);
    setKhataNotice("");
    try {
      const fd = new FormData();
      fd.append("courseId", selectedCourseId);
      fd.append("file", khataFile);

      const res = await fetch("/api/ai/scan-attendance", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        toast({
          title: "Scan Failed",
          description: data.error || "Could not read paper register",
          variant: "error",
        });
        setScanningKhata(false);
        return;
      }

      setKhataSummary(data.summary || "");
      setScannedSessions(data.sessions || []);
      if (data.notice) setKhataNotice(data.notice);

      toast({
        title: `Khata Scanned (${data.sessions?.length || 0} Class Dates)!`,
        description: "Verify any tick below, then click Save to Attendance Chart.",
        variant: "success",
      });
    } catch {
      toast({
        title: "Network Error",
        description: "Unable to scan paper register right now.",
        variant: "error",
      });
    } finally {
      setScanningKhata(false);
    }
  }

  async function handleSaveScannedKhata() {
    if (!selectedCourseId || scannedSessions.length === 0) return;
    setImportingKhata(true);
    try {
      let savedCount = 0;
      const failedSessions: ScannedKhataSession[] = [];
      for (const sess of scannedSessions) {
        const res = await fetch("/api/attendance", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            courseId: selectedCourseId,
            date: sess.date,
            topic: sess.topic || "Scanned Paper Khata",
            sessionLabel: "Khata AI Scan",
            records: sess.records.map((r) => ({
              studentId: r.studentId,
              isPresent: r.isPresent,
            })),
          }),
        });
        if (res.ok) {
          savedCount++;
        } else {
          failedSessions.push(sess);
        }
      }

      if (savedCount === 0) {
        toast({
          title: "Save Failed",
          description: "Could not save scanned attendance sessions. Please check dates and try again.",
          variant: "error",
        });
        return;
      }

      if (failedSessions.length > 0) {
        toast({
          title: `Partially Saved (${savedCount}/${scannedSessions.length})`,
          description: `${failedSessions.length} session(s) could not be saved and remain listed for retry.`,
          variant: "urgent",
        });
        setScannedSessions(failedSessions);
        await loadCourseAttendance(selectedCourseId);
        return;
      }

      toast({
        title: `${savedCount} Scanned Session(s) Saved to Chart!`,
        description:
          "All Collegiate / Non-Collegiate percentages & RU marks have been updated.",
        variant: "success",
      });
      setScannedSessions([]);
      setKhataFile(null);
      setKhataPreviewUrl(null);
      await loadCourseAttendance(selectedCourseId);
      setTab("analytics");
    } catch {
      toast({
        title: "Network Error",
        description: "Unable to save scanned attendance right now.",
        variant: "error",
      });
    } finally {
      setImportingKhata(false);
    }
  }

  async function updateMaxMarksFormula(newMax: number) {
    if (!selectedCourseId) return;
    try {
      const res = await fetch("/api/courses", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          courseId: selectedCourseId,
          attendanceMaxMarks: newMax,
        }),
      });
      if (res.ok) {
        toast({
          title: `Attendance Marks Set to Out of ${newMax}`,
          variant: "success",
        });
        loadCourseAttendance(selectedCourseId);
      } else {
        const err = await res.json().catch(() => ({}));
        toast({
          title: "Update Failed",
          description: err.error || "Could not update marks formula.",
          variant: "error",
        });
      }
    } catch {
      toast({
        title: "Network Error",
        description: "Unable to update marks formula right now.",
        variant: "error",
      });
    }
  }

  const presentTotal = students.filter((s) => presenceMap[s.id]).length;
  const absentTotal = students.length - presentTotal;
  const totalStudentsSafe = Math.max(1, summary.totalStudents);

  return (
    <div className="space-y-6">
      {/* Header & Exports */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-semibold tracking-tight">
            {t(
              "Attendance & Paper Khata AI Scanner",
              "অ্যাটেনডেন্স ও হাজিরা খাতা AI স্ক্যানার"
            )}
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Take 30-second digital attendance OR snap a photo of your paper
            attendance khata to auto-calculate RU percentages.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={!courseMeta || analytics.length === 0}
            onClick={() =>
              courseMeta &&
              exportOfficialAttendancePdf({
                courseCode: courseMeta.code,
                courseTitle: courseMeta.title,
                batchName: courseMeta.batch.name,
                teacherName: courseMeta.teacher.name,
                attendanceMaxMarks: courseMeta.attendanceMaxMarks,
                totalClasses: summary.totalClasses,
                summary,
                rows: analytics,
              })
            }
          >
            <FileDown className="h-4 w-4 text-red-600" />
            Official RU PDF
          </Button>
          {selectedCourseId && (
            <Button asChild variant="outline" size="sm">
              <a
                href={`/api/export/excel?type=attendance&courseId=${selectedCourseId}`}
                download
              >
                <FileSpreadsheet className="h-4 w-4 text-[#137A55]" />
                Export Excel (.xlsx)
              </a>
            </Button>
          )}
        </div>
      </div>

      {/* Course Selector + 4 Tabs */}
      <div className="bg-card border border-border rounded-xl p-4 flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-3 ambient-shadow">
        <select
          value={selectedCourseId}
          onChange={(e) => setSelectedCourseId(e.target.value)}
          className="flex h-10 xl:max-w-md w-full rounded-lg border border-border bg-background px-3 text-sm font-medium"
        >
          {courses.map((c) => (
            <option key={c.id} value={c.id}>
              {formatCourseLabel(c.code, c.title)} ({c.batch.name})
            </option>
          ))}
        </select>

        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant={tab === "take" ? "default" : "outline"}
            className={tab === "take" ? "bg-[#0B2239] text-white" : ""}
            onClick={() => setTab("take")}
          >
            Fast Tap Roll
          </Button>
          <Button
            size="sm"
            variant={tab === "scan" ? "default" : "outline"}
            className={tab === "scan" ? "bg-[#0B2239] text-white" : ""}
            onClick={() => setTab("scan")}
          >
            <Camera className="h-3.5 w-3.5" />
            Scan Paper Khata (AI)
          </Button>
          <Button
            size="sm"
            variant={tab === "analytics" ? "default" : "outline"}
            className={tab === "analytics" ? "bg-[#0B2239] text-white" : ""}
            onClick={() => setTab("analytics")}
          >
            <BarChart3 className="h-3.5 w-3.5" />
            Chart &amp; RU %
          </Button>
          <Button
            size="sm"
            variant={tab === "history" ? "default" : "outline"}
            className={tab === "history" ? "bg-[#0B2239] text-white" : ""}
            onClick={() => setTab("history")}
          >
            <History className="h-3.5 w-3.5" />
            History ({sessions.length})
          </Button>
        </div>
      </div>

      {/* NEW TAB: CAMERA / PHOTO PAPER KHATA AI SCANNER */}
      {tab === "scan" && (
        <div className="space-y-5">
          <div className="bg-card border border-border rounded-xl p-6 space-y-5 ambient-shadow">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-border/70">
              <div>
                <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
                  <Sparkles className="h-5 w-5 text-[#C47F17]" />
                  Paper Attendance Khata OCR Scanner (Single Day or Full Month)
                </h2>
                <p className="text-xs text-muted-foreground mt-1">
                  Prefer taking attendance in your paper khata? Snap a clear
                  photo of the page — AI reads every student&apos;s P/A ticks
                  and updates your digital Collegiate chart automatically.
                </p>
              </div>
            </div>

            <div className="grid md:grid-cols-2 gap-5 items-center">
              <div className="space-y-3">
                {/* Direct Smartphone Camera Trigger */}
                <label className="flex items-center justify-center gap-2.5 w-full h-12 rounded-xl bg-[#0B2239] hover:bg-[#133252] text-white text-sm font-semibold cursor-pointer transition">
                  <Camera className="h-4 w-4" />
                  <span>Open Camera &amp; Snap Khata Page</span>
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="hidden"
                    onChange={(e) =>
                      handlePickKhataFile(e.target.files?.[0] || null)
                    }
                  />
                </label>

                {/* Or Upload Photo / PDF from Gallery or PC */}
                <label className="flex items-center justify-center gap-2.5 w-full h-12 rounded-xl border border-border bg-secondary/40 hover:bg-secondary text-foreground text-sm font-medium cursor-pointer transition">
                  <ImagePlus className="h-4 w-4 text-primary" />
                  <span>Upload Khata Photo or PDF from Device</span>
                  <input
                    type="file"
                    accept="image/*,.pdf"
                    className="hidden"
                    onChange={(e) =>
                      handlePickKhataFile(e.target.files?.[0] || null)
                    }
                  />
                </label>

                {khataFile && (
                  <div className="flex items-center justify-between rounded-lg border border-border px-3.5 py-2.5 text-xs bg-background">
                    <span className="font-medium truncate">{khataFile.name}</span>
                    <Button
                      size="sm"
                      onClick={handleScanPaperKhata}
                      disabled={scanningKhata}
                      className="bg-[#137A55] hover:bg-[#0f6445] text-white"
                    >
                      {scanningKhata ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Sparkles className="h-4 w-4" />
                      )}
                      Scan &amp; Summarize Khata
                    </Button>
                  </div>
                )}
              </div>

              {/* Photo Preview Box */}
              <div className="rounded-xl border border-dashed border-border bg-secondary/20 min-h-[160px] flex items-center justify-center overflow-hidden p-3">
                {khataPreviewUrl ? (
                  <img
                    src={khataPreviewUrl}
                    alt="Attendance Khata Preview"
                    className="max-h-56 rounded-lg object-contain"
                  />
                ) : (
                  <p className="text-xs text-muted-foreground text-center max-w-xs">
                    Tips for crisp AI accuracy: lay the paper attendance khata
                    flat in good lighting so Roll Numbers and date columns are
                    clearly visible.
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Scanned Khata Preview & Verification Matrix */}
          {scannedSessions.length > 0 && (
            <div className="bg-card border border-border rounded-xl p-6 space-y-5 ambient-shadow">
              {khataNotice && (
                <div className="rounded-lg border border-amber-200 bg-[#FEF3DC]/60 px-3.5 py-2.5 text-xs text-[#8E590B]">
                  {khataNotice}
                </div>
              )}

              <div className="rounded-xl bg-[#0B2239] text-white p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                    AI Khata Extraction Summary
                  </p>
                  <p className="text-sm mt-1">{khataSummary}</p>
                </div>
                <Button
                  onClick={handleSaveScannedKhata}
                  disabled={importingKhata}
                  className="bg-[#137A55] hover:bg-[#0f6445] text-white shrink-0"
                >
                  {importingKhata ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4" />
                  )}
                  Save {scannedSessions.length} Date(s) to Chart
                </Button>
              </div>

              <div className="space-y-4">
                {scannedSessions.map((sess, sIdx) => {
                  const pCnt = sess.records.filter((r) => r.isPresent).length;
                  return (
                    <div
                      key={sIdx}
                      className="rounded-xl border border-border p-4 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Input
                            type="date"
                            value={sess.date}
                            onChange={(e) => {
                              const next = [...scannedSessions];
                              next[sIdx] = { ...next[sIdx], date: e.target.value };
                              setScannedSessions(next);
                            }}
                            className="h-8 w-36 text-xs font-semibold tabular-nums"
                          />
                          <span className="text-xs text-muted-foreground">
                            {sess.topic}
                          </span>
                        </div>
                        <Badge variant="success">
                          Present: {pCnt} / {sess.records.length}
                        </Badge>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-2">
                        {sess.records.map((rec, rIdx) => (
                          <button
                            key={rec.studentId}
                            type="button"
                            onClick={() => {
                              const next = [...scannedSessions];
                              const recs = [...next[sIdx].records];
                              recs[rIdx] = {
                                ...recs[rIdx],
                                isPresent: !recs[rIdx].isPresent,
                              };
                              next[sIdx] = { ...next[sIdx], records: recs };
                              setScannedSessions(next);
                            }}
                            className={`rounded-lg border px-2.5 py-2 text-left text-xs transition ${
                              rec.isPresent
                                ? "border-[#137A55]/40 bg-[#E6F6EE]/70 text-[#0B3B28] dark:bg-emerald-950/50 dark:text-emerald-200 dark:border-emerald-700/60"
                                : "border-[#E14B4B]/50 bg-red-50 text-red-900 dark:bg-red-950/50 dark:text-red-200 dark:border-red-800/60"
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-mono font-bold">
                                {rec.rollNumber.slice(-4)}
                              </span>
                              <span className="font-bold">
                                {rec.isPresent ? "P" : "A"}
                              </span>
                            </div>
                            <p className="truncate text-[11px] opacity-85 mt-0.5">
                              {rec.name}
                            </p>
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 1: FAST DIGITAL TAP-ABSENT ROLL GRID */}
      {tab === "take" && (
        <div className="space-y-4">
          <Card>
            <CardContent className="p-4 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
              <div className="sm:col-span-3 space-y-1">
                <label className="text-xs font-semibold text-muted-foreground">
                  Class Date
                </label>
                <Input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
              </div>
              <div className="sm:col-span-5 space-y-1">
                <label className="text-xs font-semibold text-muted-foreground">
                  Lecture Topic (Optional)
                </label>
                <Input
                  placeholder="e.g. Projectile Motion & Long Jump Analysis"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                />
              </div>
              <div className="sm:col-span-4 flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="flex-1"
                  onClick={() => {
                    if (tapMode === "TAP_ABSENT") {
                      setTapMode("TAP_PRESENT");
                      applyBulkPresence(false);
                    } else {
                      setTapMode("TAP_ABSENT");
                      applyBulkPresence(true);
                    }
                  }}
                >
                  {tapMode === "TAP_ABSENT" ? (
                    <>
                      <UserX className="h-3.5 w-3.5 text-red-600" />
                      Tap Absent
                    </>
                  ) : (
                    <>
                      <CheckCheck className="h-3.5 w-3.5 text-[#137A55]" />
                      Tap Present
                    </>
                  )}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => applyBulkPresence(true)}
                >
                  All Present
                </Button>
              </div>
            </CardContent>
          </Card>

          <div className="sticky top-16 z-20 rounded-xl border border-border bg-card/95 backdrop-blur p-3.5 ambient-shadow flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 text-sm font-semibold tabular-nums">
              <Badge variant="success" className="text-xs px-3 py-1">
                Present: {presentTotal}
              </Badge>
              <Badge variant="destructive" className="text-xs px-3 py-1">
                Absent: {absentTotal}
              </Badge>
            </div>

            <Button
              onClick={handleSaveAttendance}
              disabled={saving || loading}
              className="bg-[#0B2239] text-white"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              {editingSessionId ? "Update Attendance" : "Save Attendance"}
            </Button>
          </div>

          {loading ? (
            <div className="py-12 flex justify-center">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5">
              {students.map((st) => {
                const isPresent = Boolean(presenceMap[st.id]);
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => toggleStudent(st.id)}
                    className={`select-none rounded-xl border p-3 text-left transition active:scale-[0.98] ${
                      isPresent
                        ? "border-[#137A55]/40 bg-[#E6F6EE]/70 text-[#0B3B28] dark:bg-emerald-950/40 dark:text-emerald-100"
                        : "border-[#E14B4B] bg-red-50/90 text-red-950 dark:bg-red-950/60 dark:text-red-100"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-mono font-bold text-sm tabular-nums">
                        {st.rollNumber.slice(-4)}
                      </span>
                      <span
                        className={`flex h-5 w-5 items-center justify-center rounded-full text-white ${
                          isPresent ? "bg-[#137A55]" : "bg-[#E14B4B]"
                        }`}
                      >
                        {isPresent ? (
                          <Check className="h-3 w-3" />
                        ) : (
                          <X className="h-3 w-3" />
                        )}
                      </span>
                    </div>
                    <p className="text-[11px] font-mono opacity-70 tabular-nums">
                      {st.rollNumber}
                    </p>
                    <p className="text-xs font-semibold truncate mt-1">
                      {st.name}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: VISUAL ATTENDANCE DISTRIBUTION CHART & RU COMPLIANCE ANALYTICS */}
      {tab === "analytics" && (
        <div className="space-y-5">
          {/* Visual Distribution Chart Bar */}
          <div className="bg-card border border-border rounded-xl p-6 space-y-4 ambient-shadow">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-foreground">
                  Attendance Compliance Distribution Chart ({summary.totalClasses}{" "}
                  Classes Held)
                </h2>
                <p className="text-xs text-muted-foreground">
                  Average batch attendance:{" "}
                  <strong className="text-foreground tabular-nums">
                    {summary.averagePercentage}%
                  </strong>
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant={
                    courseMeta?.attendanceMaxMarks === 10 ? "default" : "outline"
                  }
                  className={
                    courseMeta?.attendanceMaxMarks === 10
                      ? "bg-[#0B2239] text-white h-7 text-xs"
                      : "h-7 text-xs"
                  }
                  onClick={() => updateMaxMarksFormula(10)}
                >
                  Out of 10 Marks
                </Button>
                <Button
                  size="sm"
                  variant={
                    courseMeta?.attendanceMaxMarks === 5 ? "default" : "outline"
                  }
                  className={
                    courseMeta?.attendanceMaxMarks === 5
                      ? "bg-[#0B2239] text-white h-7 text-xs"
                      : "h-7 text-xs"
                  }
                  onClick={() => updateMaxMarksFormula(5)}
                >
                  Out of 5 Marks
                </Button>
              </div>
            </div>

            {/* Stacked Visual Proportion Bar */}
            <div className="w-full h-4 rounded-full bg-secondary overflow-hidden flex">
              <div
                className="bg-[#137A55] h-full transition-all"
                style={{
                  width: `${(summary.collegiateCount / totalStudentsSafe) * 100}%`,
                }}
                title={`Collegiate: ${summary.collegiateCount}`}
              />
              <div
                className="bg-[#C47F17] h-full transition-all"
                style={{
                  width: `${
                    (summary.nonCollegiateCount / totalStudentsSafe) * 100
                  }%`,
                }}
                title={`Non-Collegiate: ${summary.nonCollegiateCount}`}
              />
              <div
                className="bg-[#E14B4B] h-full transition-all"
                style={{
                  width: `${
                    (summary.disCollegiateCount / totalStudentsSafe) * 100
                  }%`,
                }}
                title={`Dis-Collegiate: ${summary.disCollegiateCount}`}
              />
            </div>

            <div className="grid grid-cols-3 gap-3 text-xs pt-1">
              <div className="rounded-lg bg-[#E6F6EE]/70 dark:bg-emerald-950/40 p-3">
                <p className="font-semibold text-[#137A55]">
                  Collegiate (&ge; 75%)
                </p>
                <p className="text-xl font-bold text-foreground tabular-nums mt-0.5">
                  {summary.collegiateCount} Students
                </p>
              </div>
              <div className="rounded-lg bg-[#FEF3DC]/70 dark:bg-amber-950/40 p-3">
                <p className="font-semibold text-[#C47F17]">
                  Non-Collegiate (60–74.9%)
                </p>
                <p className="text-xl font-bold text-foreground tabular-nums mt-0.5">
                  {summary.nonCollegiateCount} Students
                </p>
              </div>
              <div className="rounded-lg bg-red-50 dark:bg-red-950/40 p-3">
                <p className="font-semibold text-[#E14B4B]">
                  Dis-Collegiate (&lt; 60%)
                </p>
                <p className="text-xl font-bold text-foreground tabular-nums mt-0.5">
                  {summary.disCollegiateCount} Students
                </p>
              </div>
            </div>
          </div>

          <Card>
            <CardContent className="p-4 overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="border-b text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    <th className="py-3 px-3">Roll Number</th>
                    <th className="py-3 px-3">Student Name</th>
                    <th className="py-3 px-3 text-center">Attended</th>
                    <th className="py-3 px-3 w-44">Visual %</th>
                    <th className="py-3 px-3 text-center">RU Status</th>
                    <th className="py-3 px-3 text-center">
                      Marks (/{courseMeta?.attendanceMaxMarks ?? 10})
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {analytics.map((row) => (
                    <tr key={row.studentId} className="hover:bg-secondary/40">
                      <td className="py-2.5 px-3 font-mono text-xs font-semibold tabular-nums">
                        {row.rollNumber}
                      </td>
                      <td className="py-2.5 px-3 font-medium">{row.name}</td>
                      <td className="py-2.5 px-3 text-center tabular-nums">
                        {row.attended} / {row.totalClasses}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-2 rounded-full bg-secondary overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                row.status === "COLLEGIATE"
                                  ? "bg-[#137A55]"
                                  : row.status === "NON_COLLEGIATE"
                                  ? "bg-[#C47F17]"
                                  : "bg-[#E14B4B]"
                              }`}
                              style={{ width: `${Math.min(100, row.percentage)}%` }}
                            />
                          </div>
                          <span className="text-xs font-semibold tabular-nums w-11 text-right">
                            {row.percentage.toFixed(0)}%
                          </span>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        {row.status === "COLLEGIATE" ? (
                          <Badge variant="success">Collegiate</Badge>
                        ) : row.status === "NON_COLLEGIATE" ? (
                          <Badge variant="warning">Non-Collegiate</Badge>
                        ) : (
                          <Badge variant="destructive">Dis-Collegiate</Badge>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-center font-bold text-foreground tabular-nums">
                        {row.marks}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </div>
      )}

      {/* TAB 4: HISTORICAL SESSIONS */}
      {tab === "history" && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Recorded Attendance Sessions</CardTitle>
            <CardDescription>
              Load any saved date to review or edit student attendance.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {sessions.map((sess) => {
              const pCount = sess.records.filter((r) => r.isPresent).length;
              return (
                <div
                  key={sess.id}
                  className="rounded-xl border border-border p-3.5 flex flex-wrap items-center justify-between gap-3 text-sm"
                >
                  <div>
                    <p className="font-semibold tabular-nums">
                      {sess.date.slice(0, 10)} — {sess.sessionLabel}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {sess.topic || "Regular lecture"} · Present:{" "}
                      <strong className="text-[#137A55]">{pCount}</strong> /{" "}
                      {sess.records.length}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      const map: Record<string, boolean> = {};
                      for (const r of sess.records) map[r.studentId] = r.isPresent;
                      setPresenceMap(map);
                      setDate(sess.date.slice(0, 10));
                      setTopic(sess.topic || "");
                      setEditingSessionId(sess.id);
                      setTab("take");
                    }}
                  >
                    Load &amp; Edit
                  </Button>
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

export default function FastDigitalAttendancePage() {
  return (
    <Suspense
      fallback={
        <div className="py-16 flex justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      }
    >
      <FastDigitalAttendanceInner />
    </Suspense>
  );
}
