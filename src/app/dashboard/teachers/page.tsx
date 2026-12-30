"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  BookOpen,
  Briefcase,
  CalendarDays,
  Clock,
  FileText,
  GraduationCap,
  Loader2,
  MapPin,
  Megaphone,
  MessageSquareText,
  Pencil,
  Phone,
  Plus,
  Search,
  Trash2,
  UserCheck,
  Users,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { PUBLIC_FACULTY, type PublicFacultyMember } from "@/data/pess-public-data";
import {
  DAY_LABELS,
  formatCourseLabel,
  formatTime12h,
  getNextDateForDayOfWeek,
  RU_DAYS,
} from "@/lib/utils";
import { useLanguage, useToast } from "@/components/providers/app-providers";
import {
  CrContactButtons,
  type CrContact,
} from "@/components/routine/cr-contact-buttons";
import {
  QuickSmsModal,
  type QuickSmsSeed,
} from "@/components/routine/quick-sms-modal";
import {
  ScheduleChangeModal,
  type ScheduleModalSeed,
} from "@/components/routine/schedule-change-modal";

interface TeacherSlot {
  id: string;
  dayOfWeek: string;
  startTime: string;
  endTime: string;
  courseId: string;
  courseCode: string;
  courseTitle: string;
  batchId: string;
  batchName: string;
  yearSemester: string;
  roomId: string;
  roomNumber: string;
  isCoTaught: boolean;
  batchCrs: CrContact[];
  latestMaterial: {
    id: string;
    title: string;
    originalFileName: string;
    pdfFileUrl: string | null;
    originalFileUrl: string;
  } | null;
}

interface TeacherProfile {
  id: string;
  shortCode: string;
  name: string;
  phone: string;
  role: string;
  designation: string | null;
  group: "DEPARTMENTAL" | "PART_TIME" | "INSTRUCTOR";
  weeklyCount: number;
  todayCount: number;
  batches: Array<{
    id: string;
    name: string;
    yearSemester: string;
    crs: CrContact[];
  }>;
  courses: Array<{
    id: string;
    code: string;
    title: string;
    batchName: string;
    yearSemester: string;
    completedTopics: number;
    totalTopics: number;
    percentage: number;
  }>;
  slots: TeacherSlot[];
  duties: Array<{
    id: string;
    category: string;
    title: string;
    dueDateTime: string;
    location: string | null;
  }>;
}

export default function FacultyRoutinesHubPage() {
  const { t } = useLanguage();
  const { toast } = useToast();

  const [loading, setLoading] = useState(true);
  const [teachers, setTeachers] = useState<TeacherProfile[]>([]);
  const [todayDateStr, setTodayDateStr] = useState("");
  const [todayDayOfWeek, setTodayDayOfWeek] = useState("SUN");
  const [currentUserId, setCurrentUserId] = useState("");
  const [currentUserRole, setCurrentUserRole] = useState("TEACHER");

  const [selectedTeacherId, setSelectedTeacherId] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState("");
  const [dayFilter, setDayFilter] = useState<string>("ALL");
  const [showPartTime, setShowPartTime] = useState(false);

  const [smsOpen, setSmsOpen] = useState(false);
  const [smsSeed, setSmsSeed] = useState<QuickSmsSeed | null>(null);
  const [moveOpen, setMoveOpen] = useState(false);
  const [moveSeed, setMoveSeed] = useState<ScheduleModalSeed | null>(null);

  const [cvModalFaculty, setCvModalFaculty] = useState<PublicFacultyMember | null>(null);
  const [noticeOpen, setNoticeOpen] = useState(false);
  const [noticeTitle, setNoticeTitle] = useState("");
  const [noticeBody, setNoticeBody] = useState("");
  const [noticeCategory, setNoticeCategory] = useState<"GENERAL" | "EXAM" | "PRACTICAL" | "CLASS" | "URGENT">("GENERAL");
  const [noticeTargetBatch, setNoticeTargetBatch] = useState("ALL");
  const [noticePublic, setNoticePublic] = useState(true);
  const [publishingNotice, setPublishingNotice] = useState(false);
  const [notices, setNotices] = useState<
    Array<{
      id: string;
      authorId: string;
      title: string;
      body: string;
      category: string;
      targetBatch: string;
      createdAt: string;
      author?: { name: string };
    }>
  >([]);

  const loadNotices = useCallback(async () => {
    try {
      const res = await fetch("/api/notices");
      const data = await res.json();
      if (data?.ok && Array.isArray(data.notices)) {
        setNotices(data.notices);
      }
    } catch {}
  }, []);

  const workspaceRef = useRef<HTMLDivElement | null>(null);

  const loadTeachers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/teachers");
      const data = await res.json();
      if (data.ok) {
        const list: TeacherProfile[] = data.teachers || [];
        setTeachers(list);
        setTodayDateStr(data.todayDateStr || "");
        setTodayDayOfWeek(data.todayDayOfWeek || "SUN");
        setCurrentUserId(data.currentUserId || "");
        setCurrentUserRole(data.currentUserRole || "TEACHER");

        setSelectedTeacherId((prev) => {
          if (prev && list.some((x) => x.id === prev)) return prev;
          // Default to HBH (Habib Sir) or logged-in teacher if departmental
          const self = list.find((x) => x.id === data.currentUserId);
          if (self && self.weeklyCount > 0) return self.id;
          const hbh = list.find((x) => x.shortCode === "HBH");
          return hbh?.id || list[0]?.id || "";
        });
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTeachers();
    loadNotices();
  }, [loadTeachers, loadNotices]);

  const filteredTeachers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return teachers;
    return teachers.filter(
      (tr) =>
        tr.name.toLowerCase().includes(q) ||
        tr.shortCode.toLowerCase().includes(q) ||
        (tr.designation || "").toLowerCase().includes(q)
    );
  }, [teachers, searchQuery]);

  const departmentalTeachers = filteredTeachers.filter(
    (tr) => tr.group === "DEPARTMENTAL"
  );
  const otherTeachers = filteredTeachers.filter(
    (tr) => tr.group !== "DEPARTMENTAL"
  );

  const selectedTeacher = useMemo(
    () => teachers.find((tr) => tr.id === selectedTeacherId) || teachers[0] || null,
    [teachers, selectedTeacherId]
  );

  const visibleSlots = useMemo(() => {
    if (!selectedTeacher) return [];
    if (dayFilter === "ALL") return selectedTeacher.slots;
    if (dayFilter === "TODAY") {
      return selectedTeacher.slots.filter((s) => s.dayOfWeek === todayDayOfWeek);
    }
    return selectedTeacher.slots.filter((s) => s.dayOfWeek === dayFilter);
  }, [selectedTeacher, dayFilter, todayDayOfWeek]);

  function handleSelectTeacher(teacherId: string) {
    setSelectedTeacherId(teacherId);
    setDayFilter("ALL");
    // Smooth scroll into the teacher's workspace on smaller screens
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      setTimeout(() => {
        workspaceRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 60);
    }
  }

  function openQuickSms(slot: TeacherSlot) {
    setSmsSeed({
      courseId: slot.courseId,
      courseCode: slot.courseCode,
      courseTitle: slot.courseTitle,
      batchId: slot.batchId,
      batchName: slot.batchName,
      roomNumber: slot.roomNumber,
      startTime: slot.startTime,
      endTime: slot.endTime,
      dateLabel: DAY_LABELS[slot.dayOfWeek]?.en || slot.dayOfWeek,
      batchCrs: slot.batchCrs,
    });
    setSmsOpen(true);
  }

  function openMoveOrCancel(slot: TeacherSlot, mode: "RESCHEDULE" | "CANCEL") {
    const targetDate = getNextDateForDayOfWeek(slot.dayOfWeek);
    setMoveSeed({
      mode,
      routineSlotId: slot.id,
      courseId: slot.courseId,
      courseCode: slot.courseCode,
      originalDate: targetDate,
      targetDate,
      startTime: slot.startTime,
      endTime: slot.endTime,
      roomId: slot.roomId,
    });
    setMoveOpen(true);
  }

  const canModifySelected =
    selectedTeacher &&
    (currentUserRole === "ADMIN" || selectedTeacher.id === currentUserId);

  return (
    <div className="space-y-6">
      {/* Header & Instant Teacher Search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#0D4785] dark:text-foreground">
            {t(
              "Faculty-Wise Routine & CR Directory",
              "শিক্ষকভিত্তিক রুটিন ও CR কন্টাক্ট হাব"
            )}
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
            Tap any professor below to view their complete Sun–Thu routine,
            batch CRs, 1-tap Normal Call, WhatsApp, SMS &amp; slides in one
            place.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          <div className="relative flex-1 md:w-64">
            <Search className="h-4 w-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search teacher (e.g. Habib, HBH, RKR)..."
              className="pl-9 h-9 text-xs"
            />
          </div>
          {(currentUserRole === "TEACHER" || currentUserRole === "ADMIN") && (
            <Button
              type="button"
              size="sm"
              onClick={() => setNoticeOpen(true)}
              className="bg-[#0D4785] hover:bg-[#0A3566] text-white h-9 text-xs gap-1.5 shrink-0"
            >
              <Megaphone className="h-3.5 w-3.5" />
              <span>Publish Notice</span>
            </Button>
          )}
        </div>
      </div>

      {/* ================= LIVE DEPARTMENT NOTICE BOARD STRIP ================= */}
      {notices.length > 0 && (
        <div className="rounded-2xl border border-[#0D4785]/20 bg-[#EBF3FC]/60 dark:bg-secondary/30 p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#0D4785] dark:text-primary flex items-center gap-1.5">
              <Megaphone className="h-3.5 w-3.5" />
              Department Notice Board ({notices.length})
            </h2>
            {(currentUserRole === "TEACHER" || currentUserRole === "ADMIN") && (
              <button
                type="button"
                onClick={() => setNoticeOpen(true)}
                className="text-xs font-semibold text-[#0D4785] dark:text-primary hover:underline inline-flex items-center gap-1"
              >
                <Plus className="h-3 w-3" /> New Notice
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {notices.slice(0, 6).map((n) => (
              <div
                key={n.id}
                className="rounded-xl bg-card border border-border p-3 text-xs flex flex-col justify-between gap-1.5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="outline" className="text-[10px]">
                      {n.category} · {n.targetBatch}
                    </Badge>
                    {(currentUserRole === "ADMIN" || n.authorId === currentUserId) && (
                      <button
                        type="button"
                        onClick={async () => {
                          const r = await fetch(`/api/notices?id=${n.id}`, { method: "DELETE" });
                          if (r.ok) {
                            toast({ title: "Notice deleted", variant: "success" });
                            loadNotices();
                          }
                        }}
                        className="text-muted-foreground hover:text-destructive"
                        title="Delete Notice"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  <p className="font-bold text-foreground mt-1.5">{n.title}</p>
                  <p className="text-muted-foreground mt-0.5 line-clamp-2">{n.body}</p>
                </div>
                <p className="text-[10px] text-muted-foreground pt-1 border-t">
                  By {n.author?.name || "Faculty"} ·{" "}
                  {new Date(n.createdAt).toLocaleDateString("en-BD")}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {loading ? (
        <div className="py-16 flex justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-[#0D4785] dark:text-primary" />
        </div>
      ) : (
        <>
          {/* ================= 1-CLICK DEPARTMENTAL FACULTY CARDS ================= */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <Users className="h-3.5 w-3.5 text-[#0D4785] dark:text-primary" />
                Departmental Teachers ({departmentalTeachers.length})
              </h2>
              {otherTeachers.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowPartTime((v) => !v)}
                  className="text-xs font-semibold text-[#0D4785] dark:text-primary hover:underline"
                >
                  {showPartTime
                    ? "Hide Part-Time & Instructors"
                    : `+ Show Part-Time & Instructors (${otherTeachers.length})`}
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {departmentalTeachers.map((tr) => {
                const isSelected = selectedTeacher?.id === tr.id;
                const cleanName = tr.name.replace(/\s*\([A-Z0-9]+\)\s*$/, "");
                return (
                  <button
                    key={tr.id}
                    type="button"
                    onClick={() => handleSelectTeacher(tr.id)}
                    className={`text-left rounded-xl border p-3 transition-all flex flex-col justify-between gap-2 ${
                      isSelected
                        ? "bg-[#0D4785] text-white border-[#0D4785] shadow-md ring-2 ring-[#0D4785]/25"
                        : "bg-[#F8FAFD] dark:bg-secondary/35 border-border hover:border-[#0D4785]/50 hover:bg-[#EBF3FC]/60 dark:hover:bg-secondary/60"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <div className="flex items-center gap-2">
                        {(() => {
                          const pub = PUBLIC_FACULTY.find(
                            (p) => p.code.toUpperCase() === tr.shortCode.toUpperCase()
                          );
                          return pub?.photoUrl ? (
                            <img
                              src={pub.photoUrl}
                              alt={cleanName}
                              className="h-7 w-7 rounded-full object-cover border border-white/40 shrink-0"
                            />
                          ) : null;
                        })()}
                        <span
                          className={`inline-flex items-center justify-center px-2 py-0.5 rounded-md text-xs font-extrabold tracking-wide ${
                            isSelected
                              ? "bg-white text-[#0D4785]"
                              : "bg-[#0D4785]/10 text-[#0D4785] dark:bg-primary/20 dark:text-primary"
                          }`}
                        >
                          {tr.shortCode}
                        </span>
                      </div>
                      {tr.todayCount > 0 ? (
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap ${
                            isSelected
                              ? "bg-[#00B4D8] text-white"
                              : "bg-[#E6F6EE] text-[#137A55] dark:bg-emerald-950/60 dark:text-emerald-300"
                          }`}
                        >
                          {tr.todayCount} today
                        </span>
                      ) : (
                        <span
                          className={`text-[10px] font-medium ${
                            isSelected ? "text-white/70" : "text-muted-foreground"
                          }`}
                        >
                          0 today
                        </span>
                      )}
                    </div>

                    <div className="min-w-0">
                      <p
                        className={`text-xs sm:text-[13px] font-bold leading-snug truncate ${
                          isSelected ? "text-white" : "text-foreground"
                        }`}
                        title={cleanName}
                      >
                        {cleanName}
                      </p>
                      <p
                        className={`text-[11px] mt-0.5 ${
                          isSelected ? "text-white/80" : "text-muted-foreground"
                        }`}
                      >
                        {tr.weeklyCount} weekly · {tr.batches.length} batches
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Part-Time & Physical Instructors Strip */}
            {(showPartTime || searchQuery.trim().length > 0) &&
              otherTeachers.length > 0 && (
                <div className="pt-1 space-y-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    Part-Time Teachers &amp; Physical Instructors
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {otherTeachers.map((tr) => {
                      const isSelected = selectedTeacher?.id === tr.id;
                      const cleanName = tr.name.replace(/\s*\([A-Z0-9]+\)\s*$/, "");
                      return (
                        <button
                          key={tr.id}
                          type="button"
                          onClick={() => handleSelectTeacher(tr.id)}
                          className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                            isSelected
                              ? "bg-[#0D4785] text-white border-[#0D4785]"
                              : "bg-card border-border hover:border-[#0D4785]/50 text-foreground"
                          }`}
                        >
                          <span className="font-extrabold">{tr.shortCode}</span>
                          <span className="truncate max-w-[170px] font-medium">
                            {cleanName}
                          </span>
                          <span
                            className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                              isSelected
                                ? "bg-white/20 text-white"
                                : "bg-secondary text-muted-foreground"
                            }`}
                          >
                            {tr.weeklyCount}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
          </div>

          {/* ================= SELECTED TEACHER'S ALL-IN-ONE WORKSPACE ================= */}
          {selectedTeacher && (
            <div ref={workspaceRef} className="space-y-5 pt-2 border-t border-border">
              {/* Executive Teacher Banner */}
              <div className="rounded-2xl bg-gradient-to-r from-[#0D4785] to-[#0A3566] text-white p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-sm">
                <div className="flex items-start gap-3.5 min-w-0">
                  {(() => {
                    const pub = PUBLIC_FACULTY.find(
                      (p) => p.code.toUpperCase() === selectedTeacher.shortCode.toUpperCase()
                    );
                    return pub?.photoUrl ? (
                      <img
                        src={pub.photoUrl}
                        alt={selectedTeacher.name}
                        className="h-14 w-14 rounded-xl object-cover border-2 border-white/40 shrink-0 shadow-sm"
                      />
                    ) : (
                      <div className="h-14 w-14 rounded-xl bg-white text-[#0D4785] font-extrabold text-base flex items-center justify-center shrink-0 shadow-sm">
                        {selectedTeacher.shortCode}
                      </div>
                    );
                  })()}
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg sm:text-xl font-bold leading-tight">
                        {selectedTeacher.name}
                      </h2>
                      {selectedTeacher.role === "ADMIN" && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-200 text-[10px] font-bold uppercase">
                          Chairman
                        </span>
                      )}
                      {(() => {
                        const pub = PUBLIC_FACULTY.find(
                          (p) => p.code.toUpperCase() === selectedTeacher.shortCode.toUpperCase()
                        );
                        return pub ? (
                          <button
                            type="button"
                            onClick={() => setCvModalFaculty(pub)}
                            className="px-2.5 py-0.5 rounded-full bg-white/15 hover:bg-white/25 text-white text-[11px] font-semibold inline-flex items-center gap-1 transition"
                          >
                            <FileText className="h-3 w-3" />
                            View CV &amp; Bio
                          </button>
                        ) : null;
                      })()}
                    </div>
                    <p className="text-xs text-white/80 mt-0.5">
                      {selectedTeacher.designation || "Faculty Member"} · Dept.
                      of Physical Education &amp; Sports Science, RU
                    </p>
                    <div className="flex flex-wrap items-center gap-3 mt-2 text-xs text-white/90">
                      <a
                        href={`tel:${selectedTeacher.phone}`}
                        className="inline-flex items-center gap-1 font-mono hover:underline"
                      >
                        <Phone className="h-3.5 w-3.5 text-[#00B4D8]" />
                        {selectedTeacher.phone}
                      </a>
                      <span>·</span>
                      <span className="font-semibold">
                        {selectedTeacher.weeklyCount} Classes / Week
                      </span>
                      <span>·</span>
                      <span className="font-semibold text-[#5EEAD4]">
                        {selectedTeacher.todayCount} Classes Today (
                        {DAY_LABELS[todayDayOfWeek]?.en || todayDayOfWeek})
                      </span>
                    </div>
                  </div>
                </div>

                {/* Day Filter Strip */}
                <div className="flex flex-wrap gap-1.5 shrink-0">
                  {[
                    { key: "ALL", label: `All (${selectedTeacher.weeklyCount})` },
                    { key: "TODAY", label: `Today (${selectedTeacher.todayCount})` },
                    ...RU_DAYS.map((d) => ({
                      key: d,
                      label: `${d} (${
                        selectedTeacher.slots.filter((s) => s.dayOfWeek === d).length
                      })`,
                    })),
                  ].map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setDayFilter(item.key)}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition ${
                        dayFilter === item.key
                          ? "bg-white text-[#0D4785] shadow-xs"
                          : "bg-white/10 text-white/90 hover:bg-white/20"
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Batches & Batch CR Quick Contact Strip for THIS Teacher */}
              {selectedTeacher.batches.length > 0 && (
                <div className="space-y-2.5">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                    <GraduationCap className="h-4 w-4 text-[#0D4785] dark:text-primary" />
                    Batches &amp; Class Representatives (CRs) for{" "}
                    {selectedTeacher.shortCode}
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {selectedTeacher.batches.map((b) => (
                      <div
                        key={b.id}
                        className="rounded-xl border border-border bg-[#F8FAFD] dark:bg-secondary/35 p-3 flex flex-col justify-between gap-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-xs text-[#0D4785] dark:text-primary">
                            {b.name}
                          </span>
                          <Badge variant="outline" className="text-[10px]">
                            {
                              selectedTeacher.slots.filter(
                                (s) => s.batchId === b.id
                              ).length
                            }{" "}
                            classes/wk
                          </Badge>
                        </div>
                        <CrContactButtons
                          crs={b.crs}
                          variant="icon"
                          showInfo
                          whatsappMessage={`Assalamu Alaikum, this is regarding ${b.yearSemester} classes with ${selectedTeacher.name}.`}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Teacher's Complete Schedule Table (With 1st Call, 2nd WhatsApp, 3rd SMS, Move/Cancel) */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base font-bold text-[#0D4785] dark:text-foreground flex items-center gap-2">
                    <CalendarDays className="h-4 w-4" />
                    {selectedTeacher.shortCode}&apos;s Class Schedule (
                    {visibleSlots.length})
                  </h3>
                  <span className="text-xs text-muted-foreground">
                    1st: Normal Call · 2nd: WhatsApp CR · 3rd: SMS / Push Alert
                  </span>
                </div>

                {visibleSlots.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
                    No classes scheduled for{" "}
                    <strong>{selectedTeacher.name}</strong> in this filter.
                  </div>
                ) : (
                  <div className="overflow-x-auto -mx-1 px-1">
                    <table className="w-full text-xs sm:text-[13px] min-w-[960px] border-separate border-spacing-y-1">
                      <thead>
                        <tr className="bg-[#F1F4F9] dark:bg-secondary/70 text-muted-foreground">
                          <th className="py-2.5 px-3 text-left font-semibold rounded-l-lg">
                            Day
                          </th>
                          <th className="py-2.5 px-3 text-left font-semibold">
                            Time
                          </th>
                          <th className="py-2.5 px-3 text-left font-semibold">
                            Batch
                          </th>
                          <th className="py-2.5 px-3 text-left font-semibold">
                            Room / Venue
                          </th>
                          <th className="py-2.5 px-3 text-left font-semibold">
                            Course
                          </th>
                          <th className="py-2.5 px-3 text-left font-semibold">
                            Batch CR (Call / WhatsApp)
                          </th>
                          <th className="py-2.5 px-3 text-left font-semibold">
                            Slides
                          </th>
                          <th className="py-2.5 px-3 text-right font-semibold rounded-r-lg">
                            Actions
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {visibleSlots.map((slot) => {
                          const isTodaySlot = slot.dayOfWeek === todayDayOfWeek;
                          const attachUrl =
                            slot.latestMaterial?.pdfFileUrl ||
                            slot.latestMaterial?.originalFileUrl;
                          return (
                            <tr
                              key={`${selectedTeacher.id}-${slot.id}`}
                              className={`transition hover:bg-[#F8FAFD] dark:hover:bg-secondary/35 ${
                                isTodaySlot
                                  ? "bg-[#EBF3FC]/45 dark:bg-primary/10"
                                  : ""
                              }`}
                            >
                              <td className="py-2.5 px-3 whitespace-nowrap">
                                <span
                                  className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold ${
                                    isTodaySlot
                                      ? "bg-[#00B4D8] text-white"
                                      : "bg-secondary text-foreground"
                                  }`}
                                >
                                  {DAY_LABELS[slot.dayOfWeek]?.en ||
                                    slot.dayOfWeek}
                                </span>
                              </td>
                              <td className="py-2.5 px-3 font-semibold tabular-nums whitespace-nowrap text-foreground">
                                <span className="inline-flex items-center gap-1">
                                  <Clock className="h-3.5 w-3.5 text-[#0D4785] dark:text-primary" />
                                  {formatTime12h(slot.startTime)} –{" "}
                                  {formatTime12h(slot.endTime)}
                                </span>
                              </td>
                              <td className="py-2.5 px-3 font-bold text-[#0D4785] dark:text-primary whitespace-nowrap">
                                {slot.yearSemester}
                              </td>
                              <td className="py-2.5 px-3 text-muted-foreground whitespace-nowrap">
                                <span className="inline-flex items-center gap-1">
                                  <MapPin className="h-3.5 w-3.5 text-[#22A06B]" />
                                  {slot.roomNumber}
                                </span>
                              </td>
                              <td className="py-2.5 px-3 font-medium text-foreground max-w-[230px]">
                                <p
                                  className="truncate"
                                  title={formatCourseLabel(
                                    slot.courseCode,
                                    slot.courseTitle
                                  )}
                                >
                                  {formatCourseLabel(
                                    slot.courseCode,
                                    slot.courseTitle
                                  )}
                                </p>
                                {slot.isCoTaught && (
                                  <span className="text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                                    Joint / Co-taught session
                                  </span>
                                )}
                              </td>
                              <td className="py-2.5 px-3 whitespace-nowrap">
                                <CrContactButtons
                                  crs={slot.batchCrs}
                                  variant="icon"
                                  showInfo
                                  whatsappMessage={`Assalamu Alaikum, regarding ${slot.courseCode} (${slot.yearSemester}) class on ${
                                    DAY_LABELS[slot.dayOfWeek]?.en || slot.dayOfWeek
                                  } at ${formatTime12h(slot.startTime)} in ${
                                    slot.roomNumber
                                  } (${selectedTeacher.shortCode}).`}
                                />
                              </td>
                              <td className="py-2.5 px-3 whitespace-nowrap max-w-[140px] truncate">
                                {attachUrl && slot.latestMaterial ? (
                                  <a
                                    href={attachUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1 text-[#1D70D6] dark:text-sky-400 hover:underline font-medium"
                                  >
                                    <FileText className="h-3.5 w-3.5 shrink-0" />
                                    <span className="truncate max-w-[105px]">
                                      PDF Slide
                                    </span>
                                  </a>
                                ) : (
                                  <Link
                                    href={`/dashboard/materials?courseId=${slot.courseId}`}
                                    className="text-muted-foreground hover:text-[#1D70D6] text-xs"
                                  >
                                    Slides
                                  </Link>
                                )}
                              </td>
                              <td className="py-2.5 px-3 text-right whitespace-nowrap">
                                <div className="inline-flex items-center justify-end gap-1.5">
                                  {canModifySelected && (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() => openQuickSms(slot)}
                                        className="relative p-1.5 rounded-md text-[#F5A623] hover:bg-amber-50 dark:hover:bg-amber-950/40 transition"
                                        title="Send 1-Click SMS & Push to Batch CR"
                                      >
                                        <MessageSquareText className="h-4 w-4" />
                                        <span className="absolute top-1 right-1 h-1.5 w-1.5 rounded-full bg-[#F45B7A]" />
                                      </button>
                                      <Link
                                        href={`/dashboard/attendance?courseId=${slot.courseId}&date=${todayDateStr}`}
                                        className="p-1.5 rounded-md text-[#22A06B] hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition"
                                        title="Take Digital Attendance"
                                      >
                                        <UserCheck className="h-4 w-4" />
                                      </Link>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          openMoveOrCancel(slot, "RESCHEDULE")
                                        }
                                        className="p-1.5 rounded-md text-[#1D70D6] hover:bg-blue-50 dark:hover:bg-blue-950/40 transition"
                                        title="Move / Reschedule Class"
                                      >
                                        <Pencil className="h-4 w-4" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          openMoveOrCancel(slot, "CANCEL")
                                        }
                                        className="p-1.5 rounded-md text-[#F45B7A] hover:bg-rose-50 dark:hover:bg-rose-950/40 transition"
                                        title="Cancel Class & Alert CR"
                                      >
                                        <Trash2 className="h-4 w-4" />
                                      </button>
                                    </>
                                  )}
                                  {!canModifySelected && (
                                    <Button
                                      asChild
                                      size="sm"
                                      variant="ghost"
                                      className="h-7 text-xs"
                                    >
                                      <Link href="/dashboard/routine">View</Link>
                                    </Button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Teacher's Courses & Syllabus + Upcoming Duties */}
              <div className="grid md:grid-cols-2 gap-4 pt-2 border-t border-border/60">
                <div className="rounded-xl border border-border bg-[#F8FAFD] dark:bg-secondary/30 p-4 space-y-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#0D4785] dark:text-primary flex items-center gap-1.5">
                    <BookOpen className="h-4 w-4" />
                    Courses &amp; Syllabus Progress (
                    {selectedTeacher.courses.length})
                  </h4>
                  {selectedTeacher.courses.length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                      No courses assigned.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {selectedTeacher.courses.map((c) => (
                        <div key={c.id} className="space-y-1">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-semibold text-foreground truncate">
                              {formatCourseLabel(c.code, c.title)}{" "}
                              <span className="text-muted-foreground font-normal">
                                ({c.yearSemester})
                              </span>
                            </span>
                            <span className="font-bold tabular-nums shrink-0 text-[#0D4785] dark:text-primary">
                              {c.percentage}%
                            </span>
                          </div>
                          <div className="h-1.5 rounded-full bg-secondary overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[#0D4785] dark:bg-primary"
                              style={{ width: `${c.percentage}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="rounded-xl border border-border bg-[#F8FAFD] dark:bg-secondary/30 p-4 space-y-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#0D4785] dark:text-primary flex items-center gap-1.5">
                    <Briefcase className="h-4 w-4" />
                    Departmental Duties &amp; Guard (
                    {selectedTeacher.duties.length})
                  </h4>
                  {selectedTeacher.duties.length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                      No pending exam guard or committee duties for{" "}
                      {selectedTeacher.shortCode}.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {selectedTeacher.duties.map((d) => (
                        <div
                          key={d.id}
                          className="rounded-lg border border-border bg-card p-2.5 text-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-foreground">
                              {d.title}
                            </span>
                            <Badge variant="warning" className="text-[10px]">
                              {d.category.replace(/_/g, " ")}
                            </Badge>
                          </div>
                          <p className="text-[11px] text-muted-foreground mt-0.5">
                            {new Date(d.dueDateTime).toLocaleString("en-BD", {
                              timeZone: "Asia/Dhaka",
                              dateStyle: "medium",
                              timeStyle: "short",
                            })}
                            {d.location ? ` · ${d.location}` : ""}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </>
      )}

      <QuickSmsModal
        open={smsOpen}
        onOpenChange={setSmsOpen}
        seed={smsSeed}
        onSuccess={loadTeachers}
      />

      <ScheduleChangeModal
        open={moveOpen}
        onOpenChange={setMoveOpen}
        seed={moveSeed}
        courses={(selectedTeacher?.courses || []).map((c) => ({
          id: c.id,
          code: c.code,
          title: c.title,
          batch: { name: c.batchName },
        }))}
        onSuccess={loadTeachers}
      />

      {/* FACULTY CV & OFFICIAL PROFILE MODAL */}
      <Dialog open={!!cvModalFaculty} onOpenChange={(o) => !o && setCvModalFaculty(null)}>
        <DialogContent className="max-w-xl">
          {cvModalFaculty && (
            <>
              <DialogHeader>
                <div className="flex items-center gap-3.5">
                  {cvModalFaculty.photoUrl && (
                    <img
                      src={cvModalFaculty.photoUrl}
                      alt={cvModalFaculty.name}
                      className="h-16 w-16 rounded-full object-cover border-2 border-[#0D4785]/25"
                    />
                  )}
                  <div>
                    <DialogTitle className="text-lg text-[#0D4785] dark:text-foreground">
                      {cvModalFaculty.name}
                    </DialogTitle>
                    <DialogDescription>
                      {cvModalFaculty.designation} · Dept. of PESS, RU
                    </DialogDescription>
                  </div>
                </div>
              </DialogHeader>
              <div className="space-y-3 text-xs sm:text-sm text-muted-foreground mt-2">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#0D4785] dark:text-primary">
                    Academic Qualifications
                  </p>
                  <p className="text-foreground mt-0.5">{cvModalFaculty.qualification}</p>
                </div>
                {cvModalFaculty.experience && (
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#0D4785] dark:text-primary">
                      Position &amp; Experience
                    </p>
                    <p className="mt-0.5">{cvModalFaculty.experience}</p>
                  </div>
                )}
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#0D4785] dark:text-primary">
                    Specialization
                  </p>
                  <p className="mt-0.5">{cvModalFaculty.specialization}</p>
                </div>
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#0D4785] dark:text-primary">
                    Courses Taught
                  </p>
                  <div className="flex flex-wrap gap-1.5 mt-1">
                    {cvModalFaculty.coursesTaught.map((c) => (
                      <Badge key={c} variant="outline" className="text-[11px]">
                        {c}
                      </Badge>
                    ))}
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t text-xs">
                  <span>
                    {cvModalFaculty.email && (
                      <a
                        href={`mailto:${cvModalFaculty.email}`}
                        className="font-semibold text-[#0D4785] dark:text-primary hover:underline"
                      >
                        {cvModalFaculty.email}
                      </a>
                    )}
                    {cvModalFaculty.officePhone && ` · ${cvModalFaculty.officePhone}`}
                  </span>
                  {cvModalFaculty.profileUrl && (
                    <a
                      href={cvModalFaculty.profileUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-bold text-[#0D4785] dark:text-primary hover:underline"
                    >
                      RU Official Profile <ArrowUpRight className="h-3.5 w-3.5" />
                    </a>
                  )}
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* PUBLISH DEPARTMENT NOTICE MODAL */}
      <Dialog open={noticeOpen} onOpenChange={setNoticeOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Publish Department Notice</DialogTitle>
            <DialogDescription>
              Post an official notice from the Teacher Panel. Public notices also appear on the main PESS website.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setPublishingNotice(true);
              try {
                const res = await fetch("/api/notices", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    title: noticeTitle,
                    body: noticeBody,
                    category: noticeCategory,
                    targetBatch: noticeTargetBatch,
                    isPublic: noticePublic,
                  }),
                });
                const data = await res.json();
                if (!res.ok || !data.ok) {
                  toast({
                    title: "Failed to publish notice",
                    description: data.error || "Check your input",
                    variant: "error",
                  });
                  return;
                }
                toast({
                  title: "Notice Published!",
                  description: "Visible on the Notice Board & Public Website.",
                  variant: "success",
                });
                setNoticeTitle("");
                setNoticeBody("");
                setNoticeOpen(false);
                loadNotices();
              } finally {
                setPublishingNotice(false);
              }
            }}
            className="space-y-3 mt-1"
          >
            <div>
              <label className="text-xs font-semibold">Notice Title</label>
              <Input
                required
                value={noticeTitle}
                onChange={(e) => setNoticeTitle(e.target.value)}
                placeholder="e.g. 3Y1S Practical Exam Schedule Update"
                className="mt-1 h-9 text-xs"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="text-xs font-semibold">Category</label>
                <select
                  value={noticeCategory}
                  onChange={(e) => setNoticeCategory(e.target.value as typeof noticeCategory)}
                  className="mt-1 w-full h-9 rounded-md border border-input bg-background px-2.5 text-xs"
                >
                  <option value="GENERAL">GENERAL</option>
                  <option value="CLASS">CLASS</option>
                  <option value="EXAM">EXAM</option>
                  <option value="PRACTICAL">PRACTICAL</option>
                  <option value="URGENT">URGENT</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold">Target Batch</label>
                <select
                  value={noticeTargetBatch}
                  onChange={(e) => setNoticeTargetBatch(e.target.value)}
                  className="mt-1 w-full h-9 rounded-md border border-input bg-background px-2.5 text-xs"
                >
                  <option value="ALL">All Batches</option>
                  <option value="1Y2S">1Y2S</option>
                  <option value="2Y1S">2Y1S</option>
                  <option value="3Y1S">3Y1S</option>
                  <option value="4Y1S">4Y1S</option>
                  <option value="MSc">MSc</option>
                </select>
              </div>
            </div>
            <div>
              <label className="text-xs font-semibold">Notice Details</label>
              <textarea
                required
                rows={4}
                value={noticeBody}
                onChange={(e) => setNoticeBody(e.target.value)}
                placeholder="Write the full notice details..."
                className="mt-1 w-full rounded-md border border-input bg-background p-2.5 text-xs"
              />
            </div>
            <label className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer">
              <input
                type="checkbox"
                checked={noticePublic}
                onChange={(e) => setNoticePublic(e.target.checked)}
                className="rounded border-input"
              />
              Show on Main Public Website Notice Board
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setNoticeOpen(false)}>
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={publishingNotice}
                className="bg-[#0D4785] hover:bg-[#0A3566] text-white"
              >
                {publishingNotice ? "Publishing..." : "Publish Notice"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
