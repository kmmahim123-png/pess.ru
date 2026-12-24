"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  CalendarDays,
  CalendarRange,
  CheckCircle2,
  FlaskConical,
  LayoutGrid,
  Loader2,
  MapPin,
  MessageSquareText,
  PenLine,
  Plus,
  Projector,
  Search,
  Sparkles,
  Table2,
  Trash2,
  Users,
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
import {
  DAY_LABELS,
  formatCourseLabel,
  formatTime12h,
  getDhakaNow,
  getNextDateForDayOfWeek,
  RU_DAYS,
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

interface RoutineSlotItem {
  id: string;
  courseId: string;
  teacherId: string;
  batchId: string;
  roomId: string;
  dayOfWeek: string;
  startTime: string;
  endTime: string;
  course: { id: string; code: string; title: string };
  teacher: { id: string; name: string; designation: string | null };
  batch: { id: string; name: string; yearSemester: string };
  room: { id: string; roomNumber: string; hasProjector: boolean; isLab: boolean };
}

interface FreeRoomResult {
  id: string;
  roomNumber: string;
  building: string;
  capacity: number;
  hasProjector: boolean;
  isLab: boolean;
  issues?: Array<{ id: string; category: string; description: string }>;
  conflict?: {
    reason: string;
    courseCode: string;
    teacherName: string;
    batchName: string;
    time: string;
  };
}

const MATRIX_PERIODS = [
  { key: "07:00", label: "07:00 - 10:00", session: "Morning" },
  { key: "10:00", label: "10:00 - 11:00", session: "Day" },
  { key: "11:00", label: "11:00 - 12:00", session: "Day" },
  { key: "12:00", label: "12:00 - 01:00", session: "Day" },
  { key: "LUNCH", label: "01:00 - 02:00", session: "Break" },
  { key: "14:00", label: "02:00 - 03:00", session: "Afternoon" },
  { key: "15:00", label: "03:00 - 04:00", session: "Afternoon" },
];

const CALENDAR_SLOTS = [
  { key: "07:00", label: "07:00 AM", sub: "Morning", rangeStart: "07:00", rangeEnd: "10:00" },
  { key: "10:00", label: "10:00 AM", sub: "Period 1", rangeStart: "10:00", rangeEnd: "11:00" },
  { key: "11:00", label: "11:00 AM", sub: "Period 2", rangeStart: "11:00", rangeEnd: "12:00" },
  { key: "12:00", label: "12:00 PM", sub: "Period 3", rangeStart: "12:00", rangeEnd: "13:00" },
  { key: "LUNCH", label: "01:00 PM", sub: "Break", rangeStart: "13:00", rangeEnd: "14:00" },
  { key: "14:00", label: "02:00 PM", sub: "Afternoon 1", rangeStart: "14:00", rangeEnd: "15:00" },
  { key: "15:00", label: "03:00 PM", sub: "Afternoon 2", rangeStart: "15:00", rangeEnd: "18:00" },
];

function extractShortCode(name: string): string {
  const m = name.match(/\(([A-Z0-9]{2,4})\)/);
  if (m) return m[1];
  return name
    .split(" ")
    .filter((w) => !["Prof.", "Dr.", "Mr.", "Mrs.", "Md."].includes(w))
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
}

function shortRoomLabel(roomNumber: string): string {
  const m = roomNumber.match(/Room\s*(\d+)/i);
  if (m) return `(${m[1]})`;
  if (/ground|gym/i.test(roomNumber)) return "(Ground)";
  return `(${roomNumber})`;
}

export default function RoutineAndFreeRoomPage() {
  const { t } = useLanguage();
  const { toast } = useToast();

  const [tab, setTab] = useState<"routine" | "free" | "changes">("routine");
  const [viewMode, setViewMode] = useState<"calendar" | "matrix" | "cards">("calendar");
  const [role, setRole] = useState<string>("");
  const [userId, setUserId] = useState<string>("");

  const [slots, setSlots] = useState<RoutineSlotItem[]>([]);
  const [teachers, setTeachers] = useState<Array<{ id: string; name: string }>>([]);
  const [batches, setBatches] = useState<
    Array<{
      id: string;
      name: string;
      yearSemester: string;
      crs?: Array<{ id: string; name: string; phone: string }>;
    }>
  >([]);
  const [rooms, setRooms] = useState<Array<{ id: string; roomNumber: string }>>([]);
  const [courses, setCourses] = useState<
    Array<{ id: string; code: string; title: string; batch: { name: string } }>
  >([]);
  const [recentChanges, setRecentChanges] = useState<Array<Record<string, unknown>>>([]);

  const [filterTeacher, setFilterTeacher] = useState("");
  const [filterBatch, setFilterBatch] = useState("");
  const [filterRoom, setFilterRoom] = useState("");
  const [loading, setLoading] = useState(true);

  // Quick Manual Add Slot Panel (Available to BOTH Teachers & Admin!)
  const [showManualForm, setShowManualForm] = useState(false);
  const [newCourseId, setNewCourseId] = useState("__CUSTOM__");
  const [newCourseCode, setNewCourseCode] = useState("");
  const [newCourseTitle, setNewCourseTitle] = useState("");
  const [newBatchId, setNewBatchId] = useState("");
  const [newRoomId, setNewRoomId] = useState("");
  const [newTeacherId, setNewTeacherId] = useState("");
  const [newDay, setNewDay] = useState("SUN");
  const [newStart, setNewStart] = useState("10:00");
  const [newEnd, setNewEnd] = useState("11:00");

  // Smart Free Room Finder State
  const [finderDate, setFinderDate] = useState(() => getDhakaNow().dateStr);
  const [finderStart, setFinderStart] = useState("10:00");
  const [finderEnd, setFinderEnd] = useState("11:00");
  const [onlyProjector, setOnlyProjector] = useState(false);
  const [onlyLab, setOnlyLab] = useState(false);
  const [minCapacity, setMinCapacity] = useState("0");
  const [freeRooms, setFreeRooms] = useState<FreeRoomResult[]>([]);
  const [occupiedRooms, setOccupiedRooms] = useState<FreeRoomResult[]>([]);
  const [searchingFree, setSearchingFree] = useState(false);

  // Reschedule / Cancel / Extra Class Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [modalSeed, setModalSeed] = useState<ScheduleModalSeed | null>(null);

  // 1-Click Quick SMS Modal
  const [smsOpen, setSmsOpen] = useState(false);
  const [smsSeed, setSmsSeed] = useState<QuickSmsSeed | null>(null);

  function openQuickSmsForSlot(slot: RoutineSlotItem) {
    const batchObj = batches.find((b) => b.id === slot.batchId);
    setSmsSeed({
      courseId: slot.courseId,
      courseCode: slot.course.code,
      courseTitle: slot.course.title,
      batchId: slot.batchId,
      batchName: slot.batch.name,
      roomNumber: slot.room.roomNumber,
      startTime: slot.startTime,
      endTime: slot.endTime,
      dateLabel: DAY_LABELS[slot.dayOfWeek]?.en || slot.dayOfWeek,
      batchCrs: batchObj?.crs || [],
    });
    setSmsOpen(true);
  }

  const loadRoutine = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (filterTeacher) qs.set("teacherId", filterTeacher);
      if (filterBatch) qs.set("batchId", filterBatch);
      if (filterRoom) qs.set("roomId", filterRoom);

      const [rRes, cRes, meRes] = await Promise.all([
        fetch(`/api/routine?${qs.toString()}`),
        fetch("/api/courses"),
        fetch("/api/auth/me"),
      ]);
      const rData = await rRes.json();
      const cData = await cRes.json();
      const meData = await meRes.json();

      if (meData.ok && meData.user) {
        setRole(meData.user.role);
        setUserId(meData.user.id);
        setNewTeacherId((p) => p || meData.user.id);
      }

      if (rData.ok) {
        setSlots(rData.slots || []);
        setTeachers(rData.teachers || []);
        setBatches(rData.batches || []);
        setRooms(rData.rooms || []);
        setRecentChanges(rData.recentChanges || []);
        if (rData.rooms?.[0]) setNewRoomId((p) => p || rData.rooms[0].id);
        if (rData.batches?.[0]) setNewBatchId((p) => p || rData.batches[0].id);
      }
      if (cData.ok) {
        setCourses(cData.courses || []);
      }
    } finally {
      setLoading(false);
    }
  }, [filterTeacher, filterBatch, filterRoom]);

  useEffect(() => {
    loadRoutine();
  }, [loadRoutine]);

  const searchFreeRooms = useCallback(async () => {
    setSearchingFree(true);
    try {
      const qs = new URLSearchParams({
        date: finderDate,
        startTime: finderStart,
        endTime: finderEnd,
        hasProjector: String(onlyProjector),
        isLab: String(onlyLab),
        minCapacity: minCapacity || "0",
      });
      const res = await fetch(`/api/rooms/free?${qs.toString()}`);
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.ok) {
        setFreeRooms(data.freeRooms || []);
        setOccupiedRooms(data.occupiedRooms || []);
      } else {
        setFreeRooms([]);
        setOccupiedRooms([]);
        toast({
          title: "Invalid Search Parameters",
          description: data.error || "Please check date and time range.",
          variant: "error",
        });
      }
    } catch {
      setFreeRooms([]);
      setOccupiedRooms([]);
      toast({
        title: "Network Error",
        description: "Unable to check room availability right now.",
        variant: "error",
      });
    } finally {
      setSearchingFree(false);
    }
  }, [finderDate, finderStart, finderEnd, onlyProjector, onlyLab, minCapacity, toast]);

  useEffect(() => {
    if (tab === "free") {
      searchFreeRooms();
    }
  }, [tab, searchFreeRooms]);

  async function handleManualCreateSlot(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/routine", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        courseId: newCourseId !== "__CUSTOM__" ? newCourseId : undefined,
        courseCode:
          newCourseId === "__CUSTOM__" ? newCourseCode.trim() : undefined,
        courseTitle:
          newCourseId === "__CUSTOM__"
            ? newCourseTitle.trim() || newCourseCode.trim()
            : undefined,
        batchId: newBatchId,
        roomId: newRoomId,
        teacherId: role === "ADMIN" ? newTeacherId : undefined,
        dayOfWeek: newDay,
        startTime: newStart,
        endTime: newEnd,
      }),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      toast({
        title: "Routine Conflict / Validation Error",
        description: data.error || "Could not add routine slot",
        variant: "error",
      });
      return;
    }
    toast({
      title: "Routine Slot Added Manually!",
      description: `${data.slot.course.code} added on ${newDay} (${formatTime12h(
        newStart
      )}–${formatTime12h(newEnd)}).`,
      variant: "success",
    });
    setNewCourseCode("");
    setNewCourseTitle("");
    loadRoutine();
  }

  async function handleDeleteSlot(id: string) {
    if (!window.confirm("Remove this class slot from the weekly routine?")) {
      return;
    }
    const res = await fetch(`/api/routine?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      toast({ title: "Slot Removed", variant: "success" });
      loadRoutine();
    } else {
      const data = await res.json().catch(() => ({}));
      toast({
        title: "Delete Failed",
        description: data.error || "Could not remove routine slot",
        variant: "error",
      });
    }
  }

  async function handleDeleteScheduleChange(id: string) {
    if (!window.confirm("Undo and remove this schedule change notice?")) {
      return;
    }
    try {
      const res = await fetch(`/api/schedule-changes?id=${id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        toast({ title: "Schedule Change Removed", variant: "success" });
        loadRoutine();
      } else {
        const data = await res.json().catch(() => ({}));
        toast({
          title: "Undo Failed",
          description: data.error || "Could not remove schedule change",
          variant: "error",
        });
      }
    } catch {
      toast({
        title: "Network Error",
        description: "Unable to remove schedule change right now.",
        variant: "error",
      });
    }
  }

  const myOrAllCourses =
    role === "TEACHER"
      ? courses.filter(
          (c) =>
            (c as unknown as { teacher?: { id: string } }).teacher?.id === userId
        )
      : courses;

  const visibleBatches = filterBatch
    ? batches.filter((b) => b.id === filterBatch)
    : batches;

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-semibold tracking-tight text-foreground">
            {t(
              "Department Class Routine & Free Room Finder",
              "ডিপার্টমেন্ট ক্লাস রুটিন ও ফ্রি রুম ফাইন্ডার"
            )}
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
            B.Sc. (Hons) &amp; M.Sc. Class Routine · With effect from 20 December
            2026 · Dept. of Physical Education &amp; Sports Science, RU
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {(role === "ADMIN" || role === "TEACHER") && (
            <>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setTab("routine");
                  setShowManualForm((v) => !v);
                }}
              >
                <PenLine className="h-3.5 w-3.5" />
                Add Manually
              </Button>
              <Button
                asChild
                size="sm"
                className="bg-[#0B2239] hover:bg-[#133252] text-white"
              >
                <Link href="/dashboard/import?tab=ai">
                  <Sparkles className="h-3.5 w-3.5" />
                  AI Upload Routine
                </Link>
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Main Module Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <Button
            variant={tab === "routine" ? "default" : "outline"}
            size="sm"
            className={tab === "routine" ? "bg-[#0B2239] text-white" : ""}
            onClick={() => setTab("routine")}
          >
            <CalendarDays className="h-4 w-4" />
            {t("Master Routine", "মাস্টার রুটিন")}
          </Button>
          <Button
            variant={tab === "free" ? "default" : "outline"}
            size="sm"
            className={tab === "free" ? "bg-[#0B2239] text-white" : ""}
            onClick={() => setTab("free")}
          >
            <Search className="h-4 w-4" />
            {t("Free Room Finder", "ফাঁকা রুম খুঁজুন")}
          </Button>
          <Button
            variant={tab === "changes" ? "default" : "outline"}
            size="sm"
            className={tab === "changes" ? "bg-[#0B2239] text-white" : ""}
            onClick={() => setTab("changes")}
          >
            {t("Reschedule Log", "পরিবর্তন লগ")} ({recentChanges.length})
          </Button>
        </div>

        {tab === "routine" && (
          <div className="inline-flex flex-wrap rounded-lg border border-border bg-card p-0.5">
            <button
              type="button"
              onClick={() => setViewMode("calendar")}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition ${
                viewMode === "calendar"
                  ? "bg-[#0D4785] text-white"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <CalendarRange className="h-3.5 w-3.5" />
              Week Calendar
            </button>
            <button
              type="button"
              onClick={() => setViewMode("matrix")}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition ${
                viewMode === "matrix"
                  ? "bg-[#0D4785] text-white"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Table2 className="h-3.5 w-3.5" />
              Official RU Matrix
            </button>
            <button
              type="button"
              onClick={() => setViewMode("cards")}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition ${
                viewMode === "cards"
                  ? "bg-[#0D4785] text-white"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              5-Day Cards
            </button>
          </div>
        )}
      </div>

      {/* TAB 1: WEEKLY MASTER ROUTINE (SUN - THU) */}
      {tab === "routine" && (
        <div className="space-y-5">
          {/* Filters */}
          <Card className="ambient-shadow">
            <CardContent className="p-4 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-muted-foreground">
                  Filter by Teacher
                </label>
                <select
                  value={filterTeacher}
                  onChange={(e) => setFilterTeacher(e.target.value)}
                  className="flex h-9 w-full rounded-lg border border-input bg-background px-2.5 text-xs"
                >
                  <option value="">All Faculty Members ({teachers.length})</option>
                  {teachers.map((tr) => (
                    <option key={tr.id} value={tr.id}>
                      {tr.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-muted-foreground">
                  Filter by Class / Batch
                </label>
                <select
                  value={filterBatch}
                  onChange={(e) => setFilterBatch(e.target.value)}
                  className="flex h-9 w-full rounded-lg border border-input bg-background px-2.5 text-xs"
                >
                  <option value="">All Classes (1Y2S – MSc)</option>
                  {batches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-muted-foreground">
                  Filter by Room / Venue
                </label>
                <select
                  value={filterRoom}
                  onChange={(e) => setFilterRoom(e.target.value)}
                  className="flex h-9 w-full rounded-lg border border-input bg-background px-2.5 text-xs"
                >
                  <option value="">All Rooms &amp; Venues</option>
                  {rooms.map((rm) => (
                    <option key={rm.id} value={rm.id}>
                      {rm.roomNumber}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex gap-2">
                {role === "TEACHER" && (
                  <Button
                    variant="secondary"
                    size="sm"
                    className="flex-1"
                    onClick={() =>
                      setFilterTeacher((prev) => (prev === userId ? "" : userId))
                    }
                  >
                    {filterTeacher === userId ? "Show All" : "My Classes Only"}
                  </Button>
                )}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setFilterTeacher("");
                    setFilterBatch("");
                    setFilterRoom("");
                  }}
                >
                  Reset
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Inline Manual Add Slot Builder (For BOTH Teachers & Admin) */}
          {showManualForm && (role === "ADMIN" || role === "TEACHER") && (
            <Card className="border-[#0B2239]/25 bg-card ambient-shadow">
              <CardHeader className="pb-3 flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-base">
                    Add Class Manually to Master Routine
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Pick an existing course or type a custom course code —
                    conflict-checked automatically.
                  </CardDescription>
                </div>
                <Button asChild variant="ghost" size="sm" className="text-xs">
                  <Link href="/dashboard/import?tab=manual">
                    Open Full Multi-Row Manual Builder →
                  </Link>
                </Button>
              </CardHeader>
              <CardContent>
                <form
                  onSubmit={handleManualCreateSlot}
                  className="grid grid-cols-1 sm:grid-cols-6 gap-2.5 items-end"
                >
                  <div className="sm:col-span-2 space-y-1">
                    <label className="text-xs font-semibold">Course</label>
                    <select
                      value={newCourseId}
                      onChange={(e) => setNewCourseId(e.target.value)}
                      className="flex h-9 w-full rounded-lg border border-input bg-background px-2.5 text-xs"
                    >
                      <option value="__CUSTOM__">
                        + Type New / Custom Course Code
                      </option>
                      {myOrAllCourses.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.code} — {c.batch.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {newCourseId === "__CUSTOM__" && (
                    <>
                      <div className="space-y-1">
                        <label className="text-xs font-semibold">
                          Course Code
                        </label>
                        <Input
                          value={newCourseCode}
                          onChange={(e) => setNewCourseCode(e.target.value)}
                          placeholder="e.g. 3101: SN"
                          className="h-9 text-xs"
                          required
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-semibold">
                          Course Title
                        </label>
                        <Input
                          value={newCourseTitle}
                          onChange={(e) => setNewCourseTitle(e.target.value)}
                          placeholder="Sports Nutrition"
                          className="h-9 text-xs"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-semibold">Batch</label>
                        <select
                          value={newBatchId}
                          onChange={(e) => setNewBatchId(e.target.value)}
                          className="flex h-9 w-full rounded-lg border border-input bg-background px-2.5 text-xs"
                        >
                          {batches.map((b) => (
                            <option key={b.id} value={b.id}>
                              {b.yearSemester}
                            </option>
                          ))}
                        </select>
                      </div>
                    </>
                  )}

                  <div className="space-y-1">
                    <label className="text-xs font-semibold">Day</label>
                    <select
                      value={newDay}
                      onChange={(e) => setNewDay(e.target.value)}
                      className="flex h-9 w-full rounded-lg border border-input bg-background px-2.5 text-xs"
                    >
                      {RU_DAYS.map((d) => (
                        <option key={d} value={d}>
                          {DAY_LABELS[d].en}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold">Room</label>
                    <select
                      value={newRoomId}
                      onChange={(e) => setNewRoomId(e.target.value)}
                      className="flex h-9 w-full rounded-lg border border-input bg-background px-2.5 text-xs"
                    >
                      {rooms.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.roomNumber}
                        </option>
                      ))}
                    </select>
                  </div>

                  {role === "ADMIN" && (
                    <div className="space-y-1">
                      <label className="text-xs font-semibold">Teacher</label>
                      <select
                        value={newTeacherId}
                        onChange={(e) => setNewTeacherId(e.target.value)}
                        className="flex h-9 w-full rounded-lg border border-input bg-background px-2.5 text-xs"
                      >
                        {teachers.map((tr) => (
                          <option key={tr.id} value={tr.id}>
                            {extractShortCode(tr.name)} — {tr.name.split("(")[0].trim()}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-1.5">
                    <div className="space-y-1">
                      <label className="text-xs font-semibold">Start</label>
                      <Input
                        type="time"
                        value={newStart}
                        onChange={(e) => setNewStart(e.target.value)}
                        className="h-9 text-xs px-2"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-semibold">End</label>
                      <Input
                        type="time"
                        value={newEnd}
                        onChange={(e) => setNewEnd(e.target.value)}
                        className="h-9 text-xs px-2"
                      />
                    </div>
                  </div>

                  <Button
                    type="submit"
                    size="sm"
                    className="h-9 bg-[#0B2239] text-white"
                  >
                    <Plus className="h-4 w-4" /> Save Slot
                  </Button>
                </form>
              </CardContent>
            </Card>
          )}

          {loading ? (
            <div className="py-12 flex justify-center">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          ) : viewMode === "calendar" ? (
            /* ================= INTERACTIVE WEEK CALENDAR VIEW (SUN – THU, 07:00–16:00) ================= */
            <div className="bg-card border border-border rounded-xl overflow-hidden ambient-shadow">
              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse min-w-[920px] table-fixed">
                  <thead>
                    <tr className="bg-[#0D4785] text-white">
                      <th className="w-24 border border-white/15 px-2.5 py-3 text-left font-semibold">
                        Time
                      </th>
                      {RU_DAYS.map((day) => {
                        const cnt = slots.filter((s) => s.dayOfWeek === day).length;
                        return (
                          <th
                            key={day}
                            className="border border-white/15 px-2.5 py-2.5 text-left font-semibold"
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span>{DAY_LABELS[day].en}</span>
                              <span className="rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-bold tabular-nums">
                                {cnt}
                              </span>
                            </div>
                          </th>
                        );
                      })}
                    </tr>
                  </thead>
                  <tbody>
                    {CALENDAR_SLOTS.map((cSlot) => {
                      if (cSlot.key === "LUNCH") {
                        return (
                          <tr
                            key="cal-lunch"
                            className="bg-amber-50/75 dark:bg-amber-950/25"
                          >
                            <td className="border border-border px-2.5 py-2 font-bold text-[#8E590B] dark:text-amber-300 tabular-nums">
                              {cSlot.label}
                            </td>
                            <td
                              colSpan={RU_DAYS.length}
                              className="border border-border px-3 py-2 text-center text-xs font-semibold text-[#8E590B] dark:text-amber-300"
                            >
                              Lunch &amp; Prayer Break (01:00 PM – 02:00 PM)
                            </td>
                          </tr>
                        );
                      }

                      return (
                        <tr key={cSlot.key} className="align-top">
                          <td className="border border-border bg-[#F8FAFD] dark:bg-secondary/35 px-2.5 py-3">
                            <p className="font-bold text-foreground tabular-nums">
                              {cSlot.label}
                            </p>
                            <p className="text-[10px] text-muted-foreground">
                              {cSlot.sub}
                            </p>
                          </td>
                          {RU_DAYS.map((day) => {
                            const cellSlots = slots.filter(
                              (s) =>
                                s.dayOfWeek === day &&
                                s.startTime >= cSlot.rangeStart &&
                                s.startTime < cSlot.rangeEnd
                            );
                            return (
                              <td
                                key={`${cSlot.key}-${day}`}
                                className="border border-border p-1.5 min-h-[78px] bg-card"
                              >
                                {cellSlots.length === 0 ? (
                                  <span className="block py-4 text-center text-[11px] text-muted-foreground/30">
                                    —
                                  </span>
                                ) : (
                                  <div className="space-y-1.5">
                                    {cellSlots.map((slot) => {
                                      const canModify =
                                        role === "ADMIN" ||
                                        (role === "TEACHER" &&
                                          slot.teacherId === userId);
                                      const isMine = slot.teacherId === userId;
                                      return (
                                        <div
                                          key={slot.id}
                                          className={`rounded-lg border border-l-[3px] p-2 space-y-1 transition ${
                                            isMine
                                              ? "border-l-[#0D4785] bg-[#EBF3FC]/75 border-[#0D4785]/25 dark:bg-primary/15"
                                              : "border-l-[#00B4D8] bg-[#F8FAFD] dark:bg-secondary/45 border-border/80"
                                          }`}
                                        >
                                          <div className="flex items-center justify-between gap-1">
                                            <span className="text-[10px] font-bold text-[#0D4785] dark:text-primary tabular-nums whitespace-nowrap">
                                              {formatTime12h(slot.startTime)}–
                                              {formatTime12h(slot.endTime)}
                                            </span>
                                            <div className="flex items-center gap-1 shrink-0">
                                              {(role === "ADMIN" || role === "TEACHER") && (
                                                <CrContactButtons
                                                  crs={
                                                    batches.find((b) => b.id === slot.batchId)
                                                      ?.crs
                                                  }
                                                  variant="micro"
                                                  whatsappMessage={`Assalamu Alaikum, regarding ${slot.course.code} (${slot.batch.yearSemester}) on ${DAY_LABELS[slot.dayOfWeek]?.en || slot.dayOfWeek} at ${formatTime12h(
                                                    slot.startTime
                                                  )} in ${slot.room.roomNumber}.`}
                                                />
                                              )}
                                              {canModify && (
                                                <>
                                                  <button
                                                    type="button"
                                                    onClick={() =>
                                                      openQuickSmsForSlot(slot)
                                                    }
                                                    className="p-1 rounded bg-[#FEF3DC] text-[#8E590B] hover:bg-[#F5A623] hover:text-white dark:bg-amber-950/60 dark:text-amber-300 transition"
                                                    title="1-Click SMS & Push to Batch CR"
                                                  >
                                                    <MessageSquareText className="h-3 w-3" />
                                                  </button>
                                                  <button
                                                    type="button"
                                                    onClick={() =>
                                                      handleDeleteSlot(slot.id)
                                                    }
                                                    className="p-1 rounded text-muted-foreground hover:text-destructive transition"
                                                    title="Remove slot"
                                                  >
                                                    <Trash2 className="h-3 w-3" />
                                                  </button>
                                                </>
                                              )}
                                            </div>
                                          </div>

                                          <p
                                            className="font-bold text-foreground text-[11px] leading-snug truncate"
                                            title={formatCourseLabel(
                                              slot.course.code,
                                              slot.course.title
                                            )}
                                          >
                                            {slot.course.code}
                                          </p>
                                          <p className="text-[10px] text-muted-foreground truncate">
                                            {slot.room.roomNumber} ·{" "}
                                            {slot.batch.yearSemester} ·{" "}
                                            <strong className="text-[#137A55] dark:text-emerald-400">
                                              {extractShortCode(
                                                slot.teacher.name
                                              )}
                                            </strong>
                                          </p>

                                          {canModify && (
                                            <button
                                              type="button"
                                              onClick={() => {
                                                const nextSlotDate =
                                                  getNextDateForDayOfWeek(
                                                    slot.dayOfWeek
                                                  );
                                                setModalSeed({
                                                  mode: "RESCHEDULE",
                                                  routineSlotId: slot.id,
                                                  courseId: slot.courseId,
                                                  courseCode: slot.course.code,
                                                  originalDate: nextSlotDate,
                                                  targetDate: nextSlotDate,
                                                  startTime: slot.startTime,
                                                  endTime: slot.endTime,
                                                  roomId: slot.roomId,
                                                });
                                                setModalOpen(true);
                                              }}
                                              className="w-full text-center rounded bg-[#0D4785]/90 hover:bg-[#0D4785] text-white text-[9px] py-0.5 font-semibold transition"
                                            >
                                              Move / Cancel
                                            </button>
                                          )}
                                        </div>
                                      );
                                    })}
                                  </div>
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ) : viewMode === "matrix" ? (
            /* ================= OFFICIAL RU PESS MATRIX TABLE ================= */
            <div className="bg-card border border-border rounded-xl overflow-hidden ambient-shadow">
              <div className="overflow-x-auto">
                <table className="w-full text-[11px] border-collapse min-w-[1040px]">
                  <thead>
                    <tr className="bg-[#0B2239] text-white">
                      <th
                        rowSpan={2}
                        className="border border-slate-700 px-2.5 py-2 text-center font-semibold w-24"
                      >
                        Day
                      </th>
                      <th
                        rowSpan={2}
                        className="border border-slate-700 px-2 py-2 text-center font-semibold w-16"
                      >
                        Class
                      </th>
                      <th className="border border-slate-700 px-2 py-1.5 text-center font-semibold bg-[#133252]">
                        Session-I: Morning
                      </th>
                      <th
                        colSpan={3}
                        className="border border-slate-700 px-2 py-1.5 text-center font-semibold"
                      >
                        Session-II: Day
                      </th>
                      <th
                        rowSpan={2}
                        className="border border-slate-700 px-1.5 py-2 text-center font-semibold bg-[#1A3550] w-12"
                      >
                        Break
                      </th>
                      <th
                        colSpan={2}
                        className="border border-slate-700 px-2 py-1.5 text-center font-semibold bg-[#133252]"
                      >
                        Session-III: Afternoon
                      </th>
                    </tr>
                    <tr className="bg-secondary/80 text-foreground">
                      {MATRIX_PERIODS.filter((p) => p.key !== "LUNCH").map(
                        (p) => (
                          <th
                            key={p.key}
                            className="border border-border px-2 py-1.5 text-center font-semibold tabular-nums"
                          >
                            {p.label}
                          </th>
                        )
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {RU_DAYS.map((day, dayIdx) => {
                      const rowsToRender =
                        visibleBatches.length > 0 ? visibleBatches : batches;
                      return rowsToRender.map((batch, bIdx) => {
                        const batchDaySlots = slots.filter(
                          (s) => s.dayOfWeek === day && s.batchId === batch.id
                        );
                        const getSlotsForPeriod = (periodKey: string) => {
                          if (periodKey === "07:00") {
                            return batchDaySlots.filter(
                              (s) => s.startTime < "10:00"
                            );
                          }
                          if (periodKey === "10:00") {
                            return batchDaySlots.filter(
                              (s) => s.startTime >= "10:00" && s.startTime < "11:00"
                            );
                          }
                          if (periodKey === "11:00") {
                            return batchDaySlots.filter(
                              (s) => s.startTime >= "11:00" && s.startTime < "12:00"
                            );
                          }
                          if (periodKey === "12:00") {
                            return batchDaySlots.filter(
                              (s) => s.startTime >= "12:00" && s.startTime < "14:00"
                            );
                          }
                          if (periodKey === "14:00") {
                            return batchDaySlots.filter(
                              (s) => s.startTime >= "14:00" && s.startTime < "15:00"
                            );
                          }
                          if (periodKey === "15:00") {
                            return batchDaySlots.filter(
                              (s) =>
                                s.startTime >= "15:00" ||
                                (s.startTime >= "14:00" && s.startTime < "15:00" && s.endTime >= "16:00")
                            );
                          }
                          return batchDaySlots.filter(
                            (s) => s.startTime === periodKey
                          );
                        };
                        const hasThuAfternoonSlots = slots.some(
                          (s) => s.dayOfWeek === "THU" && s.startTime >= "14:00"
                        );

                        return (
                          <tr
                            key={`${day}-${batch.id}`}
                            className={
                              dayIdx % 2 === 1
                                ? "bg-secondary/15"
                                : "bg-card"
                            }
                          >
                            {bIdx === 0 && (
                              <td
                                rowSpan={rowsToRender.length}
                                className="border border-border px-2 py-2 text-center font-bold text-[#0B2239] dark:text-primary bg-secondary/40 align-middle"
                              >
                                {DAY_LABELS[day].en.toUpperCase()}
                              </td>
                            )}
                            <td className="border border-border px-2 py-2 text-center font-bold text-foreground bg-secondary/20">
                              {batch.yearSemester}
                            </td>

                            {MATRIX_PERIODS.map((period) => {
                              if (period.key === "LUNCH") {
                                if (bIdx === 0 && dayIdx === 0) {
                                  return (
                                    <td
                                      key="lunch-col"
                                      rowSpan={
                                        RU_DAYS.length * rowsToRender.length
                                      }
                                      className="border border-border bg-amber-50/70 dark:bg-amber-950/20 text-center align-middle px-1"
                                    >
                                      <div className="[writing-mode:vertical-rl] rotate-180 mx-auto text-[10px] font-semibold tracking-wider text-[#8E590B] dark:text-amber-300">
                                        Lunch &amp; Prayer Break (01:00 – 02:00 PM)
                                      </div>
                                    </td>
                                  );
                                }
                                return null;
                              }

                              // Thursday Afternoon Seminar/Workshop merged cell (only when no real Thu afternoon classes exist)
                              if (
                                day === "THU" &&
                                period.key === "14:00" &&
                                bIdx === 0 &&
                                !filterTeacher &&
                                !filterRoom &&
                                !hasThuAfternoonSlots
                              ) {
                                return (
                                  <td
                                    key="thu-seminar"
                                    colSpan={2}
                                    rowSpan={rowsToRender.length}
                                    className="border border-border bg-[#EBF2FC]/60 dark:bg-primary/10 text-center align-middle p-3"
                                  >
                                    <p className="font-bold text-xs text-[#0B2239] dark:text-primary">
                                      Seminar / Workshop
                                    </p>
                                    <p className="text-[10px] text-muted-foreground mt-0.5">
                                      Departmental Weekly Session (02:00 – 04:00 PM)
                                    </p>
                                  </td>
                                );
                              }
                              if (
                                day === "THU" &&
                                (period.key === "14:00" ||
                                  period.key === "15:00") &&
                                !filterTeacher &&
                                !filterRoom &&
                                !hasThuAfternoonSlots
                              ) {
                                return null;
                              }

                              const cellSlots = getSlotsForPeriod(period.key);
                              return (
                                <td
                                  key={period.key}
                                  className="border border-border p-1.5 align-top"
                                >
                                  {cellSlots.length === 0 ? (
                                    <span className="text-muted-foreground/30 block text-center">
                                      —
                                    </span>
                                  ) : (
                                    <div className="space-y-1">
                                      {cellSlots.map((slot) => {
                                        const canModify =
                                          role === "ADMIN" ||
                                          (role === "TEACHER" &&
                                            slot.teacherId === userId);
                                        const isMine = slot.teacherId === userId;
                                        return (
                                          <div
                                            key={slot.id}
                                            className={`rounded-md border px-1.5 py-1 transition group ${
                                              isMine
                                                ? "bg-[#EBF2FC] border-[#0B2239]/30 dark:bg-primary/15"
                                                : "bg-secondary/40 border-border/70"
                                            }`}
                                          >
                                            <div className="flex items-start justify-between gap-1">
                                              <span className="font-bold text-foreground leading-tight">
                                                {slot.course.code}
                                              </span>
                                              {canModify && (
                                                <button
                                                  type="button"
                                                  onClick={() =>
                                                    handleDeleteSlot(slot.id)
                                                  }
                                                  className="opacity-100 md:opacity-0 md:group-hover:opacity-100 text-muted-foreground hover:text-destructive transition"
                                                  title="Remove slot"
                                                >
                                                  <Trash2 className="h-3 w-3" />
                                                </button>
                                              )}
                                            </div>
                                            <div className="flex items-center justify-between gap-1 mt-0.5 text-[10px]">
                                              <span className="font-semibold text-[#137A55] dark:text-emerald-400">
                                                {extractShortCode(
                                                  slot.teacher.name
                                                )}
                                              </span>
                                              <span className="text-muted-foreground">
                                                {shortRoomLabel(
                                                  slot.room.roomNumber
                                                )}
                                              </span>
                                            </div>
                                            {canModify && (
                                              <div className="flex items-center gap-1 mt-1">
                                                <CrContactButtons
                                                  crs={
                                                    batches.find((b) => b.id === slot.batchId)
                                                      ?.crs
                                                  }
                                                  variant="micro"
                                                  whatsappMessage={`Assalamu Alaikum, regarding ${slot.course.code} (${slot.batch.yearSemester}) on ${DAY_LABELS[slot.dayOfWeek]?.en || slot.dayOfWeek} at ${formatTime12h(
                                                    slot.startTime
                                                  )}.`}
                                                />
                                                <button
                                                  type="button"
                                                  onClick={() =>
                                                    openQuickSmsForSlot(slot)
                                                  }
                                                  className="inline-flex items-center justify-center rounded bg-[#FEF3DC] hover:bg-[#F5A623] text-[#8E590B] hover:text-white px-1.5 py-0.5 text-[9px] font-bold transition"
                                                  title="Send 1-Click SMS to Batch CR"
                                                >
                                                  <MessageSquareText className="h-2.5 w-2.5" />
                                                </button>
                                                <button
                                                  type="button"
                                                  onClick={() => {
                                                    const nextSlotDate =
                                                      getNextDateForDayOfWeek(
                                                        slot.dayOfWeek
                                                      );
                                                    setModalSeed({
                                                      mode: "RESCHEDULE",
                                                      routineSlotId: slot.id,
                                                      courseId: slot.courseId,
                                                      courseCode: slot.course.code,
                                                      originalDate: nextSlotDate,
                                                      targetDate: nextSlotDate,
                                                      startTime: slot.startTime,
                                                      endTime: slot.endTime,
                                                      roomId: slot.roomId,
                                                    });
                                                    setModalOpen(true);
                                                  }}
                                                  className="block md:hidden md:group-hover:block flex-1 text-center rounded bg-[#0D4785] text-white text-[9px] py-0.5 font-medium"
                                                >
                                                  Move / Cancel
                                                </button>
                                              </div>
                                            )}
                                          </div>
                                        );
                                      })}
                                    </div>
                                  )}
                                </td>
                              );
                            })}
                          </tr>
                        );
                      });
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            /* ================= 5-DAY COLUMN CARDS VIEW ================= */
            <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
              {RU_DAYS.map((day) => {
                const daySlots = slots.filter((s) => s.dayOfWeek === day);
                return (
                  <Card key={day} className="flex flex-col ambient-shadow">
                    <div className="bg-[#0B2239] text-white px-3.5 py-2.5 rounded-t-xl flex items-center justify-between">
                      <span className="font-semibold text-sm">
                        {t(DAY_LABELS[day].en, DAY_LABELS[day].bn)}
                      </span>
                      <Badge variant="secondary" className="text-[10px]">
                        {daySlots.length}
                      </Badge>
                    </div>
                    <CardContent className="p-3 space-y-2.5 flex-1">
                      {daySlots.length === 0 ? (
                        <p className="text-xs text-muted-foreground text-center py-6">
                          No classes
                        </p>
                      ) : (
                        daySlots.map((slot) => {
                          const canModify =
                            role === "ADMIN" ||
                            (role === "TEACHER" && slot.teacherId === userId);
                          return (
                            <div
                              key={slot.id}
                              className="rounded-lg border bg-secondary/30 hover:bg-secondary/60 p-2.5 text-xs space-y-1.5 transition"
                            >
                              <div className="flex items-center justify-between gap-1">
                                <span className="font-mono font-bold text-[11px] text-[#0B2239] dark:text-primary">
                                  {formatTime12h(slot.startTime)} –{" "}
                                  {formatTime12h(slot.endTime)}
                                </span>
                                {canModify && (
                                  <button
                                    onClick={() => handleDeleteSlot(slot.id)}
                                    className="text-muted-foreground hover:text-destructive"
                                    title="Delete slot"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                )}
                              </div>
                              <p className="font-bold text-sm">
                                {slot.course.code}
                              </p>
                              <p className="text-[11px] text-muted-foreground line-clamp-2">
                                {slot.course.title}
                              </p>
                              <div className="pt-1 border-t space-y-0.5 text-[11px]">
                                <p className="font-semibold text-[#137A55] dark:text-emerald-400">
                                  {slot.room.roomNumber}
                                </p>
                                <p className="text-muted-foreground truncate">
                                  {slot.batch.name}
                                </p>
                                <p className="text-muted-foreground truncate">
                                  {slot.teacher.name}
                                </p>
                              </div>

                              {canModify && (
                                <div className="flex items-center gap-1.5 mt-1">
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    className="h-7 px-2 text-[11px] border-amber-300 text-[#8E590B] hover:bg-[#FEF3DC] dark:text-amber-300"
                                    onClick={() => openQuickSmsForSlot(slot)}
                                    title="1-Click SMS & Push to Batch CR"
                                  >
                                    <MessageSquareText className="h-3 w-3" />
                                    SMS
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    className="flex-1 h-7 text-[11px]"
                                    onClick={() => {
                                      const nextSlotDate =
                                        getNextDateForDayOfWeek(slot.dayOfWeek);
                                      setModalSeed({
                                        mode: "RESCHEDULE",
                                        routineSlotId: slot.id,
                                        courseId: slot.courseId,
                                        courseCode: slot.course.code,
                                        originalDate: nextSlotDate,
                                        targetDate: nextSlotDate,
                                        startTime: slot.startTime,
                                        endTime: slot.endTime,
                                        roomId: slot.roomId,
                                      });
                                      setModalOpen(true);
                                    }}
                                  >
                                    Cancel / Reschedule
                                  </Button>
                                </div>
                              )}
                            </div>
                          );
                        })
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: SMART FREE ROOM FINDER */}
      {tab === "free" && (
        <div className="space-y-5">
          <Card className="ambient-shadow">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg">
                Smart Conflict-Free Room Finder
              </CardTitle>
              <CardDescription>
                Cross-checks the official RU PESS Routine, vacated
                cancellations, and any ad-hoc Extra / Rescheduled bookings on
                your chosen date.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-1 sm:grid-cols-6 gap-3 items-end">
              <div className="space-y-1">
                <label className="text-xs font-semibold">Date</label>
                <Input
                  type="date"
                  value={finderDate}
                  onChange={(e) => setFinderDate(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold">Start Time</label>
                <Input
                  type="time"
                  value={finderStart}
                  onChange={(e) => setFinderStart(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold">End Time</label>
                <Input
                  type="time"
                  value={finderEnd}
                  onChange={(e) => setFinderEnd(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold">Min Capacity</label>
                <Input
                  type="number"
                  min={0}
                  value={minCapacity}
                  onChange={(e) => setMinCapacity(e.target.value)}
                  placeholder="e.g. 40"
                />
              </div>
              <div className="flex flex-col gap-1.5 pb-1 text-xs">
                <label className="inline-flex items-center gap-2 cursor-pointer font-medium">
                  <input
                    type="checkbox"
                    checked={onlyProjector}
                    onChange={(e) => setOnlyProjector(e.target.checked)}
                  />
                  Has Projector
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer font-medium">
                  <input
                    type="checkbox"
                    checked={onlyLab}
                    onChange={(e) => setOnlyLab(e.target.checked)}
                  />
                  Lab / Ground Only
                </label>
              </div>
              <Button
                onClick={searchFreeRooms}
                disabled={searchingFree}
                className="bg-[#0B2239] text-white"
              >
                {searchingFree ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Search className="h-4 w-4" />
                )}
                Find Rooms
              </Button>
            </CardContent>
          </Card>

          <div className="space-y-3">
            <h2 className="text-base font-semibold flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-[#137A55]" />
              Available Free Rooms ({freeRooms.length})
            </h2>

            {freeRooms.length === 0 ? (
              <Card>
                <CardContent className="p-6 text-center text-sm text-muted-foreground">
                  No free rooms match your selected time slot and filters.
                </CardContent>
              </Card>
            ) : (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {freeRooms.map((room) => (
                  <Card
                    key={room.id}
                    className="border-emerald-300/70 dark:border-emerald-800/70 ambient-shadow"
                  >
                    <CardContent className="p-4 space-y-3">
                      <div className="flex items-start justify-between">
                        <div>
                          <h3 className="font-semibold text-base flex items-center gap-1.5">
                            <MapPin className="h-4 w-4 text-[#137A55]" />
                            {room.roomNumber}
                          </h3>
                          <p className="text-xs text-muted-foreground">
                            {room.building}
                          </p>
                        </div>
                        <Badge variant="success">FREE</Badge>
                      </div>

                      <div className="flex flex-wrap gap-1.5 text-xs">
                        <Badge variant="secondary" className="gap-1">
                          <Users className="h-3 w-3" /> Cap: {room.capacity}
                        </Badge>
                        {room.hasProjector && (
                          <Badge variant="info" className="gap-1">
                            <Projector className="h-3 w-3" /> Projector
                          </Badge>
                        )}
                        {room.isLab && (
                          <Badge variant="warning" className="gap-1">
                            <FlaskConical className="h-3 w-3" /> Practical / Lab
                          </Badge>
                        )}
                      </div>

                      {room.issues && room.issues.length > 0 && (
                        <p className="text-[11px] rounded bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 px-2 py-1">
                          Reported Issue: {room.issues[0].description}
                        </p>
                      )}

                      {(role === "TEACHER" || role === "ADMIN") && (
                        <Button
                          size="sm"
                          className="w-full bg-[#0B2239] text-white"
                          onClick={() => {
                            setModalSeed({
                              mode: "EXTRA",
                              courseId: myOrAllCourses[0]?.id,
                              targetDate: finderDate,
                              startTime: finderStart,
                              endTime: finderEnd,
                              roomId: room.id,
                            });
                            setModalOpen(true);
                          }}
                        >
                          Book Extra Class Here
                        </Button>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </div>

          {occupiedRooms.length > 0 && (
            <div className="space-y-2 pt-2">
              <h3 className="text-sm font-semibold text-muted-foreground">
                Occupied Rooms During {formatTime12h(finderStart)} –{" "}
                {formatTime12h(finderEnd)} ({occupiedRooms.length})
              </h3>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {occupiedRooms.map((rm) => (
                  <div
                    key={rm.id}
                    className="rounded-xl border border-dashed p-3 text-xs bg-secondary/30 space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold">{rm.roomNumber}</span>
                      <Badge variant="destructive">OCCUPIED</Badge>
                    </div>
                    {rm.conflict && (
                      <p className="text-muted-foreground">
                        {rm.conflict.courseCode} ({rm.conflict.batchName}) ·{" "}
                        {rm.conflict.teacherName} · {rm.conflict.time}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: RECENT SCHEDULE CHANGES & CR ACKNOWLEDGEMENTS */}
      {tab === "changes" && (
        <Card className="ambient-shadow">
          <CardHeader>
            <CardTitle>
              Live Class Cancellations, Reschedules &amp; Extra Classes
            </CardTitle>
            <CardDescription>
              Real-time log with Batch CR acknowledgement status
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {recentChanges.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No recent schedule changes found.
              </p>
            ) : (
              recentChanges.map((item) => {
                const ch = item as {
                  id: string;
                  type: string;
                  targetDate: string;
                  newStartTime: string | null;
                  newEndTime: string | null;
                  reason: string | null;
                  crAcknowledgedAt: string | null;
                  acknowledgedByName: string | null;
                  course: { code: string; title: string };
                  batch: { name: string };
                  teacher: { id?: string; name: string };
                  room: { roomNumber: string } | null;
                  teacherId?: string;
                };
                const canUndoChange =
                  role === "ADMIN" ||
                  (role === "TEACHER" &&
                    (ch.teacherId === userId || ch.teacher?.id === userId));
                return (
                  <div
                    key={ch.id}
                    className="rounded-xl border p-4 flex flex-wrap items-center justify-between gap-3 text-sm"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge
                          variant={
                            ch.type === "CANCEL"
                              ? "destructive"
                              : ch.type === "EXTRA"
                              ? "success"
                              : "warning"
                          }
                        >
                          {ch.type}
                        </Badge>
                        <span className="font-semibold">
                          {formatCourseLabel(ch.course.code, ch.course.title)}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          ({ch.batch.name})
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Date: <strong>{ch.targetDate.slice(0, 10)}</strong>
                        {ch.newStartTime
                          ? ` · ${formatTime12h(ch.newStartTime)}–${formatTime12h(
                              ch.newEndTime
                            )}`
                          : ""}
                        {ch.room ? ` · ${ch.room.roomNumber}` : ""} · By{" "}
                        {ch.teacher.name}
                      </p>
                      {ch.reason && (
                        <p className="text-xs italic text-muted-foreground">
                          Reason: {ch.reason}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {ch.crAcknowledgedAt ? (
                        <Badge variant="success">
                          CR Confirmed ({ch.acknowledgedByName})
                        </Badge>
                      ) : (
                        <Badge variant="warning">Pending CR Ack</Badge>
                      )}
                      {canUndoChange && (
                        <button
                          type="button"
                          onClick={() => handleDeleteScheduleChange(ch.id)}
                          className="p-1.5 rounded-md text-muted-foreground hover:text-destructive hover:bg-secondary/60 transition"
                          title="Undo / Delete schedule notice"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>
      )}

      <ScheduleChangeModal
        open={modalOpen}
        onOpenChange={setModalOpen}
        seed={modalSeed}
        courses={myOrAllCourses}
        onSuccess={() => {
          loadRoutine();
          if (tab === "free") searchFreeRooms();
        }}
      />

      <QuickSmsModal
        open={smsOpen}
        onOpenChange={setSmsOpen}
        seed={smsSeed}
      />
    </div>
  );
}
