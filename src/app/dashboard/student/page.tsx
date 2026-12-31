"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Download,
  FileText,
  FlaskConical,
  GraduationCap,
  Loader2,
  MapPin,
  Sparkles,
  UserCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface StudentOverviewData {
  todayCode: string;
  todayDate: string;
  user: {
    id: string;
    name: string;
    phone: string;
    role: string;
    rollNumber: string | null;
    batchName: string | null;
    session: string | null;
    yearSemester: string | null;
  };
  studentMatched: boolean;
  routineSlots: Array<{
    id: string;
    dayOfWeek: string;
    startTime: string;
    endTime: string;
    course: { code: string; title: string };
    room: { roomNumber: string };
    teacher: { name: string; designation: string | null };
  }>;
  scheduleChanges: Array<{
    id: string;
    type: string;
    targetDate: string;
    newStartTime: string | null;
    newEndTime: string | null;
    reason: string | null;
    lessonTopic?: string | null;
    course: { code: string; title: string };
    room: { roomNumber: string } | null;
    teacher: { name: string };
  }>;
  materials: Array<{
    id: string;
    title: string;
    topic: string | null;
    fileType: string;
    pdfFileUrl: string | null;
    originalFileUrl: string;
    createdAt: string;
    course: { code: string; title: string };
    teacher: { name: string };
  }>;
  attendanceSummary: Array<{
    courseId: string;
    courseCode: string;
    courseTitle: string;
    teacherName: string;
    totalClasses: number;
    attended: number;
    percentage: number;
    status: "COLLEGIATE" | "NON_COLLEGIATE" | "DIS_COLLEGIATE" | "NO_CLASSES";
    attendanceMarks: number;
    attendanceMaxMarks: number;
    syllabusPercent: number;
    syllabusTotal: number;
    syllabusCompleted: number;
  }>;
  incourseMarks: Array<{
    assessmentId: string;
    courseCode: string;
    courseTitle: string;
    title: string;
    type: string;
    maxMarks: number;
    examDate: string | null;
    marksObtained: number | null;
    remarks: string | null;
  }>;
}

const DAYS = ["SUN", "MON", "TUE", "WED", "THU"];

export default function StudentPortalPage() {
  const [data, setData] = useState<StudentOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeDay, setActiveDay] = useState<string>("SUN");
  const [activeTab, setActiveTab] = useState<"routine" | "attendance" | "slides" | "research">("routine");

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch("/api/student/overview", { cache: "no-store" });
        const json = (await res.json()) as StudentOverviewData & { ok?: boolean };
        if (json.ok) {
          setData(json);
          if (DAYS.includes(json.todayCode)) {
            setActiveDay(json.todayCode);
          }
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[50vh] gap-2 text-muted-foreground">
        <Loader2 className="h-5 w-5 animate-spin text-[#0D4785]" />
        <span className="text-sm font-medium">Loading Student Portal...</span>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="p-6 text-center text-sm text-muted-foreground">
        Unable to load student portal data.
      </div>
    );
  }

  const todaySlots = data.routineSlots.filter((s) => s.dayOfWeek === data.todayCode);
  const daySlots = data.routineSlots.filter((s) => s.dayOfWeek === activeDay);
  const avgAttendance =
    data.attendanceSummary.filter((a) => a.totalClasses > 0).length > 0
      ? Math.round(
          data.attendanceSummary
            .filter((a) => a.totalClasses > 0)
            .reduce((sum, a) => sum + a.percentage, 0) /
            data.attendanceSummary.filter((a) => a.totalClasses > 0).length
        )
      : null;

  return (
    <div className="space-y-6">
        {/* Student Header Banner */}
        <div className="rounded-2xl bg-gradient-to-r from-[#0D4785] to-[#082E59] text-white p-5 sm:p-6 shadow-md flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#F4C327]">
              <GraduationCap className="h-4 w-4" />
              <span>RU PESS Student Portal · {data.user.batchName || "Unassigned Batch"}</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold">{data.user.name}</h1>
            <p className="text-xs sm:text-sm text-blue-100/85">
              Roll: <strong className="text-white">{data.user.rollNumber || "Not Linked"}</strong> ·{" "}
              Session: {data.user.session || "N/A"} · Today: {data.todayCode} ({data.todayDate})
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link href="/dashboard/research-surveys">
              <Button className="rounded-full bg-[#F4C327] hover:bg-[#e5b51f] text-[#002244] font-semibold text-xs h-9 px-4 gap-1.5">
                <FlaskConical className="h-3.5 w-3.5" />
                <span>Thesis Data Collection Hub</span>
              </Button>
            </Link>
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="rounded-xl border bg-card p-4 shadow-xs">
            <p className="text-xs text-muted-foreground">Today&apos;s Classes</p>
            <p className="text-2xl font-bold text-[#0D4785] mt-1">{todaySlots.length}</p>
            <p className="text-[11px] text-muted-foreground mt-0.5">{data.todayCode} Schedule</p>
          </div>
          <div className="rounded-xl border bg-card p-4 shadow-xs">
            <p className="text-xs text-muted-foreground">Avg. Attendance</p>
            <p className="text-2xl font-bold text-emerald-600 mt-1">
              {avgAttendance !== null ? `${avgAttendance}%` : "—"}
            </p>
            <p className="text-[11px] text-muted-foreground mt-0.5">RU Collegiate ≥ 75%</p>
          </div>
          <div className="rounded-xl border bg-card p-4 shadow-xs">
            <p className="text-xs text-muted-foreground">Slides &amp; PDFs</p>
            <p className="text-2xl font-bold text-[#0D4785] mt-1">{data.materials.length}</p>
            <p className="text-[11px] text-muted-foreground mt-0.5">Available for Batch</p>
          </div>
          <div className="rounded-xl border bg-card p-4 shadow-xs">
            <p className="text-xs text-muted-foreground">Schedule Updates</p>
            <p className="text-2xl font-bold text-amber-600 mt-1">{data.scheduleChanges.length}</p>
            <p className="text-[11px] text-muted-foreground mt-0.5">Cancel / Reschedule / Extra</p>
          </div>
        </div>

        {!data.studentMatched && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-950/30 p-4 flex items-start gap-3 text-xs sm:text-sm text-amber-900 dark:text-amber-200">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-600" />
            <div>
              <strong>Roll Number Not Linked Yet:</strong> Your account does not yet match an
              enrolled roll number in your batch roster ({data.user.rollNumber || "none"}). Ask
              your Batch CR or Department Admin to verify your exact Roll Number so your personal
              attendance &amp; incourse marks appear automatically.
            </div>
          </div>
        )}

        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 w-full gap-1.5 p-1 rounded-xl bg-muted">
            {[
              { id: "routine", label: "Class Routine", icon: CalendarClock },
              { id: "attendance", label: "Attendance & Marks", icon: UserCheck },
              { id: "slides", label: "Slides & PDFs", icon: BookOpen },
              { id: "research", label: "Thesis Research", icon: FlaskConical },
            ].map((t) => {
              const Icon = t.icon;
              const isAct = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id as typeof activeTab)}
                  className={`flex items-center justify-center gap-1.5 rounded-lg text-xs font-semibold py-2 px-3 transition-all ${
                    isAct
                      ? "bg-background text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          {/* TAB 1: ROUTINE & SCHEDULE UPDATES */}
          {activeTab === "routine" && <div className="space-y-4">
            {data.scheduleChanges.length > 0 && (
              <div className="rounded-xl border bg-card p-4 space-y-2.5">
                <h2 className="text-sm font-bold text-[#0D4785]">
                  Recent Schedule Updates &amp; Extra Classes
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {data.scheduleChanges.map((sc) => (
                    <div
                      key={sc.id}
                      className="rounded-lg border p-3 text-xs flex items-start justify-between gap-2 bg-muted/30"
                    >
                      <div>
                        <Badge
                          variant={sc.type === "CANCEL" ? "destructive" : "default"}
                          className="text-[10px] mb-1"
                        >
                          {sc.type}
                        </Badge>
                        <p className="font-semibold">
                          {sc.course.code} — {sc.course.title}
                        </p>
                        <p className="text-muted-foreground mt-0.5">
                          {sc.newStartTime ? `${sc.newStartTime}–${sc.newEndTime} · ` : ""}
                          {sc.room?.roomNumber || "TBA"} · {sc.reason || "Department Notice"}
                        </p>
                        {sc.lessonTopic && (
                          <p className="text-[11px] font-medium text-[#0D4785] dark:text-sky-300 mt-1">
                            📖 Tomorrow&apos;s Topic: {sc.lessonTopic}
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="rounded-xl border bg-card p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold">Weekly Batch Timetable</h2>
                <div className="flex flex-wrap gap-1.5">
                  {DAYS.map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setActiveDay(d)}
                      className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors ${
                        activeDay === d
                          ? "bg-[#0D4785] text-white"
                          : "bg-muted text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              </div>

              {daySlots.length === 0 ? (
                <p className="text-xs text-muted-foreground py-6 text-center">
                  No classes scheduled for {activeDay}.
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {daySlots.map((slot) => (
                    <div
                      key={slot.id}
                      className="rounded-xl border p-3.5 flex items-start justify-between gap-3 hover:border-[#0D4785]/40 transition-colors"
                    >
                      <div className="space-y-1">
                        <span className="text-[11px] font-bold text-[#0D4785]">
                          {slot.startTime} – {slot.endTime}
                        </span>
                        <p className="text-sm font-bold">
                          {slot.course.code} — {slot.course.title}
                        </p>
                        <p className="text-xs text-muted-foreground">{slot.teacher.name}</p>
                      </div>
                      <Badge variant="outline" className="text-[11px] shrink-0 gap-1">
                        <MapPin className="h-3 w-3" />
                        {slot.room.roomNumber}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>}

          {/* TAB 2: PERSONAL ATTENDANCE, SYLLABUS & INCOURSE MARKS */}
          {activeTab === "attendance" && <div className="space-y-4">
            <div className="rounded-xl border bg-card p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold flex items-center gap-2">
                  <ClipboardCheck className="h-4 w-4 text-[#0D4785]" />
                  <span>My Course-Wise Attendance &amp; RU Collegiate Status</span>
                </h2>
                <span className="text-[11px] text-muted-foreground">
                  Private to Roll {data.user.rollNumber || "—"}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {data.attendanceSummary.map((item) => (
                  <div key={item.courseId} className="rounded-xl border p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold text-[#0D4785]">{item.courseCode}</p>
                        <p className="text-sm font-semibold">{item.courseTitle}</p>
                        <p className="text-[11px] text-muted-foreground">{item.teacherName}</p>
                      </div>
                      <Badge
                        className={
                          item.status === "COLLEGIATE"
                            ? "bg-emerald-600 text-white"
                            : item.status === "NON_COLLEGIATE"
                            ? "bg-amber-500 text-white"
                            : item.status === "DIS_COLLEGIATE"
                            ? "bg-red-600 text-white"
                            : "bg-slate-200 text-slate-700"
                        }
                      >
                        {item.status === "NO_CLASSES"
                          ? "No Classes Yet"
                          : item.status.replace("_", "-")}
                      </Badge>
                    </div>

                    <div className="flex items-center justify-between text-xs pt-1">
                      <span>
                        Attended: <strong>{item.attended}</strong> / {item.totalClasses} (
                        <strong>{item.percentage}%</strong>)
                      </span>
                      <span>
                        Marks: <strong>{item.attendanceMarks}</strong>/{item.attendanceMaxMarks}
                      </span>
                    </div>

                    <div className="pt-1">
                      <div className="flex justify-between text-[11px] text-muted-foreground mb-1">
                        <span>Syllabus Covered</span>
                        <span>
                          {item.syllabusCompleted}/{item.syllabusTotal} topics ({item.syllabusPercent}%)
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                        <div
                          className="h-full bg-[#0D4785]"
                          style={{ width: `${item.syllabusPercent}%` }}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border bg-card p-4 space-y-3">
              <h2 className="text-sm font-bold">My Incourse &amp; Tutorial Marks</h2>
              {data.incourseMarks.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No incourse or tutorial assessments published yet for your batch.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                  {data.incourseMarks.map((m) => (
                    <div key={m.assessmentId} className="rounded-lg border p-3 text-xs space-y-1">
                      <p className="font-bold text-[#0D4785]">{m.courseCode}</p>
                      <p className="font-semibold">{m.title}</p>
                      <p className="text-muted-foreground">{m.type}</p>
                      <p className="pt-1 text-sm font-bold">
                        {m.marksObtained !== null
                          ? `${m.marksObtained} / ${m.maxMarks}`
                          : `Pending (Max ${m.maxMarks})`}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>}

          {/* TAB 3: SLIDE & PDF HUB */}
          {activeTab === "slides" && <div className="space-y-4">
            <div className="rounded-xl border bg-card p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold flex items-center gap-2">
                  <FileText className="h-4 w-4 text-[#0D4785]" />
                  <span>Lecture Slides &amp; Auto-Converted PDFs</span>
                </h2>
                <Link href="/dashboard/materials">
                  <Button variant="outline" size="sm" className="text-xs h-8">
                    Open Full Slide Hub
                  </Button>
                </Link>
              </div>

              {data.materials.length === 0 ? (
                <p className="text-xs text-muted-foreground py-6 text-center">
                  No slides uploaded for your batch yet.
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {data.materials.map((mat) => (
                    <div
                      key={mat.id}
                      className="rounded-xl border p-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-[11px] font-bold text-[#0D4785]">
                          {mat.course.code}
                        </p>
                        <p className="text-sm font-semibold truncate">{mat.title}</p>
                        <p className="text-[11px] text-muted-foreground">
                          {mat.teacher.name} · {mat.fileType.toUpperCase()}
                        </p>
                      </div>
                      <a
                        href={mat.pdfFileUrl || mat.originalFileUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <Button size="sm" className="h-8 text-xs gap-1.5 bg-[#0D4785]">
                          <Download className="h-3.5 w-3.5" />
                          <span>PDF</span>
                        </Button>
                      </a>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>}

          {/* TAB 4: THESIS & RESEARCH DATA COLLECTION BRIDGE */}
          {activeTab === "research" && <div className="space-y-4">
            <div className="rounded-xl border bg-card p-6 text-center space-y-3">
              <div className="h-12 w-12 rounded-full bg-[#0D4785]/10 text-[#0D4785] mx-auto flex items-center justify-center">
                <Sparkles className="h-6 w-6" />
              </div>
              <h2 className="text-lg font-bold">
                Thesis Research &amp; Junior Data Collection Hub
              </h2>
              <p className="text-xs sm:text-sm text-muted-foreground max-w-xl mx-auto">
                Are you conducting a 4th Year or M.Sc. Thesis? Publish a structured
                survey to collect data from junior batches (1Y2S–3Y1S) with consent
                and export to Excel/CSV — or participate in active department studies!
              </p>
              <Link href="/dashboard/research-surveys" className="inline-block">
                <Button className="rounded-full bg-[#0D4785] hover:bg-[#082E59] text-xs px-6 h-10 gap-2">
                  <FlaskConical className="h-4 w-4" />
                  <span>Open Research Data Hub</span>
                </Button>
              </Link>
            </div>
          </div>}
        </div>
    </div>
  );
}
