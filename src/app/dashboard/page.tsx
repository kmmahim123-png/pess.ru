"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowUpRight,
  Calendar,
  Camera,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileText,
  GraduationCap,
  Loader2,
  MapPin,
  MessageSquareText,
  Pencil,
  Plus,
  Shield,
  Sparkles,
  Trash2,
  UserCheck,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DAY_LABELS,
  formatCourseLabel,
  formatTime12h,
  getDhakaNow,
  shiftDateStr,
  timeToMinutes,
} from "@/lib/utils";
import { useLanguage, useToast } from "@/components/providers/app-providers";
import {
  ScheduleChangeModal,
  type ScheduleModalSeed,
} from "@/components/routine/schedule-change-modal";
import {
  QuickSmsModal,
  type QuickSmsSeed,
} from "@/components/routine/quick-sms-modal";
import { CrContactButtons } from "@/components/routine/cr-contact-buttons";
import { PendingApprovalsBanner } from "@/components/schedule/pending-approvals-banner";

interface LatestMaterialRef {
  id: string;
  title: string;
  originalFileName: string;
  pdfFileUrl: string | null;
  originalFileUrl: string;
}

interface CrContact {
  id: string;
  name: string;
  phone: string;
}

interface TimelineClass {
  id: string;
  routineSlotId: string | null;
  scheduleChangeId: string | null;
  courseId: string;
  courseCode: string;
  courseTitle: string;
  batchId: string;
  batchName: string;
  teacherId: string;
  teacherName: string;
  roomId: string | null;
  roomNumber: string;
  startTime: string;
  endTime: string;
  liveStatus: "UPCOMING" | "ONGOING" | "COMPLETED" | "CANCELLED" | "MOVED";
  scheduleType: "REGULAR" | "EXTRA" | "RESCHEDULED" | "CANCELLED" | "MOVED";
  reason: string | null;
  crAcknowledgedAt: string | null;
  acknowledgedByName: string | null;
  latestMaterial?: LatestMaterialRef | null;
  batchCrs?: CrContact[];
}

interface UpcomingAssessmentItem {
  id: string;
  title: string;
  type: string;
  maxMarks: number;
  examDate: string | null;
  course: {
    id: string;
    code: string;
    title: string;
    batch: { name: string; yearSemester?: string };
  };
  _count?: { marks: number };
}

interface WeekSummaryItem {
  dateStr: string;
  dayOfWeek: string;
  label: string;
  classCount: number;
}

interface DashboardResponse {
  ok: boolean;
  user: { name: string; designation: string | null; role: string };
  dhakaTime: { dateStr: string; timeStr: string; minutesSinceMidnight: number };
  selectedDate: string;
  dayOfWeek: string;
  isWeekend: boolean;
  timeline: TimelineClass[];
  nextClass: TimelineClass | null;
  weekSummary?: WeekSummaryItem[];
  upcomingAssessments?: UpcomingAssessmentItem[];
  upcomingDuties: Array<{
    id: string;
    category: string;
    title: string;
    dueDateTime: string;
    location: string | null;
  }>;
  recentNotices: Array<{
    id: string;
    type: string;
    targetDate: string;
    reason: string | null;
    crAcknowledgedAt: string | null;
    acknowledgedByName: string | null;
    createdAt: string;
    course: { code: string; title: string };
    batch: { name: string };
    room: { roomNumber: string } | null;
  }>;
  openIssues: Array<{
    id: string;
    category: string;
    description: string;
    room: { roomNumber: string };
    reportedBy: { name: string };
  }>;
  courseSyllabusProgress: Array<{
    courseId: string;
    code: string;
    title: string;
    batchName: string;
    completedTopics: number;
    totalTopics: number;
    percentage: number;
  }>;
  attendanceHealth: {
    collegiatePct: number;
    collegiateCount: number;
    nonCollegiateCount: number;
    disCollegiateCount: number;
    analyzedCount: number;
  };
  stats: {
    todayClassesCount: number;
    coursesCount: number;
    studentsCount: number;
    pendingDutiesCount: number;
    guardDutiesCount: number;
    overallSyllabusPct: number;
  };
}

const CALENDAR_HOURS = [
  { hour: 7, label: "07:00 AM", rangeStart: "07:00", rangeEnd: "10:00", note: "Morning Practical" },
  { hour: 10, label: "10:00 AM", rangeStart: "10:00", rangeEnd: "11:00" },
  { hour: 11, label: "11:00 AM", rangeStart: "11:00", rangeEnd: "12:00" },
  { hour: 12, label: "12:00 PM", rangeStart: "12:00", rangeEnd: "13:00" },
  { hour: 13, label: "01:00 PM", rangeStart: "13:00", rangeEnd: "14:00", isBreak: true },
  { hour: 14, label: "02:00 PM", rangeStart: "14:00", rangeEnd: "15:00" },
  { hour: 15, label: "03:00 PM", rangeStart: "15:00", rangeEnd: "16:00" },
  { hour: 16, label: "04:00 PM", rangeStart: "16:00", rangeEnd: "18:00" },
];

function getGreeting(mins: number) {
  if (mins < 12 * 60) return "Good Morning";
  if (mins < 17 * 60) return "Good Afternoon";
  return "Good Evening";
}

function formatDurationLabel(start: string, end: string): string {
  const diff = Math.max(0, timeToMinutes(end) - timeToMinutes(start));
  if (diff === 0) return "—";
  if (diff % 60 === 0) {
    const hrs = diff / 60;
    return `${hrs} ${hrs === 1 ? "hr" : "hrs"}`;
  }
  if (diff > 60) {
    return `${(diff / 60).toFixed(1)} hrs`;
  }
  return `${diff} min`;
}

function getStatusPillStyle(status: string): { label: string; className: string } {
  switch (status) {
    case "ONGOING":
      return {
        label: "Ongoing",
        className: "bg-[#22A06B] text-white",
      };
    case "CANCELLED":
      return {
        label: "Cancelled",
        className: "bg-[#F45B7A] text-white",
      };
    case "COMPLETED":
      return {
        label: "Completed",
        className: "bg-[#F5A623] text-white",
      };
    default:
      return {
        label: "Upcoming",
        className: "bg-[#00B4D8] text-white",
      };
  }
}

function buildFallbackWeekStrip(anchorDateStr: string): WeekSummaryItem[] {
  const d = new Date(`${anchorDateStr}T00:00:00Z`);
  const dow = d.getUTCDay(); // 0=SUN..6=SAT
  const sundayStr = shiftDateStr(anchorDateStr, -dow);
  const days = ["SUN", "MON", "TUE", "WED", "THU"];
  return days.map((code, idx) => {
    const dateStr = shiftDateStr(sundayStr, idx);
    return {
      dateStr,
      dayOfWeek: code,
      label: DAY_LABELS[code]?.short || code,
      classCount: 0,
    };
  });
}

export default function ExecutiveAcademicDashboardPage() {
  const router = useRouter();
  const { t } = useLanguage();
  const { toast } = useToast();

  const [selectedDate, setSelectedDate] = useState("");
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [courses, setCourses] = useState<
    Array<{ id: string; code: string; title: string; batch: { name: string } }>
  >([]);

  const [modalOpen, setModalOpen] = useState(false);
  const [modalSeed, setModalSeed] = useState<ScheduleModalSeed | null>(null);

  const [smsOpen, setSmsOpen] = useState(false);
  const [smsSeed, setSmsSeed] = useState<QuickSmsSeed | null>(null);

  const [batchFilter, setBatchFilter] = useState<string>("ALL");
  const [countdownBadge, setCountdownBadge] = useState("");
  const [liveMins, setLiveMins] = useState(9 * 60);
  const [liveClockLabel, setLiveClockLabel] = useState("");

  const loadDashboard = useCallback(
    async (dateParam?: string) => {
      setLoading(true);
      try {
        const url = dateParam
          ? `/api/dashboard?date=${encodeURIComponent(dateParam)}`
          : "/api/dashboard";
        const [dashRes, coursesRes, meRes] = await Promise.all([
          fetch(url),
          fetch("/api/courses?mine=true"),
          fetch("/api/auth/me"),
        ]);
        const meJson = await meRes.json();
        if (meJson.ok && meJson.user?.role === "CR") {
          router.replace("/dashboard/cr");
          return;
        }
        const dashJson: DashboardResponse = await dashRes.json();
        const coursesJson = await coursesRes.json();

        if (dashJson.ok) {
          setData(dashJson);
          if (!dateParam) setSelectedDate(dashJson.selectedDate);
        }
        if (coursesJson.ok) {
          setCourses(coursesJson.courses || []);
        }
      } catch {
        toast({
          title: "Offline Mode",
          description: "Showing latest cached schedule.",
        });
      } finally {
        setLoading(false);
      }
    },
    [router, toast]
  );

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  // Live Dhaka Clock + Next Class Countdown
  useEffect(() => {
    const tick = () => {
      const now = new Date();
      const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Dhaka",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }).formatToParts(now);
      const h = Number(parts.find((p) => p.type === "hour")?.value || 0) % 24;
      const m = Number(parts.find((p) => p.type === "minute")?.value || 0);
      const curMins = h * 60 + m;
      setLiveMins(curMins);
      setLiveClockLabel(
        formatTime12h(
          `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`
        )
      );

      if (data?.nextClass) {
        const diff = timeToMinutes(data.nextClass.startTime) - curMins;
        if (diff <= 0) {
          setCountdownBadge("Starting now");
        } else if (diff < 60) {
          setCountdownBadge(`Next in ${diff}m`);
        } else {
          const hrs = Math.floor(diff / 60);
          const rem = diff % 60;
          setCountdownBadge(`Next in ${hrs}h ${rem}m`);
        }
      } else {
        setCountdownBadge("");
      }
    };
    tick();
    const timer = setInterval(tick, 15000);
    return () => clearInterval(timer);
  }, [data?.nextClass]);

  function handleSelectDate(nextDate: string) {
    if (!nextDate) return;
    setBatchFilter("ALL");
    setSelectedDate(nextDate);
    loadDashboard(nextDate);
  }

  function openQuickSms(cls: TimelineClass) {
    setSmsSeed({
      courseId: cls.courseId,
      courseCode: cls.courseCode,
      courseTitle: cls.courseTitle,
      batchId: cls.batchId,
      batchName: cls.batchName,
      roomNumber: cls.roomNumber,
      startTime: cls.startTime,
      endTime: cls.endTime,
      dateLabel: data?.selectedDate || selectedDate,
      batchCrs: cls.batchCrs || [],
    });
    setSmsOpen(true);
  }

  function openScheduleAction(
    cls: TimelineClass,
    mode: "RESCHEDULE" | "CANCEL"
  ) {
    const activeDate = data?.selectedDate || selectedDate || getDhakaNow().dateStr;
    setModalSeed({
      mode,
      routineSlotId: cls.routineSlotId,
      courseId: cls.courseId,
      courseCode: cls.courseCode,
      originalDate: activeDate,
      targetDate: activeDate,
      startTime: cls.startTime,
      endTime: cls.endTime,
      roomId: cls.roomId,
    });
    setModalOpen(true);
  }

  async function resolveIssue(issueId: string) {
    try {
      const res = await fetch("/api/issues", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: issueId, status: "RESOLVED" }),
      });
      if (res.ok) {
        toast({ title: "Classroom issue marked resolved", variant: "success" });
        loadDashboard(selectedDate);
      } else {
        const err = await res.json().catch(() => ({}));
        toast({
          title: "Could Not Resolve Issue",
          description: err.error || "Please try again.",
          variant: "error",
        });
      }
    } catch {
      toast({
        title: "Network Error",
        description: "Unable to update classroom issue right now.",
        variant: "error",
      });
    }
  }

  const activeDateStr =
    selectedDate || data?.selectedDate || data?.dhakaTime.dateStr || getDhakaNow().dateStr;

  const weekStrip = useMemo(() => {
    if (data?.weekSummary && data.weekSummary.length > 0) {
      return data.weekSummary;
    }
    return buildFallbackWeekStrip(activeDateStr);
  }, [data?.weekSummary, activeDateStr]);

  const syllabusPct = data?.stats.overallSyllabusPct ?? 0;
  const ringCircumference = 2 * Math.PI * 19; // r=19
  const ringOffset = ringCircumference * (1 - syllabusPct / 100);

  const formattedHeaderDate = data
    ? new Date(`${data.selectedDate}T00:00:00Z`).toLocaleDateString("en-GB", {
        weekday: "long",
        day: "numeric",
        month: "short",
        timeZone: "UTC",
      })
    : "";

  const nextGuardDuty = data?.upcomingDuties.find(
    (d) => d.category === "INVIGILATION" || d.category === "EXAM_COMMITTEE"
  );

  const allActiveTimelineItems = (data?.timeline || []).filter(
    (c) => c.liveStatus !== "MOVED"
  );
  const uniqueTimelineBatches = Array.from(
    new Set(allActiveTimelineItems.map((c) => c.batchName))
  );
  const activeTimelineItems =
    batchFilter === "ALL"
      ? allActiveTimelineItems
      : allActiveTimelineItems.filter((c) => c.batchName === batchFilter);

  const isTodaySelected = data?.selectedDate === data?.dhakaTime.dateStr;
  const isReviewAttendance = Boolean(
    data &&
      data.attendanceHealth.analyzedCount > 0 &&
      data.attendanceHealth.collegiatePct < 75
  );

  const upcomingAssessments = data?.upcomingAssessments || [];

  return (
    <div className="space-y-6 min-w-0">
      <PendingApprovalsBanner />
      {/* ===================================================================== */}
      {/* FLOATING CARD 1: INTERACTIVE DAILY & WEEKLY CALENDAR + KPI SUMMARY    */}
      {/* ===================================================================== */}
      <section className="bg-card rounded-2xl border border-border/70 floating-card p-4 sm:p-6 space-y-5 min-w-0">
        {/* Greeting + Quick Action Buttons */}
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 pb-4 border-b border-border/70">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#0D4785] dark:text-foreground leading-tight">
                {data
                  ? `${getGreeting(liveMins)}, ${data.user.name}`
                  : t("Today Overview", "আজকের ড্যাশবোর্ড")}
              </h1>
              {liveClockLabel && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#EBF3FC] dark:bg-primary/15 text-[#0D4785] dark:text-primary text-[11px] font-semibold tabular-nums">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#F45B7A] animate-pulse" />
                  {liveClockLabel}
                </span>
              )}
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground mt-1">
              {formattedHeaderDate
                ? `${formattedHeaderDate} · Dept. of Physical Education & Sports Science, RU`
                : "Department of Physical Education & Sports Science · University of Rajshahi"}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              asChild
              size="sm"
              className="bg-[#0D4785] hover:bg-[#093566] text-white rounded-lg h-9 px-3.5 text-xs font-semibold"
            >
              <Link href="/dashboard/teachers">
                <Users className="h-3.5 w-3.5" />
                {t("Faculty Routines", "স্যারদের রুটিন")}
              </Link>
            </Button>

            <Button
              asChild
              size="sm"
              variant="outline"
              className="rounded-lg h-9 px-3 text-xs font-semibold"
            >
              <Link href="/dashboard/import">
                <Sparkles className="h-3.5 w-3.5 text-[#0D4785] dark:text-primary" />
                {t("Add / AI Routine", "রুটিন যোগ / AI")}
              </Link>
            </Button>

            <Button
              asChild
              size="sm"
              variant="outline"
              className="rounded-lg h-9 px-3 text-xs font-semibold"
            >
              <Link href="/dashboard/attendance?tab=scan">
                <Camera className="h-3.5 w-3.5 text-[#0D4785] dark:text-primary" />
                {t("Scan Khata AI", "খাতা স্ক্যান")}
              </Link>
            </Button>

            <Button
              size="sm"
              variant="outline"
              className="rounded-lg h-9 px-3 text-xs font-semibold border-[#0D4785]/30 text-[#0D4785] dark:text-primary"
              onClick={() => {
                setModalSeed({
                  mode: "EXTRA",
                  targetDate: activeDateStr,
                  courseId: courses[0]?.id,
                });
                setModalOpen(true);
              }}
            >
              <Plus className="h-3.5 w-3.5" />
              Extra Class
            </Button>
          </div>
        </div>

        {/* Compact 4-Metric Executive Summary Strip */}
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
          {/* KPI 1: Today's Lectures */}
          <div className="rounded-xl border border-border/80 bg-[#F8FAFD] dark:bg-secondary/35 p-3.5 flex flex-col justify-between">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[11px] font-semibold text-muted-foreground">
                {t("Today's Lectures", "আজকের লেকচার")}
              </span>
              <GraduationCap className="h-4 w-4 text-[#0D4785] dark:text-primary shrink-0" />
            </div>
            <div className="mt-2.5 flex items-baseline justify-between gap-1.5 flex-wrap">
              <span className="text-lg sm:text-xl font-bold text-foreground tabular-nums">
                {data?.stats.todayClassesCount ?? 0}{" "}
                <span className="text-xs font-semibold text-muted-foreground">
                  {(data?.stats.todayClassesCount ?? 0) === 1
                    ? "Class"
                    : "Classes"}
                </span>
              </span>
              {countdownBadge ? (
                <span className="px-2 py-0.5 rounded-full bg-[#00B4D8]/15 text-[#007799] dark:text-cyan-300 text-[10px] font-bold tabular-nums whitespace-nowrap">
                  {countdownBadge}
                </span>
              ) : (
                <span className="text-[11px] font-medium text-muted-foreground">
                  {DAY_LABELS[data?.dayOfWeek || "SUN"]?.short || ""}
                </span>
              )}
            </div>
          </div>

          {/* KPI 2: Exam / Hall Guard Duties */}
          <div className="rounded-xl border border-border/80 bg-[#F8FAFD] dark:bg-secondary/35 p-3.5 flex flex-col justify-between">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[11px] font-semibold text-muted-foreground">
                {t("Guard Duties", "গার্ড দায়িত্ব")}
              </span>
              <Shield className="h-4 w-4 text-[#F5A623] shrink-0" />
            </div>
            <div className="mt-2.5 flex items-baseline justify-between gap-1.5 flex-wrap">
              <span className="text-lg sm:text-xl font-bold text-foreground tabular-nums">
                {data?.stats.guardDutiesCount ?? 0}{" "}
                <span className="text-xs font-semibold text-muted-foreground">
                  Guard
                </span>
              </span>
              {nextGuardDuty ? (
                <span className="px-2 py-0.5 rounded-full bg-[#FEF3DC] text-[#8E590B] dark:bg-amber-950/60 dark:text-amber-300 text-[10px] font-bold truncate max-w-[110px]">
                  {nextGuardDuty.location || "Scheduled"}
                </span>
              ) : (
                <span className="text-[10px] text-muted-foreground">
                  {data && data.stats.pendingDutiesCount > 0
                    ? `${data.stats.pendingDutiesCount} pending`
                    : "All clear"}
                </span>
              )}
            </div>
          </div>

          {/* KPI 3: Syllabus Coverage Ring */}
          <div className="rounded-xl border border-border/80 bg-[#F8FAFD] dark:bg-secondary/35 p-3.5 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <span className="text-[11px] font-semibold text-muted-foreground block">
                {t("Syllabus Coverage", "সিলেবাস কভারেজ")}
              </span>
              <span className="text-lg sm:text-xl font-bold text-foreground tabular-nums mt-2 block">
                {syllabusPct}%
              </span>
            </div>
            <div className="relative w-12 h-12 flex items-center justify-center shrink-0">
              <svg className="w-12 h-12 -rotate-90" viewBox="0 0 48 48">
                <circle
                  cx="24"
                  cy="24"
                  r="19"
                  fill="none"
                  stroke="currentColor"
                  className="text-border"
                  strokeWidth="4.5"
                />
                <circle
                  cx="24"
                  cy="24"
                  r="19"
                  fill="none"
                  stroke="#0D4785"
                  className="dark:stroke-primary transition-all duration-500"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                  strokeLinecap="round"
                  strokeWidth="4.5"
                />
              </svg>
              <span className="absolute text-[10px] font-bold text-foreground tabular-nums">
                {syllabusPct}%
              </span>
            </div>
          </div>

          {/* KPI 4: Batch Attendance Health */}
          <div className="rounded-xl border border-border/80 bg-[#F8FAFD] dark:bg-secondary/35 p-3.5 flex flex-col justify-between">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[11px] font-semibold text-muted-foreground">
                {t("Attendance Health", "অ্যাটেনডেন্স")}
              </span>
              <span
                className={`h-2.5 w-2.5 rounded-full shrink-0 ${
                  isReviewAttendance ? "bg-[#F5A623]" : "bg-[#22A06B]"
                }`}
              />
            </div>
            <div className="mt-2.5 flex items-baseline justify-between gap-1.5 flex-wrap">
              <span className="text-lg sm:text-xl font-bold text-foreground tabular-nums">
                {data?.attendanceHealth.collegiatePct ?? 0}%
              </span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                  isReviewAttendance
                    ? "bg-[#FEF3DC] text-[#8E590B] dark:bg-amber-950/60 dark:text-amber-300"
                    : "bg-[#E6F6EE] text-[#137A55] dark:bg-emerald-950/60 dark:text-emerald-300"
                }`}
              >
                {data && data.attendanceHealth.collegiatePct >= 75
                  ? "Healthy"
                  : isReviewAttendance
                  ? "Review"
                  : "Ready"}
              </span>
            </div>
          </div>
        </div>

        {/* Mini Sun–Thu Week Strip + Date Switcher */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-[#0D4785] dark:text-foreground">
                {t("Schedule Calendar", "ক্লাস ক্যালেন্ডার")}
              </h2>
              <span className="text-xs text-muted-foreground hidden sm:inline">
                (07:00 AM – 05:00 PM · Tap any class to SMS CR or Take Attendance)
              </span>
            </div>

            <div className="flex items-center gap-2">
              <div className="flex items-center rounded-lg border border-border bg-background p-0.5">
                <button
                  type="button"
                  onClick={() =>
                    handleSelectDate(shiftDateStr(activeDateStr, -1))
                  }
                  className="p-1.5 hover:bg-secondary rounded-md text-muted-foreground"
                  title="Previous day"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                <Input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => handleSelectDate(e.target.value)}
                  className="h-7 w-32 border-0 bg-transparent text-xs px-1.5 focus-visible:ring-0 tabular-nums"
                />
                <button
                  type="button"
                  onClick={() =>
                    handleSelectDate(shiftDateStr(activeDateStr, 1))
                  }
                  className="p-1.5 hover:bg-secondary rounded-md text-muted-foreground"
                  title="Next day"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
              <Button asChild size="sm" variant="ghost" className="h-8 text-xs text-[#0D4785] dark:text-primary font-semibold hidden sm:inline-flex">
                <Link href="/dashboard/routine">
                  Full Week Calendar <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </Button>
            </div>
          </div>

          {/* Clickable Sun–Thu Week Strip */}
          <div className="grid grid-cols-5 gap-1.5 sm:gap-2.5">
            {weekStrip.map((dayItem) => {
              const isSelected = dayItem.dateStr === activeDateStr;
              const isToday = dayItem.dateStr === data?.dhakaTime.dateStr;
              const dayNum = dayItem.dateStr.slice(8, 10);
              return (
                <button
                  key={dayItem.dateStr}
                  type="button"
                  onClick={() => handleSelectDate(dayItem.dateStr)}
                  className={`rounded-xl border px-2 py-2.5 text-center transition-all flex flex-col items-center gap-0.5 ${
                    isSelected
                      ? "bg-[#0D4785] text-white border-[#0D4785] shadow-sm"
                      : "bg-[#F8FAFD] dark:bg-secondary/35 border-border/80 hover:border-[#0D4785]/40 text-foreground"
                  }`}
                >
                  <span
                    className={`text-[10px] font-bold uppercase tracking-wider ${
                      isSelected ? "text-white/80" : "text-muted-foreground"
                    }`}
                  >
                    {dayItem.dayOfWeek}
                  </span>
                  <span className="text-base sm:text-lg font-extrabold tabular-nums leading-tight">
                    {dayNum}
                  </span>
                  <span
                    className={`mt-0.5 inline-flex items-center px-1.5 py-0.5 rounded-full text-[9px] sm:text-[10px] font-semibold whitespace-nowrap ${
                      isSelected
                        ? "bg-white/20 text-white"
                        : dayItem.classCount > 0
                        ? "bg-[#EBF3FC] dark:bg-primary/20 text-[#0D4785] dark:text-primary"
                        : "bg-secondary text-muted-foreground"
                    }`}
                  >
                    {dayItem.classCount}{" "}
                    <span className="hidden sm:inline ml-0.5">
                      {dayItem.classCount === 1 ? "class" : "classes"}
                    </span>
                  </span>
                  {isToday && (
                    <span
                      className={`h-1 w-1 rounded-full mt-0.5 ${
                        isSelected ? "bg-[#00B4D8]" : "bg-[#F45B7A]"
                      }`}
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Batch Filter Pills (for Admin / multi-batch teachers) */}
        {uniqueTimelineBatches.length > 1 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setBatchFilter("ALL")}
              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition ${
                batchFilter === "ALL"
                  ? "bg-[#0D4785] text-white border-[#0D4785]"
                  : "bg-secondary/60 text-muted-foreground border-border hover:text-foreground"
              }`}
            >
              All Batches ({allActiveTimelineItems.length})
            </button>
            {uniqueTimelineBatches.map((bn) => (
              <button
                key={bn}
                type="button"
                onClick={() => setBatchFilter(bn)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition ${
                  batchFilter === bn
                    ? "bg-[#0D4785] text-white border-[#0D4785]"
                    : "bg-secondary/60 text-muted-foreground border-border hover:text-foreground"
                }`}
              >
                {bn.split(" ")[0]}
              </button>
            ))}
          </div>
        )}

        {/* INTERACTIVE HOURLY CALENDAR GRID (07:00 AM – 05:00 PM) */}
        {loading ? (
          <div className="py-12 flex justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-[#0D4785] dark:text-primary" />
          </div>
        ) : activeTimelineItems.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border bg-secondary/25 p-8 text-center space-y-3">
            <Calendar className="h-8 w-8 mx-auto text-[#0D4785]/60 dark:text-primary/60" />
            <div>
              <p className="font-semibold text-sm text-foreground">
                {data?.isWeekend
                  ? "Rajshahi University Weekend (Friday / Saturday)"
                  : data?.stats.coursesCount === 0
                  ? "Your routine is empty — upload your schedule in 10 seconds"
                  : `No classes scheduled for ${formattedHeaderDate}`}
              </p>
              <p className="text-xs text-muted-foreground mt-1 max-w-md mx-auto">
                Tap any day in the Sun–Thu strip above, schedule an Extra Class,
                or import classes via Routine Upload.
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              <Button asChild size="sm" className="bg-[#0D4785] text-white">
                <Link href="/dashboard/import">
                  <Sparkles className="h-3.5 w-3.5" />
                  Upload Routine
                </Link>
              </Button>
              <Button asChild size="sm" variant="outline">
                <Link href="/dashboard/routine">Open Week Calendar</Link>
              </Button>
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-border/80 overflow-hidden divide-y divide-border/70">
            {CALENDAR_HOURS.map((slotRow) => {
              const rowEvents = activeTimelineItems.filter((cls) => {
                const startM = timeToMinutes(cls.startTime);
                const rs = timeToMinutes(slotRow.rangeStart);
                const re = timeToMinutes(slotRow.rangeEnd);
                return startM >= rs && startM < re;
              });

              const isCurrentHour =
                isTodaySelected &&
                liveMins >= timeToMinutes(slotRow.rangeStart) &&
                liveMins < timeToMinutes(slotRow.rangeEnd);

              if (slotRow.isBreak) {
                return (
                  <div
                    key={slotRow.hour}
                    className="relative flex items-center bg-amber-50/75 dark:bg-amber-950/25 px-3 py-2.5 gap-3"
                  >
                    <div className="w-16 sm:w-20 shrink-0 text-[11px] font-bold text-[#8E590B] dark:text-amber-300 tabular-nums">
                      01:00 PM
                    </div>
                    <div className="flex-1 flex items-center justify-between gap-2 text-xs font-semibold text-[#8E590B] dark:text-amber-300">
                      <span>Lunch &amp; Prayer Break (01:00 – 02:00 PM)</span>
                      {isCurrentHour && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#F45B7A]">
                          <span className="h-2 w-2 rounded-full bg-[#F45B7A] animate-pulse" />
                          Now
                        </span>
                      )}
                    </div>
                  </div>
                );
              }

              return (
                <div
                  key={slotRow.hour}
                  className={`relative flex flex-col sm:flex-row sm:items-stretch gap-2 sm:gap-3 px-3 py-2.5 transition-colors ${
                    isCurrentHour
                      ? "bg-[#EBF3FC]/55 dark:bg-primary/10"
                      : "bg-card"
                  }`}
                >
                  {/* Live Coral-Red Current-Time Line */}
                  {isCurrentHour && (
                    <div className="absolute left-0 right-0 top-0 h-[2px] bg-[#F45B7A] z-10 pointer-events-none" />
                  )}

                  {/* Hour Gutter */}
                  <div className="w-full sm:w-20 shrink-0 flex sm:flex-col items-center sm:items-start justify-between sm:justify-start pt-0.5">
                    <span
                      className={`text-xs font-bold tabular-nums ${
                        isCurrentHour
                          ? "text-[#F45B7A]"
                          : "text-muted-foreground"
                      }`}
                    >
                      {slotRow.label}
                    </span>
                    {slotRow.note && (
                      <span className="text-[10px] text-muted-foreground/80">
                        {slotRow.note}
                      </span>
                    )}
                    {isCurrentHour && (
                      <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-[#F45B7A] text-white sm:mt-1">
                        Now
                      </span>
                    )}
                  </div>

                  {/* Floating Event Cards for this Hour */}
                  <div className="flex-1 min-w-0">
                    {rowEvents.length === 0 ? (
                      <div className="h-7 flex items-center text-[11px] text-muted-foreground/45 italic">
                        Free slot
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                        {rowEvents.map((cls) => {
                          const pill = getStatusPillStyle(cls.liveStatus);
                          const accentBorder =
                            cls.liveStatus === "CANCELLED"
                              ? "border-l-[#F45B7A] bg-rose-50/60 dark:bg-rose-950/25 opacity-80"
                              : cls.scheduleType === "EXTRA"
                              ? "border-l-[#F5A623] bg-amber-50/40 dark:bg-amber-950/20"
                              : cls.liveStatus === "ONGOING"
                              ? "border-l-[#22A06B] bg-emerald-50/50 dark:bg-emerald-950/25"
                              : "border-l-[#0D4785] bg-[#F8FAFD] dark:bg-secondary/45";

                          return (
                            <div
                              key={cls.id}
                              className={`rounded-xl border border-border/80 border-l-4 p-3 flex flex-col justify-between gap-2 transition hover:shadow-sm ${accentBorder}`}
                            >
                              <div className="space-y-1 min-w-0">
                                <div className="flex flex-wrap items-center justify-between gap-1.5">
                                  <span className="text-[11px] font-bold text-[#0D4785] dark:text-primary tabular-nums whitespace-nowrap inline-flex items-center gap-1">
                                    <Clock className="h-3 w-3 shrink-0" />
                                    {formatTime12h(cls.startTime)} –{" "}
                                    {formatTime12h(cls.endTime)}
                                  </span>
                                  <div className="flex items-center gap-1">
                                    {cls.scheduleType === "EXTRA" && (
                                      <span className="px-1.5 py-0.5 rounded-full bg-[#FEF3DC] text-[#8E590B] text-[9px] font-bold uppercase">
                                        Extra
                                      </span>
                                    )}
                                    <span
                                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${pill.className}`}
                                    >
                                      {pill.label}
                                    </span>
                                  </div>
                                </div>

                                <p
                                  className={`text-sm font-bold text-foreground leading-snug ${
                                    cls.liveStatus === "CANCELLED"
                                      ? "line-through opacity-70"
                                      : ""
                                  }`}
                                >
                                  {formatCourseLabel(
                                    cls.courseCode,
                                    cls.courseTitle
                                  )}
                                </p>

                                <p className="text-[11px] text-muted-foreground flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                  <span className="inline-flex items-center gap-1 font-semibold text-foreground/85">
                                    <MapPin className="h-3 w-3 text-[#22A06B]" />
                                    {cls.roomNumber}
                                  </span>
                                  <span>· {cls.batchName}</span>
                                </p>
                              </div>

                              {/* 1st: Normal Call CR | 2nd: WhatsApp CR | SMS | Attendance | Move */}
                              <div className="space-y-1.5 pt-1.5 border-t border-border/60">
                                {cls.batchCrs && cls.batchCrs.length > 0 && (
                                  <CrContactButtons
                                    crs={cls.batchCrs}
                                    variant="pill"
                                    showInfo
                                    whatsappMessage={`Assalamu Alaikum, regarding ${cls.courseCode} (${cls.batchName}) class at ${formatTime12h(
                                      cls.startTime
                                    )} in ${cls.roomNumber}.`}
                                  />
                                )}
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => openQuickSms(cls)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FEF3DC] hover:bg-[#F5A623] text-[#8E590B] hover:text-white dark:bg-amber-950/60 dark:text-amber-300 dark:hover:bg-amber-600 dark:hover:text-white text-[11px] font-bold transition"
                                  >
                                    <MessageSquareText className="h-3 w-3" />
                                    Send SMS
                                  </button>

                                  {cls.liveStatus !== "CANCELLED" && (
                                    <>
                                      <Link
                                        href={`/dashboard/attendance?courseId=${cls.courseId}&date=${activeDateStr}`}
                                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0D4785] hover:bg-[#093566] text-white text-[11px] font-semibold transition"
                                      >
                                        <UserCheck className="h-3 w-3" />
                                        Attendance
                                      </Link>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          openScheduleAction(cls, "RESCHEDULE")
                                        }
                                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-border bg-background hover:bg-secondary text-foreground text-[11px] font-medium transition"
                                      >
                                        <Pencil className="h-3 w-3 text-[#1D70D6]" />
                                        Move
                                      </button>
                                    </>
                                  )}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* ===================================================================== */}
      {/* FLOATING CARD 2: CLEAN 3-SECTION SESSIONS / DUTIES / ASSESSMENTS      */}
      {/* (Matches Reference Screenshot's Signature SaaS Card Layout)           */}
      {/* ===================================================================== */}
      <section className="bg-card rounded-2xl border border-border/70 floating-card p-4 sm:p-6 lg:p-7 space-y-8 min-w-0">
        {/* ================= SECTION 1: SESSIONS (TODAY'S CLASSES) ================= */}
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-[#0D4785] dark:text-foreground">
                {t("Sessions", "আজকের ক্লাস সেশন")}
              </h2>
              <p className="text-xs text-muted-foreground">
                Click any slide attachment or use inline actions to Reschedule,
                Send 1-Click SMS, Take Attendance, or Cancel.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setModalSeed({
                  mode: "EXTRA",
                  targetDate: activeDateStr,
                  courseId: courses[0]?.id,
                });
                setModalOpen(true);
              }}
              className="h-8 w-8 rounded-lg text-[#0D4785] dark:text-primary hover:bg-[#EBF3FC] dark:hover:bg-primary/15 flex items-center justify-center transition"
              title="Schedule Extra Class Session"
              aria-label="Schedule Extra Class Session"
            >
              <Plus className="h-5 w-5 stroke-[2.5]" />
            </button>
          </div>

          <div className="overflow-x-auto -mx-1 px-1">
            <table className="w-full text-xs sm:text-[13px] min-w-[960px] border-separate border-spacing-y-1">
              <thead>
                <tr className="bg-[#F1F4F9] dark:bg-secondary/70 text-muted-foreground">
                  <th className="py-2.5 px-3 text-left font-semibold rounded-l-lg">
                    Time
                  </th>
                  <th className="py-2.5 px-3 text-left font-semibold">Batch</th>
                  <th className="py-2.5 px-3 text-left font-semibold">Room</th>
                  <th className="py-2.5 px-3 text-left font-semibold">
                    Course
                  </th>
                  <th className="py-2.5 px-3 text-left font-semibold">
                    Batch CR (Call / WhatsApp)
                  </th>
                  <th className="py-2.5 px-3 text-center font-semibold">
                    Status
                  </th>
                  <th className="py-2.5 px-3 text-left font-semibold">
                    Attachments
                  </th>
                  <th className="py-2.5 px-3 text-right font-semibold rounded-r-lg">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {activeTimelineItems.length === 0 ? (
                  <tr>
                    <td
                      colSpan={8}
                      className="py-8 text-center text-xs text-muted-foreground"
                    >
                      No sessions scheduled for {formattedHeaderDate || activeDateStr}.
                    </td>
                  </tr>
                ) : (
                  activeTimelineItems.map((cls) => {
                    const pill = getStatusPillStyle(cls.liveStatus);
                    const isCancelled = cls.liveStatus === "CANCELLED";
                    const attachUrl =
                      cls.latestMaterial?.pdfFileUrl ||
                      cls.latestMaterial?.originalFileUrl;

                    return (
                      <tr
                        key={`tbl-${cls.id}`}
                        className={`transition hover:bg-[#F8FAFD] dark:hover:bg-secondary/35 ${
                          isCancelled ? "opacity-60" : ""
                        }`}
                      >
                        <td className="py-2.5 px-3 font-medium tabular-nums whitespace-nowrap text-foreground">
                          {formatTime12h(cls.startTime)}
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-foreground whitespace-nowrap">
                          {cls.batchName.split(" ")[0]}
                        </td>
                        <td className="py-2.5 px-3 text-muted-foreground whitespace-nowrap">
                          {cls.roomNumber}
                        </td>
                        <td
                          className={`py-2.5 px-3 font-medium text-foreground max-w-[240px] truncate ${
                            isCancelled ? "line-through" : ""
                          }`}
                          title={formatCourseLabel(
                            cls.courseCode,
                            cls.courseTitle
                          )}
                        >
                          {formatCourseLabel(cls.courseCode, cls.courseTitle)}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <CrContactButtons
                            crs={cls.batchCrs}
                            variant="icon"
                            showInfo
                            whatsappMessage={`Assalamu Alaikum, regarding ${cls.courseCode} (${cls.batchName}) class at ${formatTime12h(
                              cls.startTime
                            )} in ${cls.roomNumber}.`}
                          />
                        </td>
                        <td className="py-2.5 px-3 text-center whitespace-nowrap">
                          <span
                            className={`inline-block min-w-[82px] text-center px-3 py-1 rounded-md text-[11px] font-bold ${pill.className}`}
                          >
                            {pill.label}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap max-w-[160px] truncate">
                          {attachUrl && cls.latestMaterial ? (
                            <a
                              href={attachUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-[#1D70D6] dark:text-sky-400 hover:underline font-medium"
                              title={cls.latestMaterial.title}
                            >
                              <FileText className="h-3.5 w-3.5 shrink-0" />
                              <span className="truncate max-w-[130px]">
                                {cls.latestMaterial.originalFileName ||
                                  cls.latestMaterial.title}
                              </span>
                            </a>
                          ) : (
                            <Link
                              href={`/dashboard/materials?courseId=${cls.courseId}`}
                              className="text-[#1D70D6] dark:text-sky-400 hover:underline font-medium"
                            >
                              Open Slides
                            </Link>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-2">
                            {!isCancelled && (
                              <button
                                type="button"
                                onClick={() =>
                                  openScheduleAction(cls, "RESCHEDULE")
                                }
                                className="p-1.5 rounded-md text-[#1D70D6] hover:bg-blue-50 dark:hover:bg-blue-950/40 transition"
                                title="Move / Reschedule Class"
                              >
                                <Pencil className="h-4 w-4" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => openQuickSms(cls)}
                              className="relative p-1.5 rounded-md text-[#F5A623] hover:bg-amber-50 dark:hover:bg-amber-950/40 transition"
                              title="Send 1-Click SMS & Push to Batch CR"
                            >
                              <MessageSquareText className="h-4 w-4" />
                              <span className="absolute top-1 right-1 h-1.5 w-1.5 rounded-full bg-[#F45B7A]" />
                            </button>
                            {!isCancelled && (
                              <>
                                <Link
                                  href={`/dashboard/attendance?courseId=${cls.courseId}&date=${activeDateStr}`}
                                  className="p-1.5 rounded-md text-[#22A06B] hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition"
                                  title="Take Digital Attendance"
                                >
                                  <UserCheck className="h-4 w-4" />
                                </Link>
                                <button
                                  type="button"
                                  onClick={() =>
                                    openScheduleAction(cls, "CANCEL")
                                  }
                                  className="p-1.5 rounded-md text-[#F45B7A] hover:bg-rose-50 dark:hover:bg-rose-950/40 transition"
                                  title="Cancel Class & Alert CR"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <div className="flex justify-end">
            <Link
              href="/dashboard/routine"
              className="text-xs font-bold text-foreground hover:text-[#0D4785] dark:hover:text-primary"
            >
              More...
            </Link>
          </div>
        </div>

        {/* ================= SECTION 2: DEPARTMENTAL DUTIES & GUARD ================= */}
        <div className="space-y-3 pt-2 border-t border-border/60">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base sm:text-lg font-bold text-[#0D4785] dark:text-foreground">
              {t("Departmental Duties & Guard", "বিভাগীয় দায়িত্ব ও পরীক্ষা গার্ড")}
            </h2>
            <Link
              href="/dashboard/duties"
              className="h-8 w-8 rounded-lg text-[#0D4785] dark:text-primary hover:bg-[#EBF3FC] dark:hover:bg-primary/15 flex items-center justify-center transition"
              title="Add New Departmental Duty"
            >
              <Plus className="h-5 w-5 stroke-[2.5]" />
            </Link>
          </div>

          <div className="overflow-x-auto -mx-1 px-1">
            <table className="w-full text-xs sm:text-[13px] min-w-[660px] border-separate border-spacing-y-1">
              <thead>
                <tr className="bg-[#F1F4F9] dark:bg-secondary/70 text-muted-foreground">
                  <th className="py-2.5 px-3 text-left font-semibold rounded-l-lg">
                    Due Date
                  </th>
                  <th className="py-2.5 px-3 text-left font-semibold">
                    Category
                  </th>
                  <th className="py-2.5 px-3 text-left font-semibold">
                    Duty Title
                  </th>
                  <th className="py-2.5 px-3 text-left font-semibold">
                    Location
                  </th>
                  <th className="py-2.5 px-3 text-center font-semibold">
                    Status
                  </th>
                  <th className="py-2.5 px-3 text-right font-semibold rounded-r-lg">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody>
                {!data || data.upcomingDuties.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="py-6 text-center text-xs text-muted-foreground"
                    >
                      No upcoming guard or committee duties scheduled.
                    </td>
                  </tr>
                ) : (
                  data.upcomingDuties.slice(0, 5).map((d) => {
                    const diffMs = new Date(d.dueDateTime).getTime() - Date.now();
                    const isPast = diffMs < 0;
                    const isSoon = !isPast && diffMs < 86400000 * 2;
                    return (
                      <tr
                        key={d.id}
                        className="transition hover:bg-[#F8FAFD] dark:hover:bg-secondary/35"
                      >
                        <td className="py-2.5 px-3 font-medium tabular-nums whitespace-nowrap">
                          {new Date(d.dueDateTime).toLocaleString("en-BD", {
                            day: "2-digit",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </td>
                        <td className="py-2.5 px-3 text-muted-foreground whitespace-nowrap">
                          {d.category.replace(/_/g, " ")}
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-foreground">
                          {d.title}
                        </td>
                        <td className="py-2.5 px-3 text-muted-foreground whitespace-nowrap">
                          {d.location || "Dept. Office"}
                        </td>
                        <td className="py-2.5 px-3 text-center whitespace-nowrap">
                          <span
                            className={`inline-block min-w-[82px] text-center px-3 py-1 rounded-md text-[11px] font-bold text-white ${
                              isPast
                                ? "bg-[#F45B7A]"
                                : isSoon
                                ? "bg-[#F5A623]"
                                : "bg-[#00B4D8]"
                            }`}
                          >
                            {isPast ? "Past Due" : isSoon ? "Due Soon" : "Upcoming"}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right whitespace-nowrap">
                          <Link
                            href="/dashboard/duties"
                            className="inline-flex items-center gap-1 text-[#1D70D6] dark:text-sky-400 hover:underline font-semibold"
                          >
                            Manage
                          </Link>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {data && data.openIssues.length > 0 && (
            <div className="rounded-xl bg-[#FEF3DC]/65 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <AlertTriangle className="h-4 w-4 text-[#C47F17] shrink-0" />
                <span className="truncate">
                  <strong>
                    Room Alert ({data.openIssues[0].room.roomNumber}):
                  </strong>{" "}
                  {data.openIssues[0].description}
                </span>
              </div>
              <button
                type="button"
                onClick={() => resolveIssue(data.openIssues[0].id)}
                className="font-bold text-[#137A55] hover:underline shrink-0"
              >
                Mark Resolved
              </button>
            </div>
          )}

          <div className="flex justify-end">
            <Link
              href="/dashboard/duties"
              className="text-xs font-bold text-foreground hover:text-[#0D4785] dark:hover:text-primary"
            >
              More...
            </Link>
          </div>
        </div>

        {/* ================= SECTION 3: ASSESSMENTS & SYLLABUS ================= */}
        <div className="space-y-4 pt-2 border-t border-border/60">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base sm:text-lg font-bold text-[#0D4785] dark:text-foreground">
              {t("Assessments & Syllabus", "ইনকোর্স নম্বর ও সিলেবাস")}
            </h2>
            <Link
              href="/dashboard/assessments"
              className="h-8 w-8 rounded-lg text-[#0D4785] dark:text-primary hover:bg-[#EBF3FC] dark:hover:bg-primary/15 flex items-center justify-center transition"
              title="Create Assessment / Update Marks"
            >
              <Plus className="h-5 w-5 stroke-[2.5]" />
            </Link>
          </div>

          <div className="overflow-x-auto -mx-1 px-1">
            <table className="w-full text-xs sm:text-[13px] min-w-[680px] border-separate border-spacing-y-1">
              <thead>
                <tr className="bg-[#F1F4F9] dark:bg-secondary/70 text-muted-foreground">
                  <th className="py-2.5 px-3 text-left font-semibold rounded-l-lg">
                    Exam Date
                  </th>
                  <th className="py-2.5 px-3 text-left font-semibold">Type</th>
                  <th className="py-2.5 px-3 text-left font-semibold">Batch</th>
                  <th className="py-2.5 px-3 text-left font-semibold">
                    Course &amp; Title
                  </th>
                  <th className="py-2.5 px-3 text-center font-semibold">
                    Max Marks
                  </th>
                  <th className="py-2.5 px-3 text-center font-semibold">
                    Status
                  </th>
                  <th className="py-2.5 px-3 text-right font-semibold rounded-r-lg">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody>
                {upcomingAssessments.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="py-6 text-center text-xs text-muted-foreground"
                    >
                      No assessments recorded yet. Click{" "}
                      <Link
                        href="/dashboard/assessments"
                        className="font-semibold text-[#0D4785] dark:text-primary underline"
                      >
                        Marks &amp; Syllabus
                      </Link>{" "}
                      to create an Incourse Exam or Tutorial.
                    </td>
                  </tr>
                ) : (
                  upcomingAssessments.slice(0, 6).map((ass) => {
                    const gradedCount = ass._count?.marks ?? 0;
                    const isGraded = gradedCount > 0;
                    return (
                      <tr
                        key={ass.id}
                        className="transition hover:bg-[#F8FAFD] dark:hover:bg-secondary/35"
                      >
                        <td className="py-2.5 px-3 font-medium tabular-nums whitespace-nowrap">
                          {ass.examDate
                            ? ass.examDate.slice(0, 10)
                            : "Scheduled"}
                        </td>
                        <td className="py-2.5 px-3 text-muted-foreground whitespace-nowrap">
                          {ass.type}
                        </td>
                        <td className="py-2.5 px-3 font-semibold whitespace-nowrap">
                          {ass.course.batch.yearSemester ||
                            ass.course.batch.name.split(" ")[0]}
                        </td>
                        <td className="py-2.5 px-3 font-medium text-foreground">
                          <span className="font-bold">{ass.course.code}</span> —{" "}
                          {ass.title}
                        </td>
                        <td className="py-2.5 px-3 text-center font-bold tabular-nums">
                          {ass.maxMarks}
                        </td>
                        <td className="py-2.5 px-3 text-center whitespace-nowrap">
                          <span
                            className={`inline-block min-w-[82px] text-center px-3 py-1 rounded-md text-[11px] font-bold text-white ${
                              isGraded ? "bg-[#22A06B]" : "bg-[#00B4D8]"
                            }`}
                          >
                            {isGraded ? `${gradedCount} Graded` : "Upcoming"}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right whitespace-nowrap">
                          <Link
                            href="/dashboard/assessments"
                            className="inline-flex items-center gap-1 p-1.5 rounded-md text-[#22A06B] hover:bg-emerald-50 dark:hover:bg-emerald-950/40 font-semibold"
                            title="Enter / Edit Marks"
                          >
                            <UserCheck className="h-4 w-4" />
                          </Link>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Compact Syllabus Progress + Recent CR Confirmations Grid */}
          <div className="grid lg:grid-cols-12 gap-5 pt-2">
            {/* Syllabus Progress Bars (7 cols) */}
            <div className="lg:col-span-7 rounded-xl border border-border/80 bg-[#F8FAFD] dark:bg-secondary/30 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Course Syllabus Progress ({data?.courseSyllabusProgress.length ?? 0})
                </h3>
                <Link
                  href="/dashboard/assessments"
                  className="text-xs font-semibold text-[#0D4785] dark:text-primary hover:underline inline-flex items-center gap-1"
                >
                  Update <ArrowUpRight className="h-3 w-3" />
                </Link>
              </div>
              {!data || data.courseSyllabusProgress.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No courses assigned yet.
                </p>
              ) : (
                <div className="grid sm:grid-cols-2 gap-3">
                  {data.courseSyllabusProgress.slice(0, 6).map((c, idx) => (
                    <div key={c.courseId} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-foreground truncate">
                          {formatCourseLabel(c.code, c.title)}
                        </span>
                        <span className="font-bold tabular-nums shrink-0 text-[#0D4785] dark:text-primary">
                          {c.percentage}%
                        </span>
                      </div>
                      <div className="w-full h-1.5 bg-border rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            idx % 3 === 0
                              ? "bg-[#0D4785] dark:bg-primary"
                              : idx % 3 === 1
                              ? "bg-[#22A06B]"
                              : "bg-[#00B4D8]"
                          }`}
                          style={{ width: `${c.percentage}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Recent CR Confirmations (5 cols) */}
            <div className="lg:col-span-5 rounded-xl border border-border/80 bg-[#F8FAFD] dark:bg-secondary/30 p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Recent CR Confirmations
                </h3>
                <Link
                  href="/dashboard/messages"
                  className="text-xs font-semibold text-[#0D4785] dark:text-primary hover:underline inline-flex items-center gap-1"
                >
                  CR Chat <ArrowUpRight className="h-3 w-3" />
                </Link>
              </div>
              {!data || data.recentNotices.length === 0 ? (
                <p className="text-xs text-muted-foreground py-2">
                  No recent schedule notices sent to CRs.
                </p>
              ) : (
                <div className="space-y-2">
                  {data.recentNotices.slice(0, 3).map((n) => (
                    <div
                      key={n.id}
                      className="rounded-lg bg-card border border-border/70 p-2.5 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[#0D4785] dark:text-primary">
                          {n.course.code}
                        </span>
                        <span className="text-[10px] text-muted-foreground tabular-nums">
                          {n.targetDate.slice(5, 10)}
                        </span>
                      </div>
                      <p className="text-[11px] leading-snug">
                        {n.crAcknowledgedAt ? (
                          <span className="inline-flex items-start gap-1 text-[#137A55] dark:text-emerald-300 font-medium">
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                            <span>
                              <strong>{n.acknowledgedByName}</strong> confirmed
                              for {n.batch.name}.
                            </span>
                          </span>
                        ) : (
                          <span className="text-muted-foreground">
                            {n.type} notice sent to {n.batch.name} — awaiting CR
                            ack.
                          </span>
                        )}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="flex justify-end">
            <Link
              href="/dashboard/assessments"
              className="text-xs font-bold text-foreground hover:text-[#0D4785] dark:hover:text-primary"
            >
              More...
            </Link>
          </div>
        </div>
      </section>

      <ScheduleChangeModal
        open={modalOpen}
        onOpenChange={setModalOpen}
        seed={modalSeed}
        courses={courses}
        onSuccess={() => loadDashboard(selectedDate)}
      />

      <QuickSmsModal
        open={smsOpen}
        onOpenChange={setSmsOpen}
        seed={smsSeed}
        onSuccess={() => loadDashboard(selectedDate)}
      />
    </div>
  );
}
