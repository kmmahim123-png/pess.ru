"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  BellRing,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  Clock,
  Download,
  Loader2,
  MapPin,
  MessageSquare,
  PlusCircle,
  Search,
  Send,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatCourseLabel, formatTime12h } from "@/lib/utils";
import { useLanguage, useToast } from "@/components/providers/app-providers";
import {
  ChapterCtTracker,
  type ChapterTopicItem,
} from "@/components/course/chapter-ct-tracker";

function getTomorrowDateStr(): string {
  const d = new Date(Date.now() + 86400000);
  return d.toISOString().slice(0, 10);
}

interface NoticeItem {
  id: string;
  type: "CANCEL" | "RESCHEDULE" | "EXTRA";
  targetDate: string;
  newStartTime: string | null;
  newEndTime: string | null;
  reason: string | null;
  lessonTopic?: string | null;
  approvalStatus?: "PENDING_TEACHER" | "PENDING_CR" | "APPROVED_LIVE" | "REJECTED";
  proposedByRole?: string | null;
  teacherApprovedByName?: string | null;
  crAcknowledgedAt: string | null;
  acknowledgedByName: string | null;
  rejectedReason?: string | null;
  course: { id: string; code: string; title: string };
  teacher: { name: string };
  room: { roomNumber: string } | null;
}

export default function DedicatedCrPortalPage() {
  const { t } = useLanguage();
  const { toast } = useToast();

  const [loading, setLoading] = useState(true);
  const [selectedDate, setSelectedDate] = useState("");
  const [timeline, setTimeline] = useState<
    Array<{
      id: string;
      courseCode: string;
      courseTitle: string;
      teacherName: string;
      roomNumber: string;
      startTime: string;
      endTime: string;
      liveStatus: string;
      scheduleType: string;
      reason: string | null;
    }>
  >([]);
  const [notices, setNotices] = useState<NoticeItem[]>([]);
  const [materials, setMaterials] = useState<
    Array<{
      id: string;
      title: string;
      pdfFileUrl: string | null;
      originalFileUrl: string;
      fileType: string;
      createdAt: string;
      course: { code: string };
      teacher: { name: string };
    }>
  >([]);
  const [courses, setCourses] = useState<
    Array<{
      id: string;
      code: string;
      title: string;
      syllabusTopics: ChapterTopicItem[];
      teacher: { id?: string; name: string; isExternal?: boolean };
      coTeachers?: Array<{ teacher: { id: string; name: string; isExternal?: boolean } }>;
    }>
  >([]);
  const [rooms, setRooms] = useState<Array<{ id: string; roomNumber: string }>>([]);
  const [issues, setIssues] = useState<
    Array<{
      id: string;
      category: string;
      description: string;
      status: string;
      room: { roomNumber: string };
    }>
  >([]);

  // CR Room Proposal Form (sends to Teacher for Approval -> then LIVE to students)
  const [propCourseId, setPropCourseId] = useState("");
  const [propType, setPropType] = useState<"EXTRA" | "RESCHEDULE" | "CANCEL">("EXTRA");
  const [propDate, setPropDate] = useState(getTomorrowDateStr());
  const [propStart, setPropStart] = useState("10:00");
  const [propEnd, setPropEnd] = useState("11:00");
  const [propRoomId, setPropRoomId] = useState("");
  const [propReason, setPropReason] = useState("");
  const [propLessonTopic, setPropLessonTopic] = useState("");
  const [propDirectPublish, setPropDirectPublish] = useState(false);
  const [freeRooms, setFreeRooms] = useState<Array<{ id: string; roomNumber: string; capacity: number; hasProjector: boolean }>>([]);
  const [occupiedRooms, setOccupiedRooms] = useState<
    Array<{
      id: string;
      roomNumber: string;
      conflict: { courseCode: string; batchName: string; time: string };
    }>
  >([]);
  const [findingRooms, setFindingRooms] = useState(false);
  const [submittingProposal, setSubmittingProposal] = useState(false);

  // Quick Issue Report Form
  const [issueRoomId, setIssueRoomId] = useState("");
  const [issueCourseId, setIssueCourseId] = useState("");
  const [issueCategory, setIssueCategory] = useState("PROJECTOR");
  const [issueDesc, setIssueDesc] = useState("");
  const [submittingIssue, setSubmittingIssue] = useState(false);

  const loadCrPortal = useCallback(async (dateOverride?: string) => {
    setLoading(true);
    try {
      const dashUrl = dateOverride
        ? `/api/dashboard?date=${encodeURIComponent(dateOverride)}`
        : "/api/dashboard";
      const [dRes, nRes, mRes, cRes, rRes, iRes] = await Promise.all([
        fetch(dashUrl),
        fetch("/api/schedule-changes"),
        fetch("/api/materials"),
        fetch("/api/courses"),
        fetch("/api/rooms"),
        fetch("/api/issues"),
      ]);
      const [dJson, nJson, mJson, cJson, rJson, iJson] = await Promise.all([
        dRes.json(),
        nRes.json(),
        mRes.json(),
        cRes.json(),
        rRes.json(),
        iRes.json(),
      ]);

      if (dJson.ok) {
        setTimeline(dJson.timeline || []);
        if (!dateOverride) setSelectedDate(dJson.selectedDate);
      }
      if (nJson.ok) setNotices(nJson.changes || []);
      if (mJson.ok) setMaterials((mJson.materials || []).slice(0, 8));
      if (cJson.ok) {
        const list = cJson.courses || [];
        setCourses(list);
        if (list[0]) {
          setIssueCourseId((prev) => prev || list[0].id);
          setPropCourseId((prev) => prev || list[0].id);
        }
      }
      if (rJson.ok) {
        const rList = rJson.rooms || [];
        setRooms(rList);
        if (rList[0]) {
          setIssueRoomId((prev) => prev || rList[0].id);
          setPropRoomId((prev) => prev || rList[0].id);
        }
      }
      if (iJson.ok) setIssues((iJson.issues || []).slice(0, 6));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCrPortal();
  }, [loadCrPortal]);

  async function findFreeRoomsForProposal() {
    if (!propDate || !propStart || !propEnd) return;
    setFindingRooms(true);
    try {
      const res = await fetch(
        `/api/rooms/free?date=${encodeURIComponent(propDate)}&startTime=${encodeURIComponent(
          propStart
        )}&endTime=${encodeURIComponent(propEnd)}`
      );
      const data = await res.json();
      if (!res.ok || !data.ok) {
        toast({
          title: "Room Check Failed",
          description: data.error || "Could not check room availability",
          variant: "error",
        });
        return;
      }
      const list = data.freeRooms || [];
      setFreeRooms(list);
      setOccupiedRooms(data.occupiedRooms || []);
      if (list[0]) {
        setPropRoomId(list[0].id);
      }
      toast({
        title: `${list.length} Free Room(s) Found`,
        description:
          list.length > 0
            ? `Zero conflict on ${propDate} (${propStart}–${propEnd}).`
            : "No rooms free at this slot. Try another time.",
        variant: list.length > 0 ? "success" : "default",
      });
    } finally {
      setFindingRooms(false);
    }
  }

  async function handleProposeSchedule(e: React.FormEvent) {
    e.preventDefault();
    if (!propCourseId || !propDate) return;
    if (propType !== "CANCEL" && (!propRoomId || !propStart || !propEnd)) {
      toast({
        title: "Missing Details",
        description: "Pick a free room, start time, and end time.",
        variant: "error",
      });
      return;
    }

    setSubmittingProposal(true);
    try {
      const res = await fetch("/api/schedule-changes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: propType,
          courseId: propCourseId,
          targetDate: propDate,
          originalDate: propType === "RESCHEDULE" ? propDate : undefined,
          newStartTime: propType === "CANCEL" ? undefined : propStart,
          newEndTime: propType === "CANCEL" ? undefined : propEnd,
          roomId: propType === "CANCEL" ? undefined : propRoomId,
          reason: propReason.trim() || undefined,
          lessonTopic: propLessonTopic.trim() || undefined,
          publishDirectly: propDirectPublish,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        toast({
          title: "Proposal Failed",
          description: data.error || "Could not send proposal to teacher",
          variant: "error",
        });
        return;
      }
      toast({
        title: propDirectPublish
          ? "Published Live Directly to Your Batch!"
          : "Sent to Teacher(s) for Approval!",
        description: propDirectPublish
          ? `All students of your batch have been notified (Teacher informed FYI).`
          : `Once the Course Teacher approves, it will go LIVE to all students of your batch.`,
        variant: "success",
      });
      setPropReason("");
      setPropLessonTopic("");
      setPropDirectPublish(false);
      loadCrPortal(selectedDate);
    } catch {
      toast({
        title: "Network Error",
        description: "Unable to send proposal right now.",
        variant: "error",
      });
    } finally {
      setSubmittingProposal(false);
    }
  }

  async function handleNoticeDecision(id: string, action: "APPROVE" | "REJECT") {
    try {
      const res = await fetch("/api/schedule-changes", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id,
          action,
          ...(action === "REJECT"
            ? { rejectedReason: "Batch has a room/time conflict. Please adjust." }
            : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        toast({
          title: "Action Failed",
          description: data.error || "Could not update notice",
          variant: "error",
        });
        return;
      }
      toast({
        title:
          action === "APPROVE"
            ? "Confirmed & Published Live to Batch!"
            : "Notice Declined",
        description:
          action === "APPROVE"
            ? `Teacher & ${data.notifiedStudentsCount ?? 0} batch student(s) have been notified.`
            : "Course Teacher has been notified to adjust.",
        variant: action === "APPROVE" ? "success" : "default",
      });
      loadCrPortal(selectedDate);
    } catch {
      toast({
        title: "Network Error",
        description: "Unable to update notice right now.",
        variant: "error",
      });
    }
  }

  async function handleReportIssue(e: React.FormEvent) {
    e.preventDefault();
    if (!issueRoomId || !issueDesc.trim()) return;
    setSubmittingIssue(true);
    try {
      const res = await fetch("/api/issues", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          roomId: issueRoomId,
          courseId: issueCourseId || null,
          category: issueCategory,
          description: issueDesc,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        toast({
          title: "Report Failed",
          description: data.error || "Could not submit classroom issue",
          variant: "error",
        });
        return;
      }
      toast({
        title: "Classroom Issue Reported!",
        description: "Department Admin & Course Teacher have been alerted.",
        variant: "success",
      });
      setIssueDesc("");
      loadCrPortal(selectedDate);
    } catch {
      toast({
        title: "Network Error",
        description: "Unable to submit issue report right now.",
        variant: "error",
      });
    } finally {
      setSubmittingIssue(false);
    }
  }

  const waitingForCrCount = notices.filter(
    (n) => n.approvalStatus === "PENDING_CR" || (!n.approvalStatus && !n.crAcknowledgedAt)
  ).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              {t("Class Representative (CR) Portal", "ক্লাস রিপ্রেজেন্টেটিভ (CR) পোর্টাল")}
            </h1>
            {waitingForCrCount > 0 && (
              <Badge variant="warning" className="animate-pulse whitespace-nowrap shrink-0">
                {waitingForCrCount} Needs CR Approval
              </Badge>
            )}
          </div>
          <p className="text-sm text-muted-foreground">
            Propose free rooms to teachers, approve teacher notices before going live to students, and manage your batch
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Input
            type="date"
            value={selectedDate}
            onChange={(e) => {
              setSelectedDate(e.target.value);
              loadCrPortal(e.target.value);
            }}
            className="w-40 h-9 text-xs"
          />
          <Button asChild size="sm" variant="teal">
            <Link href="/dashboard/messages">
              <MessageSquare className="h-4 w-4" />
              Message Teachers
            </Link>
          </Button>
        </div>
      </div>

      {/* 0. CR PROPOSES ROOM / CLASS -> WAITS FOR TEACHER APPROVAL -> LIVE TO STUDENTS */}
      <Card className="border-emerald-400/60 bg-emerald-50/40 dark:bg-emerald-950/20 shadow-sm">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-lg">
            <PlusCircle className="h-5 w-5 text-emerald-700" />
            {t(
              "Propose Class & Room to Teacher (2-Way Approval)",
              "স্যার/ম্যামের অনুমোদনের জন্য রুম ও ক্লাস প্রস্তাব করুন"
            )}
          </CardTitle>
          <CardDescription>
            Standard booking priority: <strong>Master&apos;s → 4th Year → 3rd Year → 2nd Year → 1st Year</strong>. Click <strong>Find Free Rooms</strong> to see which rooms are already booked before choosing.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleProposeSchedule} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              <select
                value={propCourseId}
                onChange={(e) => setPropCourseId(e.target.value)}
                className="flex h-9 w-full rounded-lg border border-input bg-background px-2.5 text-xs"
                required
              >
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code} — {c.teacher.name}
                    {c.coTeachers && c.coTeachers.length > 0
                      ? ` (+${c.coTeachers.length} co)`
                      : ""}
                  </option>
                ))}
              </select>

              <select
                value={propType}
                onChange={(e) =>
                  setPropType(e.target.value as "EXTRA" | "RESCHEDULE" | "CANCEL")
                }
                className="flex h-9 w-full rounded-lg border border-input bg-background px-2.5 text-xs"
              >
                <option value="EXTRA">Extra / Arranged Class</option>
                <option value="RESCHEDULE">Reschedule / Room Change</option>
                <option value="CANCEL">Request Class Cancel</option>
              </select>

              <Input
                type="date"
                value={propDate}
                onChange={(e) => setPropDate(e.target.value)}
                className="h-9 text-xs"
                required
              />

              <div className="flex gap-1.5">
                <Input
                  type="time"
                  value={propStart}
                  onChange={(e) => setPropStart(e.target.value)}
                  className="h-9 text-xs"
                  disabled={propType === "CANCEL"}
                />
                <Input
                  type="time"
                  value={propEnd}
                  onChange={(e) => setPropEnd(e.target.value)}
                  className="h-9 text-xs"
                  disabled={propType === "CANCEL"}
                />
              </div>
            </div>

            {propType !== "CANCEL" && (
              <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={findFreeRoomsForProposal}
                  disabled={findingRooms}
                  className="shrink-0"
                >
                  {findingRooms ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Search className="h-3.5 w-3.5" />
                  )}
                  Find Free Rooms
                </Button>
                <select
                  value={propRoomId}
                  onChange={(e) => setPropRoomId(e.target.value)}
                  className="flex h-9 flex-1 rounded-lg border border-input bg-background px-2.5 text-xs"
                  required
                >
                  {(freeRooms.length > 0 ? freeRooms : rooms).map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.roomNumber}
                      {freeRooms.length > 0 ? " (FREE ✓)" : ""}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {occupiedRooms.length > 0 && (
              <div className="rounded-lg border border-amber-300/70 bg-amber-50/70 dark:bg-amber-950/30 p-2.5 text-[11px] space-y-1">
                <p className="font-bold text-amber-900 dark:text-amber-200">
                  Already Booked Rooms ({propDate}, {propStart}–{propEnd}):
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {occupiedRooms.map((r) => (
                    <span
                      key={r.id}
                      className="inline-flex items-center gap-1 rounded bg-white dark:bg-card border border-amber-300 px-2 py-0.5 text-amber-950 dark:text-amber-100"
                    >
                      <strong>{r.roomNumber}:</strong> {r.conflict.courseCode} ({r.conflict.batchName})
                    </span>
                  ))}
                </div>
              </div>
            )}

            <Input
              placeholder="Tomorrow's lesson topic / what students should prepare (optional)..."
              value={propLessonTopic}
              onChange={(e) => setPropLessonTopic(e.target.value)}
              className="h-9 text-xs"
            />

            <label className="flex items-center gap-2 text-xs font-medium text-foreground cursor-pointer">
              <input
                type="checkbox"
                checked={propDirectPublish}
                onChange={(e) => setPropDirectPublish(e.target.checked)}
              />
              <span>
                Publish directly to my batch (skip teacher wait — teacher still gets FYI alert)
              </span>
            </label>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <Input
                placeholder="Note for teacher (e.g. Room 302 confirmed with Dept Office)"
                value={propReason}
                onChange={(e) => setPropReason(e.target.value)}
                className="h-9 text-xs flex-1"
              />
              <Button
                type="submit"
                size="sm"
                variant="emerald"
                disabled={submittingProposal}
                className="shrink-0"
              >
                {submittingProposal ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-3.5 w-3.5" />
                )}
                {propDirectPublish ? "Publish Directly to Batch" : "Send to Teacher for Approval"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* 1. TWO-WAY APPROVAL INBOX */}
      <Card className="border-primary/25 shadow-sm">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-lg">
            <BellRing className="h-5 w-5 text-cyan-700" />
            {t(
              "Schedule Approval Queue & Live Notices",
              "অনুমোদনের অপেক্ষায় ও লাইভ ক্লাস নোটিশ"
            )}
          </CardTitle>
          <CardDescription>
            Both Teacher &amp; CR must approve before an update goes LIVE to students in your batch.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {notices.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No proposals or notices for your batch yet.
            </p>
          ) : (
            notices.slice(0, 12).map((n) => {
              const status =
                n.approvalStatus ||
                (n.crAcknowledgedAt ? "APPROVED_LIVE" : "PENDING_CR");
              return (
                <div
                  key={n.id}
                  className={`rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    status === "PENDING_CR"
                      ? "border-amber-400 bg-amber-50/60 dark:bg-amber-950/30"
                      : status === "PENDING_TEACHER"
                      ? "border-blue-300 bg-blue-50/50 dark:bg-blue-950/20"
                      : status === "REJECTED"
                      ? "border-red-300 bg-red-50/40 dark:bg-red-950/20"
                      : "bg-card"
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        variant={
                          n.type === "CANCEL"
                            ? "destructive"
                            : n.type === "EXTRA"
                            ? "success"
                            : "warning"
                        }
                      >
                        {n.type}
                      </Badge>
                      <span className="font-extrabold text-sm">
                        {formatCourseLabel(n.course.code, n.course.title)}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        • {n.targetDate.slice(0, 10)}
                        {n.newStartTime
                          ? ` (${formatTime12h(n.newStartTime)}–${formatTime12h(
                              n.newEndTime
                            )})`
                          : ""}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Teacher: <strong>{n.teacher.name}</strong>
                      {n.room ? ` • Room: ${n.room.roomNumber}` : ""}
                      {n.reason ? ` • "${n.reason}"` : ""}
                      {status === "REJECTED" && n.rejectedReason
                        ? ` • Declined: ${n.rejectedReason}`
                        : ""}
                    </p>
                    {n.lessonTopic && (
                      <p className="text-xs text-[#0D4785] font-medium">
                        📖 Topic / Prep: {n.lessonTopic}
                      </p>
                    )}
                  </div>

                  {status === "PENDING_CR" ? (
                    <div className="flex items-center gap-2 shrink-0">
                      <Button
                        size="sm"
                        variant="emerald"
                        onClick={() => handleNoticeDecision(n.id, "APPROVE")}
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        Approve &amp; Publish Live
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="text-destructive border-destructive/40"
                        onClick={() => handleNoticeDecision(n.id, "REJECT")}
                      >
                        <XCircle className="h-4 w-4" />
                      </Button>
                    </div>
                  ) : status === "PENDING_TEACHER" ? (
                    <Badge variant="secondary" className="gap-1.5 py-1 px-3 shrink-0 bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-200">
                      <Clock className="h-3.5 w-3.5" />
                      Waiting for Teacher Approval
                    </Badge>
                  ) : status === "REJECTED" ? (
                    <Badge variant="destructive" className="gap-1.5 py-1 px-3 shrink-0">
                      <XCircle className="h-3.5 w-3.5" />
                      Declined
                    </Badge>
                  ) : (
                    <Badge variant="success" className="gap-1.5 py-1 px-3 shrink-0">
                      <CheckCircle2 className="h-4 w-4" />
                      Live to Students
                    </Badge>
                  )}
                </div>
              );
            })
          )}
        </CardContent>
      </Card>

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Left 7 Cols: Batch Live Daily Routine + Syllabus Progress */}
        <div className="lg:col-span-7 min-w-0 space-y-5">
          <Card>
            <CardHeader className="pb-3 flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-base flex items-center gap-2">
                  <CalendarClock className="h-5 w-5 text-primary" />
                  Batch Live Daily Routine ({selectedDate})
                </CardTitle>
                <CardDescription>
                  Only shows updates confirmed by both Teacher &amp; CR
                </CardDescription>
              </div>
              <Button asChild variant="outline" size="sm">
                <Link href="/dashboard/routine">Weekly Grid</Link>
              </Button>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {loading ? (
                <div className="py-10 flex justify-center">
                  <Loader2 className="h-6 w-6 animate-spin text-primary" />
                </div>
              ) : timeline.length === 0 ? (
                <p className="text-sm text-muted-foreground py-6 text-center">
                  No classes scheduled on {selectedDate}.
                </p>
              ) : (
                timeline.map((item) => (
                  <div
                    key={item.id}
                    className={`rounded-xl border p-3.5 text-sm ${
                      item.liveStatus === "CANCELLED"
                        ? "bg-red-50/50 dark:bg-red-950/25 border-red-300 opacity-80"
                        : item.scheduleType === "EXTRA"
                        ? "bg-emerald-50/50 dark:bg-emerald-950/25 border-emerald-400"
                        : "bg-card"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-primary">
                        {formatTime12h(item.startTime)} –{" "}
                        {formatTime12h(item.endTime)}
                      </span>
                      <div className="flex gap-1.5">
                        {item.scheduleType === "EXTRA" && (
                          <Badge variant="success">EXTRA CLASS</Badge>
                        )}
                        {item.scheduleType === "RESCHEDULED" && (
                          <Badge variant="warning">RESCHEDULED</Badge>
                        )}
                        <Badge
                          variant={
                            item.liveStatus === "CANCELLED"
                              ? "destructive"
                              : item.liveStatus === "ONGOING"
                              ? "success"
                              : "secondary"
                          }
                        >
                          {item.liveStatus}
                        </Badge>
                      </div>
                    </div>
                    <p
                      className={`font-bold mt-1 ${
                        item.liveStatus === "CANCELLED" ? "line-through" : ""
                      }`}
                    >
                      {formatCourseLabel(item.courseCode, item.courseTitle)}
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5 flex items-center gap-3">
                      <span className="inline-flex items-center gap-1 font-semibold text-foreground">
                        <MapPin className="h-3.5 w-3.5 text-cyan-700" />
                        {item.roomNumber}
                      </span>
                      <span>• {item.teacherName}</span>
                    </p>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">
                Batch Course Syllabus Progress
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {courses.map((c) => {
                const list = Array.isArray(c.syllabusTopics)
                  ? c.syllabusTopics
                  : [];
                const done = list.filter((x) => x.completed).length;
                const pct =
                  list.length > 0 ? Math.round((done / list.length) * 100) : 0;
                return (
                  <div key={c.id} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold">
                        {formatCourseLabel(c.code, c.title)} ({c.teacher.name})
                      </span>
                      <span className="font-extrabold text-primary">{pct}%</span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-muted overflow-hidden">
                      <div
                        className="h-full bg-cyan-600"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </div>

        {/* Right 5 Cols: Latest PDFs + Issue Report */}
        <div className="lg:col-span-5 min-w-0 space-y-5">
          <Card>
            <CardHeader className="pb-3 flex flex-row items-center justify-between">
              <CardTitle className="text-base flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-primary" />
                Latest Slides &amp; PDFs
              </CardTitle>
              <Button asChild variant="ghost" size="sm" className="text-xs">
                <Link href="/dashboard/materials">All Slides &rarr;</Link>
              </Button>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {materials.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No slides uploaded for your batch yet.
                </p>
              ) : (
                materials.map((m) => (
                  <div
                    key={m.id}
                    className="rounded-lg border p-3 text-xs flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <Badge variant="secondary" className="mb-1">
                        {m.course.code}
                      </Badge>
                      <p className="font-bold truncate">{m.title}</p>
                      <p className="text-muted-foreground">{m.teacher.name}</p>
                    </div>
                    <Button asChild size="sm" variant="teal" className="shrink-0">
                      <a
                        href={m.pdfFileUrl || m.originalFileUrl}
                        download
                        target="_blank"
                        rel="noreferrer"
                      >
                        <Download className="h-3.5 w-3.5" />
                        PDF
                      </a>
                    </Button>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card className="border-amber-300/70 dark:border-amber-800/70">
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-amber-600" />
                Quick Classroom / Projector Issue Report
              </CardTitle>
              <CardDescription>
                Notify Course Teacher &amp; Department Office if a projector is
                faulty or a classroom is locked.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <form onSubmit={handleReportIssue} className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={issueRoomId}
                    onChange={(e) => setIssueRoomId(e.target.value)}
                    className="flex h-9 w-full max-w-full min-w-0 rounded-lg border border-input bg-background px-2.5 text-xs"
                  >
                    {rooms.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.roomNumber}
                      </option>
                    ))}
                  </select>
                  <select
                    value={issueCategory}
                    onChange={(e) => setIssueCategory(e.target.value)}
                    className="flex h-9 w-full max-w-full min-w-0 rounded-lg border border-input bg-background px-2.5 text-xs"
                  >
                    <option value="PROJECTOR">Projector / HDMI</option>
                    <option value="LOCKED_ROOM">Room Locked</option>
                    <option value="AUDIO_MIC">Speaker / Mic</option>
                    <option value="POWER_FAN">Power / Fan / Light</option>
                    <option value="OTHER">Other Issue</option>
                  </select>
                </div>

                <select
                  value={issueCourseId}
                  onChange={(e) => setIssueCourseId(e.target.value)}
                  className="flex h-9 w-full max-w-full min-w-0 rounded-lg border border-input bg-background px-2.5 text-xs"
                >
                  <option value="">Notify Admin Only (General)</option>
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      Also Alert Teacher: {c.code} ({c.teacher.name})
                    </option>
                  ))}
                </select>

                <Input
                  placeholder="Describe issue (e.g. Room 302 locked before 9:00 AM class)"
                  value={issueDesc}
                  onChange={(e) => setIssueDesc(e.target.value)}
                  required
                />

                <Button
                  type="submit"
                  size="sm"
                  className="w-full"
                  disabled={submittingIssue}
                >
                  {submittingIssue ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-3.5 w-3.5" />
                  )}
                  Send Issue Alert
                </Button>
              </form>

              {issues.length > 0 && (
                <div className="pt-2 border-t space-y-1.5">
                  <p className="text-[11px] font-bold uppercase text-muted-foreground">
                    Recent Issue Reports
                  </p>
                  {issues.slice(0, 3).map((iss) => (
                    <div
                      key={iss.id}
                      className="flex items-center justify-between gap-2 min-w-0 text-xs rounded border p-2"
                    >
                      <span className="truncate min-w-0 flex-1 pr-2">
                        <strong>{iss.room.roomNumber}:</strong> {iss.description}
                      </span>
                      <Badge
                        variant={
                          iss.status === "RESOLVED" ? "success" : "warning"
                        }
                        className="shrink-0"
                      >
                        {iss.status}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
      {/* 2. CHAPTERS, CO-TEACHER SPLIT & CT QUESTION BANK */}
      {courses.length > 0 && (
        <ChapterCtTracker
          courses={courses}
          onUpdated={() => loadCrPortal(selectedDate)}
        />
      )}
    </div>
  );
}
