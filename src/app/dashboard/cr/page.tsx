"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  BellRing,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  Download,
  Loader2,
  MapPin,
  MessageSquare,
  Send,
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
  const [notices, setNotices] = useState<
    Array<{
      id: string;
      type: string;
      targetDate: string;
      newStartTime: string | null;
      newEndTime: string | null;
      reason: string | null;
      crAcknowledgedAt: string | null;
      acknowledgedByName: string | null;
      course: { id: string; code: string; title: string };
      teacher: { name: string };
      room: { roomNumber: string } | null;
    }>
  >([]);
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
      syllabusTopics: Array<{ completed: boolean }>;
      teacher: { name: string };
    }>
  >([]);
  const [rooms, setRooms] = useState<Array<{ id: string; roomNumber: string }>>(
    []
  );
  const [issues, setIssues] = useState<
    Array<{
      id: string;
      category: string;
      description: string;
      status: string;
      room: { roomNumber: string };
    }>
  >([]);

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
        setCourses(cJson.courses || []);
        if (cJson.courses?.[0]) setIssueCourseId(cJson.courses[0].id);
      }
      if (rJson.ok) {
        setRooms(rJson.rooms || []);
        if (rJson.rooms?.[0]) setIssueRoomId(rJson.rooms[0].id);
      }
      if (iJson.ok) setIssues((iJson.issues || []).slice(0, 6));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCrPortal();
  }, [loadCrPortal]);

  async function acknowledgeNotice(id: string) {
    try {
      const res = await fetch("/api/schedule-changes", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        toast({
          title: "Confirmation Failed",
          description: data.error || "Could not acknowledge notice",
          variant: "error",
        });
        return;
      }
      toast({
        title: "Confirmed & Teacher Notified!",
        description:
          "Course Teacher now sees a green checkmark confirming you informed the batch.",
        variant: "success",
      });
      loadCrPortal(selectedDate);
    } catch {
      toast({
        title: "Network Error",
        description: "Unable to confirm notice right now.",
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

  const unacknowledgedCount = notices.filter((n) => !n.crAcknowledgedAt).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              {t("Class Representative (CR) Portal", "ক্লাস রিপ্রেজেন্টেটিভ (CR) পোর্টাল")}
            </h1>
            {unacknowledgedCount > 0 && (
              <Badge variant="warning" className="animate-pulse whitespace-nowrap shrink-0">
                {unacknowledgedCount} New Notice
              </Badge>
            )}
          </div>
          <p className="text-sm text-muted-foreground">
            Live batch routine, 1-click teacher notice confirmation, PDF slides
            &amp; classroom issue reporting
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

      {/* 1. TEACHER NOTICES INBOX WITH 1-CLICK "CONFIRMED & INFORMED BATCH" */}
      <Card className="border-primary/25 shadow-sm">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-lg">
            <BellRing className="h-5 w-5 text-cyan-700" />
            {t(
              "Teacher Schedule Notices — Confirm & Relay to Batch",
              "শিক্ষকদের ক্লাস নোটিশ — ব্যাচকে জানিয়ে কনফার্ম করুন"
            )}
          </CardTitle>
          <CardDescription>
            Tap &ldquo;Confirmed &amp; Informed Batch&rdquo; after announcing to
            your classmates so the teacher receives an instant confirmation receipt.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {notices.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No teacher notices for your batch yet.
            </p>
          ) : (
            notices.slice(0, 8).map((n) => (
              <div
                key={n.id}
                className={`rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  !n.crAcknowledgedAt
                    ? "border-amber-400 bg-amber-50/60 dark:bg-amber-950/30"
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
                    By <strong>{n.teacher.name}</strong>
                    {n.room ? ` • Room: ${n.room.roomNumber}` : ""}
                    {n.reason ? ` • "${n.reason}"` : ""}
                  </p>
                </div>

                {n.crAcknowledgedAt ? (
                  <Badge variant="success" className="gap-1.5 py-1 px-3 shrink-0">
                    <CheckCircle2 className="h-4 w-4" />
                    Confirmed &amp; Informed Batch
                  </Badge>
                ) : (
                  <Button
                    size="sm"
                    variant="emerald"
                    className="shrink-0"
                    onClick={() => acknowledgeNotice(n.id)}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    Confirmed &amp; Informed Batch
                  </Button>
                )}
              </div>
            ))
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
                  Highlights cancelled, rescheduled, and extra classes automatically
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

          {/* Batch Courses Syllabus Progress */}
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

        {/* Right 5 Cols: Latest Converted PDFs + Quick Room/Projector Issue Report */}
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

          {/* Quick Classroom / Projector Issue Report */}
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
    </div>
  );
}
