"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Briefcase,
  Calendar,
  CheckCircle2,
  Clock,
  GraduationCap,
  Loader2,
  MapPin,
  Plus,
  Trash2,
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

interface DutyItem {
  id: string;
  category:
    | "EXAM_COMMITTEE"
    | "INVIGILATION"
    | "SCRIPT_DEADLINE"
    | "MEETING"
    | "VIVA";
  title: string;
  description: string | null;
  dueDateTime: string;
  location: string | null;
  isCompleted: boolean;
  teacher: { id: string; name: string };
}

interface ThesisItem {
  id: string;
  studentName: string;
  rollNumber: string;
  batchName: string;
  topicTitle: string;
  status: string;
  nextMeetingAt: string | null;
  notes: string | null;
}

const DUTY_CATEGORIES = [
  { value: "ALL", label: "All Duties" },
  { value: "EXAM_COMMITTEE", label: "Exam Committee & Moderation" },
  { value: "INVIGILATION", label: "Invigilation (Hall Guard)" },
  { value: "SCRIPT_DEADLINE", label: "Script Evaluation Deadlines" },
  { value: "MEETING", label: "Academic / Seminar Meetings" },
  { value: "VIVA", label: "Viva-Voce Board" },
];

const THESIS_STAGES = [
  "PROPOSAL",
  "DATA_COLLECTION",
  "ANALYSIS",
  "DRAFT_REVIEW",
  "SUBMITTED",
  "DEFENDED",
];

export default function DutiesAndThesisPage() {
  const { t } = useLanguage();
  const { toast } = useToast();

  const [tab, setTab] = useState<"duties" | "thesis">("duties");
  const [duties, setDuties] = useState<DutyItem[]>([]);
  const [thesisList, setThesisList] = useState<ThesisItem[]>([]);
  const [filterCat, setFilterCat] = useState("ALL");
  const [loading, setLoading] = useState(true);

  // Add Duty Form
  const [dCategory, setDCategory] =
    useState<DutyItem["category"]>("EXAM_COMMITTEE");
  const [dTitle, setDTitle] = useState("");
  const [dDesc, setDDesc] = useState("");
  const [dDateTime, setDDateTime] = useState("");
  const [dLocation, setDLocation] = useState("");

  // Add Thesis Student Form
  const [sName, setSName] = useState("");
  const [sRoll, setSRoll] = useState("");
  const [sBatch, setSBatch] = useState("Master's (MS 2023-24)");
  const [sTopic, setSTopic] = useState("");
  const [sStatus, setSStatus] = useState("PROPOSAL");
  const [sNextMeet, setSNextMeet] = useState("");
  const [sNotes, setSNotes] = useState("");

  // Inline Edit Thesis Notes / Next Meeting
  const [editingThesisId, setEditingThesisId] = useState<string | null>(null);
  const [editNotes, setEditNotes] = useState("");
  const [editNextMeet, setEditNextMeet] = useState("");

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [dRes, tRes] = await Promise.all([
        fetch(`/api/duties?category=${filterCat}`),
        fetch("/api/thesis"),
      ]);
      const dJson = await dRes.json();
      const tJson = await tRes.json();
      if (dJson.ok) setDuties(dJson.duties || []);
      if (tJson.ok) setThesisList(tJson.thesisStudents || []);
    } finally {
      setLoading(false);
    }
  }, [filterCat]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function handleAddDuty(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/duties", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        category: dCategory,
        title: dTitle,
        description: dDesc,
        dueDateTime: dDateTime,
        location: dLocation,
      }),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      toast({
        title: "Could Not Add Duty",
        description: data.error || "Check input fields",
        variant: "error",
      });
      return;
    }
    toast({ title: "Departmental Duty Scheduled!", variant: "success" });
    setDTitle("");
    setDDesc("");
    setDLocation("");
    loadAll();
  }

  async function toggleDutyComplete(id: string, isCompleted: boolean) {
    try {
      const res = await fetch("/api/duties", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, isCompleted: !isCompleted }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        toast({
          title: "Update Failed",
          description: data.error || "Could not update duty status",
          variant: "error",
        });
        return;
      }
      loadAll();
    } catch {
      toast({
        title: "Network Error",
        description: "Unable to update duty status.",
        variant: "error",
      });
    }
  }

  async function deleteDuty(id: string) {
    if (!window.confirm("Delete this departmental duty?")) return;
    try {
      const res = await fetch(`/api/duties?id=${id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        toast({
          title: "Delete Failed",
          description: data.error || "Could not delete duty",
          variant: "error",
        });
        return;
      }
      toast({ title: "Duty Deleted", variant: "success" });
      loadAll();
    } catch {
      toast({
        title: "Network Error",
        description: "Unable to delete duty.",
        variant: "error",
      });
    }
  }

  async function handleAddThesis(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/thesis", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        studentName: sName,
        rollNumber: sRoll,
        batchName: sBatch,
        topicTitle: sTopic,
        status: sStatus,
        nextMeetingAt: sNextMeet || null,
        notes: sNotes || null,
      }),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      toast({
        title: "Could Not Add Thesis Student",
        description: data.error || "Check inputs",
        variant: "error",
      });
      return;
    }
    toast({ title: "Thesis Student Added!", variant: "success" });
    setSName("");
    setSRoll("");
    setSTopic("");
    setSNotes("");
    loadAll();
  }

  async function updateThesisMilestone(
    id: string,
    updates: Record<string, unknown>
  ) {
    try {
      const res = await fetch("/api/thesis", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, ...updates }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        toast({
          title: "Update Failed",
          description: data.error || "Could not update supervision record",
          variant: "error",
        });
        return;
      }
      toast({ title: "Supervision Record Updated", variant: "success" });
      setEditingThesisId(null);
      loadAll();
    } catch {
      toast({
        title: "Network Error",
        description: "Unable to update thesis record.",
        variant: "error",
      });
    }
  }

  async function deleteThesisStudent(id: string, studentName: string) {
    if (!window.confirm(`Remove thesis supervisee "${studentName}"?`)) return;
    try {
      const res = await fetch(`/api/thesis?id=${id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        toast({
          title: "Delete Failed",
          description: data.error || "Could not delete supervisee",
          variant: "error",
        });
        return;
      }
      toast({ title: "Supervisee Removed", variant: "success" });
      loadAll();
    } catch {
      toast({
        title: "Network Error",
        description: "Unable to delete supervisee.",
        variant: "error",
      });
    }
  }

  function getCountdownBadge(iso: string, completed: boolean) {
    if (completed) return <Badge variant="success">Completed</Badge>;
    const diffMs = new Date(iso).getTime() - Date.now();
    if (diffMs < 0) return <Badge variant="destructive">Past Due</Badge>;
    const days = Math.floor(diffMs / 86400000);
    const hrs = Math.floor((diffMs % 86400000) / 3600000);
    if (days === 0)
      return <Badge variant="warning">Due in {hrs}h (Today)</Badge>;
    if (days <= 3)
      return (
        <Badge variant="warning">
          In {days}d {hrs}h
        </Badge>
      );
    return <Badge variant="info">In {days} days</Badge>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            {t(
              "Departmental Duties & Thesis Supervision",
              "বিভাগীয় দায়িত্ব, পরীক্ষা কমিটি ও থিসিস সুপারভিশন"
            )}
          </h1>
          <p className="text-sm text-muted-foreground">
            Exam Committees, Invigilation (Hall Guard), Script Deadlines, Viva
            Boards &amp; M.S. Research
          </p>
        </div>

        <div className="flex gap-2">
          <Button
            size="sm"
            variant={tab === "duties" ? "default" : "outline"}
            onClick={() => setTab("duties")}
          >
            <Briefcase className="h-4 w-4" />
            Duties &amp; Exam Calendar ({duties.length})
          </Button>
          <Button
            size="sm"
            variant={tab === "thesis" ? "default" : "outline"}
            onClick={() => setTab("thesis")}
          >
            <GraduationCap className="h-4 w-4" />
            Thesis Supervision ({thesisList.length})
          </Button>
        </div>
      </div>

      {/* TAB 1: FACULTY DUTIES & EXAM CALENDAR */}
      {tab === "duties" && (
        <div className="space-y-5">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">
                Schedule New Departmental Duty / Exam Deadline
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={handleAddDuty}
                className="grid grid-cols-1 sm:grid-cols-6 gap-3 items-end"
              >
                <div className="space-y-1">
                  <label className="text-xs font-bold">Category</label>
                  <select
                    value={dCategory}
                    onChange={(e) =>
                      setDCategory(e.target.value as DutyItem["category"])
                    }
                    className="flex h-10 w-full rounded-lg border border-input bg-background px-2.5 text-xs"
                  >
                    <option value="EXAM_COMMITTEE">Exam Committee</option>
                    <option value="INVIGILATION">Invigilation (Hall Guard)</option>
                    <option value="SCRIPT_DEADLINE">Script Submission</option>
                    <option value="MEETING">Academic Meeting</option>
                    <option value="VIVA">Viva-Voce Board</option>
                  </select>
                </div>
                <div className="sm:col-span-2 space-y-1">
                  <label className="text-xs font-bold">Title</label>
                  <Input
                    placeholder="e.g. 3rd Year Hall Guard Duty / Script Deadline"
                    value={dTitle}
                    onChange={(e) => setDTitle(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold">Date &amp; Time</label>
                  <Input
                    type="datetime-local"
                    value={dDateTime}
                    onChange={(e) => setDDateTime(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold">Room / Venue</label>
                  <Input
                    placeholder="e.g. Room 302"
                    value={dLocation}
                    onChange={(e) => setDLocation(e.target.value)}
                  />
                </div>
                <Button type="submit">
                  <Plus className="h-4 w-4" /> Add Duty
                </Button>
                <div className="sm:col-span-6 space-y-1">
                  <label className="text-xs font-bold text-muted-foreground">
                    Description / Instructions (Optional)
                  </label>
                  <Input
                    placeholder="Optional committee instructions, script bundle notes, or agenda..."
                    value={dDesc}
                    onChange={(e) => setDDesc(e.target.value)}
                  />
                </div>
              </form>
            </CardContent>
          </Card>

          <div className="flex flex-wrap gap-1.5">
            {DUTY_CATEGORIES.map((c) => (
              <Button
                key={c.value}
                size="sm"
                variant={filterCat === c.value ? "default" : "outline"}
                onClick={() => setFilterCat(c.value)}
              >
                {c.label}
              </Button>
            ))}
          </div>

          {loading ? (
            <div className="py-12 flex justify-center">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          ) : duties.length === 0 ? (
            <Card>
              <CardContent className="p-8 text-center text-sm text-muted-foreground">
                No faculty duties scheduled in this category.
              </CardContent>
            </Card>
          ) : (
            <div className="grid md:grid-cols-2 gap-4">
              {duties.map((d) => (
                <Card
                  key={d.id}
                  className={d.isCompleted ? "opacity-65 bg-muted/30" : ""}
                >
                  <CardContent className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant="secondary">
                          {d.category.replace(/_/g, " ")}
                        </Badge>
                        {getCountdownBadge(d.dueDateTime, d.isCompleted)}
                      </div>
                      <button
                        onClick={() => deleteDuty(d.id)}
                        className="text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <h3
                      className={`font-bold text-base ${
                        d.isCompleted ? "line-through" : ""
                      }`}
                    >
                      {d.title}
                    </h3>

                    {d.description && (
                      <p className="text-xs text-muted-foreground">
                        {d.description}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t text-xs">
                      <div className="space-y-0.5 text-muted-foreground">
                        <p className="inline-flex items-center gap-1 font-semibold text-foreground">
                          <Clock className="h-3.5 w-3.5 text-cyan-700" />
                          {new Date(d.dueDateTime).toLocaleString("en-BD", {
                            dateStyle: "medium",
                            timeStyle: "short",
                          })}
                        </p>
                        {d.location && (
                          <p className="flex items-center gap-1">
                            <MapPin className="h-3.5 w-3.5" /> {d.location}
                          </p>
                        )}
                      </div>

                      <Button
                        size="sm"
                        variant={d.isCompleted ? "outline" : "emerald"}
                        onClick={() => toggleDutyComplete(d.id, d.isCompleted)}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {d.isCompleted ? "Reopen" : "Mark Done"}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: THESIS & PROJECT SUPERVISION */}
      {tab === "thesis" && (
        <div className="space-y-5">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">
                Add Supervised Research / Thesis Student (4th Year / M.S.)
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={handleAddThesis}
                className="grid grid-cols-1 sm:grid-cols-3 gap-3"
              >
                <Input
                  placeholder="Student Full Name"
                  value={sName}
                  onChange={(e) => setSName(e.target.value)}
                  required
                />
                <Input
                  placeholder="RU Roll Number (e.g. 2010876109)"
                  value={sRoll}
                  onChange={(e) => setSRoll(e.target.value)}
                  required
                />
                <Input
                  placeholder="Batch (e.g. Master's MS 2023-24)"
                  value={sBatch}
                  onChange={(e) => setSBatch(e.target.value)}
                  required
                />
                <Input
                  placeholder="Research / Thesis Title"
                  value={sTopic}
                  onChange={(e) => setSTopic(e.target.value)}
                  className="sm:col-span-2"
                  required
                />
                <select
                  value={sStatus}
                  onChange={(e) => setSStatus(e.target.value)}
                  className="flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
                >
                  {THESIS_STAGES.map((st) => (
                    <option key={st} value={st}>
                      Stage: {st.replace(/_/g, " ")}
                    </option>
                  ))}
                </select>
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-muted-foreground">
                    Next Supervision Meeting
                  </label>
                  <Input
                    type="datetime-local"
                    value={sNextMeet}
                    onChange={(e) => setSNextMeet(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-muted-foreground">
                    Meeting Notes
                  </label>
                  <Input
                    placeholder="Last progress discussion notes..."
                    value={sNotes}
                    onChange={(e) => setSNotes(e.target.value)}
                  />
                </div>
                <div className="flex items-end">
                  <Button type="submit" className="w-full">
                    <Plus className="h-4 w-4" /> Add Supervisee
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          <div className="grid gap-4">
            {thesisList.map((th) => (
              <Card key={th.id}>
                <CardContent className="p-5 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-extrabold text-base">
                          {th.studentName}
                        </h3>
                        <Badge variant="outline" className="font-mono">
                          Roll: {th.rollNumber}
                        </Badge>
                        <Badge variant="secondary">{th.batchName}</Badge>
                      </div>
                      <p className="text-sm font-semibold text-primary mt-1">
                        &ldquo;{th.topicTitle}&rdquo;
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <select
                        value={th.status}
                        onChange={(e) =>
                          updateThesisMilestone(th.id, {
                            status: e.target.value,
                          })
                        }
                        className="h-8 rounded-lg border bg-background px-2.5 text-xs font-bold"
                      >
                        {THESIS_STAGES.map((st) => (
                          <option key={st} value={st}>
                            {st.replace(/_/g, " ")}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => deleteThesisStudent(th.id, th.studentName)}
                        className="text-muted-foreground hover:text-destructive"
                        title="Remove supervisee"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {editingThesisId === th.id ? (
                    <div className="rounded-lg border bg-muted/30 p-3 space-y-2.5">
                      <div className="grid sm:grid-cols-2 gap-2.5">
                        <div className="space-y-1">
                          <label className="text-[11px] font-bold text-muted-foreground">
                            Next Supervision Meeting
                          </label>
                          <Input
                            type="datetime-local"
                            value={editNextMeet}
                            onChange={(e) => setEditNextMeet(e.target.value)}
                            className="h-9 text-xs"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[11px] font-bold text-muted-foreground">
                            Progress / Meeting Notes
                          </label>
                          <Input
                            value={editNotes}
                            onChange={(e) => setEditNotes(e.target.value)}
                            placeholder="Update notes..."
                            className="h-9 text-xs"
                          />
                        </div>
                      </div>
                      <div className="flex justify-end gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => setEditingThesisId(null)}
                        >
                          Cancel
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          onClick={() =>
                            updateThesisMilestone(th.id, {
                              notes: editNotes,
                              nextMeetingAt: editNextMeet || null,
                            })
                          }
                        >
                          Save Notes &amp; Meeting
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <>
                      {th.notes && (
                        <p className="text-xs bg-muted/40 rounded-lg p-3 leading-relaxed">
                          <strong>Last Meeting Notes:</strong> {th.notes}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1.5">
                          <Calendar className="h-3.5 w-3.5 text-cyan-700" />
                          Next Meeting:{" "}
                          <strong>
                            {th.nextMeetingAt
                              ? new Date(th.nextMeetingAt).toLocaleString("en-BD", {
                                  dateStyle: "medium",
                                  timeStyle: "short",
                                })
                              : "Not scheduled"}
                          </strong>
                        </span>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-7 text-xs"
                          onClick={() => {
                            setEditingThesisId(th.id);
                            setEditNotes(th.notes || "");
                            if (th.nextMeetingAt) {
                              const dt = new Date(th.nextMeetingAt);
                              // Convert to Asia/Dhaka YYYY-MM-DDTHH:mm for datetime-local input
                              const parts = new Intl.DateTimeFormat("en-CA", {
                                timeZone: "Asia/Dhaka",
                                year: "numeric",
                                month: "2-digit",
                                day: "2-digit",
                                hour: "2-digit",
                                minute: "2-digit",
                                hour12: false,
                              }).formatToParts(dt);
                              const g = (k: string) =>
                                parts.find((p) => p.type === k)?.value || "";
                              const hr = g("hour") === "24" ? "00" : g("hour");
                              setEditNextMeet(
                                `${g("year")}-${g("month")}-${g("day")}T${hr}:${g("minute")}`
                              );
                            } else {
                              setEditNextMeet("");
                            }
                          }}
                        >
                          Edit Notes / Meeting
                        </Button>
                      </div>
                    </>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
