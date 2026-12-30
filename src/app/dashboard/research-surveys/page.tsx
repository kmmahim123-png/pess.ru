"use client";

import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  Clock,
  Download,
  FlaskConical,
  Loader2,
  Plus,
  Trash2,
  Users,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface SurveyQuestion {
  id: string;
  label: string;
  type: "short_text" | "number" | "multiple_choice" | "rating";
  options?: string[];
  required?: boolean;
}

interface SurveyItem {
  id: string;
  creatorName: string;
  creatorRole: string;
  creatorBatch?: string | null;
  title: string;
  description: string;
  courseCode: string | null;
  targetBatches: string[];
  approvedBatches?: string[];
  approvalStatus: "PENDING_CR" | "APPROVED_LIVE" | "REJECTED";
  approvedByName?: string | null;
  rejectedReason?: string | null;
  consentText: string;
  questions: SurveyQuestion[];
  responseCount: number;
  hasSubmitted: boolean;
  isCreator: boolean;
  canViewData: boolean;
  canApprove: boolean;
  createdAt: string;
  responses?: Array<{
    id: string;
    respondentRoll: string;
    respondentBatch: string;
    answers: Record<string, string | number>;
    consentedAt: string;
  }>;
}

const BATCH_OPTIONS = ["1Y2S", "2Y1S", "3Y1S", "4Y1S", "MSc"];

export default function ResearchSurveysPage() {
  const [surveys, setSurveys] = useState<SurveyItem[]>([]);
  const [userRole, setUserRole] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [activeSurvey, setActiveSurvey] = useState<SurveyItem | null>(null);
  const [resultsSurvey, setResultsSurvey] = useState<SurveyItem | null>(null);
  const [actingId, setActingId] = useState<string | null>(null);

  // Create form state
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [courseCode, setCourseCode] = useState("");
  const [targetBatches, setTargetBatches] = useState<string[]>(["1Y2S"]);
  const [questions, setQuestions] = useState<SurveyQuestion[]>([
    {
      id: "q1",
      label: "আপনি সপ্তাহে কত ঘণ্টা শারীরিক অনুশীলন বা খেলাধুলা করেন?",
      type: "multiple_choice",
      options: ["০–২ ঘণ্টা", "৩–৫ ঘণ্টা", "৬–৮ ঘণ্টা", "৮ ঘণ্টার বেশি"],
      required: true,
    },
    {
      id: "q2",
      label: "অনুশীলনের পর আপনি সাধারণত কী পান করেন?",
      type: "multiple_choice",
      options: ["সাধারণ পানি", "স্যলাইন / ইলেকট্রোলাইট", "স্পোর্টস ড্রিংক", "নির্দিষ্ট কিছু না"],
      required: true,
    },
  ]);
  const [newQLabel, setNewQLabel] = useState("");
  const [newQType, setNewQType] = useState<SurveyQuestion["type"]>("multiple_choice");
  const [newQOptions, setNewQOptions] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  // Participate form state
  const [consented, setConsented] = useState(false);
  const [answers, setAnswers] = useState<Record<string, string | number>>({});

  const loadSurveys = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/research-surveys", { cache: "no-store" });
      const json = (await res.json()) as {
        ok?: boolean;
        userRole?: string;
        surveys?: SurveyItem[];
      };
      if (json.ok && json.surveys) {
        setSurveys(json.surveys);
        if (json.userRole) setUserRole(json.userRole);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSurveys();
  }, []);

  const toggleBatch = (b: string) => {
    setTargetBatches((prev) =>
      prev.includes(b) ? prev.filter((x) => x !== b) : [...prev, b]
    );
  };

  const addQuestion = () => {
    if (!newQLabel.trim()) return;
    if (newQType === "multiple_choice") {
      const opts = newQOptions
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      if (opts.length < 2) {
        setErrorMsg("অপশন প্রশ্নের জন্য কমা দিয়ে কমপক্ষে ২টি অপশন লিখুন।");
        return;
      }
      setErrorMsg("");
      setQuestions((prev) => [
        ...prev,
        {
          id: `q_${Date.now()}`,
          label: newQLabel.trim(),
          type: "multiple_choice",
          options: opts,
          required: true,
        },
      ]);
    } else {
      setErrorMsg("");
      setQuestions((prev) => [
        ...prev,
        {
          id: `q_${Date.now()}`,
          label: newQLabel.trim(),
          type: newQType,
          required: true,
        },
      ]);
    }
    setNewQLabel("");
    setNewQOptions("");
  };

  const handleCreateSurvey = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/research-surveys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create",
          title,
          description,
          courseCode: courseCode || undefined,
          targetBatches,
          questions,
        }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!json.ok) {
        setErrorMsg(json.error || "Failed to submit survey request");
        return;
      }
      setCreateOpen(false);
      setTitle("");
      setDescription("");
      setCourseCode("");
      await loadSurveys();
    } catch {
      setErrorMsg("Network error while creating survey");
    } finally {
      setSubmitting(false);
    }
  };

  const handleApproval = async (id: string, action: "APPROVE" | "REJECT") => {
    setActingId(id);
    try {
      const res = await fetch("/api/research-surveys", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id,
          action,
          ...(action === "REJECT"
            ? { rejectedReason: "Please revise questions before sharing with batch." }
            : {}),
        }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!json.ok) {
        alert(json.error || "Action failed");
        return;
      }
      await loadSurveys();
    } finally {
      setActingId(null);
    }
  };

  const handleSubmitResponse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSurvey) return;
    // Validate required MCQ / Rating options
    for (const q of activeSurvey.questions) {
      if (q.required && (answers[q.id] === undefined || answers[q.id] === "")) {
        setErrorMsg(`Please answer: "${q.label}"`);
        return;
      }
    }
    setErrorMsg("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/research-surveys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "submit",
          surveyId: activeSurvey.id,
          consented,
          answers,
        }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!json.ok) {
        setErrorMsg(json.error || "Failed to submit response");
        return;
      }
      setActiveSurvey(null);
      setConsented(false);
      setAnswers({});
      await loadSurveys();
    } catch {
      setErrorMsg("Network error while submitting");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteSurvey = async (id: string) => {
    if (!confirm("Delete this research survey and all its collected responses?")) return;
    await fetch(`/api/research-surveys?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    await loadSurveys();
  };

  const exportCsv = (survey: SurveyItem) => {
    if (!survey.responses?.length) return;
    const headers = [
      "Respondent Roll",
      "Batch",
      "Consented At",
      ...survey.questions.map((q) => q.label),
    ];
    const rows = survey.responses.map((r) => [
      r.respondentRoll,
      r.respondentBatch,
      new Date(r.consentedAt).toISOString(),
      ...survey.questions.map((q) => String(r.answers[q.id] ?? "")),
    ]);
    // UTF-8 BOM (\uFEFF) ensures Bengali opens cleanly in Microsoft Excel & SPSS
    const csv =
      "\uFEFF" +
      [headers, ...rows]
        .map((row) =>
          row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")
        )
        .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `pess-thesis-data-${survey.id.slice(0, 8)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold flex items-center gap-2">
              <FlaskConical className="h-6 w-6 text-[#0D4785]" />
              <span>Thesis &amp; Research Data Collection Hub</span>
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground mt-1">
              Build MCQ or text questionnaires → Send to Target Batch CR for approval → Goes LIVE to all students of that batch → Both Creator &amp; CR can view &amp; download Excel/CSV!
            </p>
          </div>
          <Button
            onClick={() => {
              setErrorMsg("");
              setCreateOpen(true);
            }}
            className="rounded-full bg-[#0D4785] hover:bg-[#082E59] gap-2 text-xs h-10 px-5 shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span>Create Thesis Survey</span>
          </Button>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-12 gap-2 text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin text-[#0D4785]" />
            <span className="text-sm">Loading research studies...</span>
          </div>
        ) : surveys.length === 0 ? (
          <div className="rounded-xl border bg-card p-10 text-center text-sm text-muted-foreground">
            No thesis surveys available yet. Click &ldquo;Create Thesis Survey&rdquo; to request data collection from a batch CR!
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {surveys.map((s) => (
              <div
                key={s.id}
                className={`rounded-2xl border p-5 shadow-xs flex flex-col justify-between gap-4 ${
                  s.approvalStatus === "PENDING_CR"
                    ? "bg-amber-50/50 dark:bg-amber-950/20 border-amber-300"
                    : s.approvalStatus === "REJECTED"
                    ? "bg-red-50/40 dark:bg-red-950/20 border-red-300"
                    : "bg-card"
                }`}
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <Badge variant="outline" className="text-[11px]">
                        {s.courseCode || "PESS Thesis"}
                      </Badge>
                      {s.approvalStatus === "PENDING_CR" ? (
                        <Badge variant="warning" className="gap-1 text-[10px]">
                          <Clock className="h-3 w-3" />
                          Waiting CR Approval
                        </Badge>
                      ) : s.approvalStatus === "REJECTED" ? (
                        <Badge variant="destructive" className="gap-1 text-[10px]">
                          <XCircle className="h-3 w-3" />
                          Declined
                        </Badge>
                      ) : (
                        <Badge variant="success" className="gap-1 text-[10px]">
                          <CheckCircle2 className="h-3 w-3" />
                          Live to Batch
                        </Badge>
                      )}
                    </div>
                    <span className="text-xs text-muted-foreground inline-flex items-center gap-1">
                      <Users className="h-3.5 w-3.5" />
                      {s.responseCount} responses
                    </span>
                  </div>

                  <h2 className="text-base font-bold leading-snug">{s.title}</h2>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {s.description}
                  </p>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {s.targetBatches.map((b) => (
                      <Badge key={b} className="bg-[#0D4785]/10 text-[#0D4785] text-[10px]">
                        Target: {b}
                      </Badge>
                    ))}
                  </div>
                  <p className="text-[11px] text-muted-foreground pt-1">
                    Requested by: <strong>{s.creatorName}</strong> ({s.creatorBatch || s.creatorRole})
                    {s.approvedByName && s.approvalStatus === "APPROVED_LIVE" && (
                      <>
                        {" "}• Approved by: <strong>{s.approvedByName}</strong>
                      </>
                    )}
                    {s.rejectedReason && s.approvalStatus === "REJECTED" && (
                      <span className="block text-red-600 mt-0.5">
                        Reason: {s.rejectedReason}
                      </span>
                    )}
                  </p>
                </div>

                {/* CR Approval Action Bar */}
                {s.canApprove && (
                  <div className="rounded-xl bg-amber-100/70 dark:bg-amber-900/30 p-3 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-amber-900 dark:text-amber-100">
                      Send this survey to all students of your batch?
                    </span>
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="emerald"
                        className="h-8 text-xs"
                        disabled={actingId === s.id}
                        onClick={() => handleApproval(s.id, "APPROVE")}
                      >
                        {actingId === s.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        )}
                        Approve &amp; Send
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 text-xs text-red-600 border-red-300"
                        disabled={actingId === s.id}
                        onClick={() => handleApproval(s.id, "REJECT")}
                      >
                        Decline
                      </Button>
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t">
                  {s.approvalStatus !== "APPROVED_LIVE" ? (
                    <span className="text-[11px] font-medium text-muted-foreground">
                      {s.approvalStatus === "PENDING_CR"
                        ? "Students will see this after CR approves."
                        : "Closed / Declined."}
                    </span>
                  ) : s.hasSubmitted ? (
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600">
                      <CheckCircle2 className="h-4 w-4" />
                      Submitted
                    </span>
                  ) : (
                    <Button
                      size="sm"
                      onClick={() => {
                        setErrorMsg("");
                        setConsented(false);
                        setAnswers({});
                        setActiveSurvey(s);
                      }}
                      className="h-8 text-xs bg-[#0D4785]"
                    >
                      Fill Out Survey
                    </Button>
                  )}

                  {s.canViewData && (
                    <div className="flex items-center gap-1.5">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setResultsSurvey(s)}
                        className="h-8 text-xs"
                      >
                        View Data ({s.responseCount})
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => exportCsv(s)}
                        disabled={!s.responseCount}
                        className="h-8 text-xs gap-1"
                      >
                        <Download className="h-3.5 w-3.5" />
                        CSV
                      </Button>
                      {(s.isCreator || userRole === "ADMIN") && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDeleteSurvey(s.id)}
                          className="h-8 w-8 p-0 text-red-600 hover:text-red-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* CREATE THESIS SURVEY MODAL */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-xl max-h-[88vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Request Thesis / Experiment Survey</DialogTitle>
            <DialogDescription>
              Add text or multiple-choice (option click) questions. Your request will first go to the target batch CR for approval before reaching students.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateSurvey} className="space-y-4 text-sm">
            {errorMsg && (
              <p className="text-xs text-red-600 bg-red-50 p-2.5 rounded-lg">{errorMsg}</p>
            )}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold">Research / Thesis Title *</label>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Hydration & Endurance Recovery in RU PESS Athletes"
                required
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold">Course / Thesis Code</label>
                <Input
                  value={courseCode}
                  onChange={(e) => setCourseCode(e.target.value)}
                  placeholder="e.g. 4108 / MSc Thesis"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold">Target Batch (CR Approves)</label>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {BATCH_OPTIONS.map((b) => (
                    <button
                      key={b}
                      type="button"
                      onClick={() => toggleBatch(b)}
                      className={`px-2.5 py-1 rounded-full text-xs font-semibold border ${
                        targetBatches.includes(b)
                          ? "bg-[#0D4785] text-white border-[#0D4785]"
                          : "bg-background text-muted-foreground"
                      }`}
                    >
                      {b}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold">Research Purpose &amp; Instructions *</label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Briefly explain what data you are collecting and how it helps your thesis..."
                rows={3}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-xs"
                required
              />
            </div>

            <div className="space-y-2 border-t pt-3">
              <label className="text-xs font-bold">Survey Questions ({questions.length})</label>
              <div className="space-y-1.5">
                {questions.map((q, idx) => (
                  <div
                    key={q.id}
                    className="flex flex-col gap-1 text-xs bg-muted/50 px-3 py-2 rounded-lg"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span>
                        {idx + 1}. <strong>{q.label}</strong>{" "}
                        <span className="text-muted-foreground">({q.type})</span>
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setQuestions((prev) => prev.filter((x) => x.id !== q.id))
                        }
                        className="text-red-600 hover:underline shrink-0"
                      >
                        Remove
                      </button>
                    </div>
                    {q.options && q.options.length > 0 && (
                      <div className="flex flex-wrap gap-1 pt-0.5">
                        {q.options.map((opt, i) => (
                          <span
                            key={i}
                            className="px-2 py-0.5 rounded bg-background border text-[11px]"
                          >
                            {i + 1}. {opt}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 pt-2">
                <Input
                  className="sm:col-span-6 h-8 text-xs"
                  value={newQLabel}
                  onChange={(e) => setNewQLabel(e.target.value)}
                  placeholder="New question text..."
                />
                <select
                  value={newQType}
                  onChange={(e) => setNewQType(e.target.value as SurveyQuestion["type"])}
                  className="sm:col-span-4 h-8 text-xs rounded-md border bg-background px-2"
                >
                  <option value="multiple_choice">Options (Click to Answer)</option>
                  <option value="short_text">Written Text Answer</option>
                  <option value="number">Number Input</option>
                  <option value="rating">Rating (1–5)</option>
                </select>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={addQuestion}
                  className="sm:col-span-2 h-8 text-xs"
                >
                  + Add
                </Button>
              </div>
              {newQType === "multiple_choice" && (
                <Input
                  className="h-8 text-xs"
                  value={newQOptions}
                  onChange={(e) => setNewQOptions(e.target.value)}
                  placeholder="Options separated by comma (e.g. Option 1, Option 2, Option 3, Option 4)"
                />
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="submit" disabled={submitting} className="bg-[#0D4785]">
                {submitting ? "Sending Request..." : "Send Request to Batch CR"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* PARTICIPATE / CLICKABLE OPTIONS MODAL */}
      <Dialog open={Boolean(activeSurvey)} onOpenChange={(o) => !o && setActiveSurvey(null)}>
        <DialogContent className="max-w-lg max-h-[88vh] overflow-y-auto">
          {activeSurvey && (
            <>
              <DialogHeader>
                <DialogTitle>{activeSurvey.title}</DialogTitle>
                <DialogDescription>
                  Requested by: {activeSurvey.creatorName}
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleSubmitResponse} className="space-y-4 text-sm">
                {errorMsg && (
                  <p className="text-xs text-red-600 bg-red-50 p-2.5 rounded-lg">{errorMsg}</p>
                )}
                <p className="text-xs text-muted-foreground">{activeSurvey.description}</p>
                {activeSurvey.questions.map((q, qIdx) => (
                  <div key={q.id} className="space-y-2 rounded-xl border p-3 bg-muted/20">
                    <label className="text-xs font-bold block">
                      {qIdx + 1}. {q.label}
                    </label>
                    {q.type === "multiple_choice" && q.options ? (
                      <div className="grid grid-cols-1 gap-1.5">
                        {q.options.map((opt, idx) => {
                          const selected = answers[q.id] === opt;
                          return (
                            <button
                              key={opt}
                              type="button"
                              onClick={() =>
                                setAnswers((prev) => ({ ...prev, [q.id]: opt }))
                              }
                              className={`text-left px-3 py-2 rounded-lg text-xs font-medium border transition-all flex items-center gap-2.5 ${
                                selected
                                  ? "bg-[#0D4785] text-white border-[#0D4785] shadow-xs"
                                  : "bg-background hover:bg-[#0D4785]/5 border-input"
                              }`}
                            >
                              <span
                                className={`h-5 w-5 rounded-full text-[11px] font-bold flex items-center justify-center shrink-0 ${
                                  selected
                                    ? "bg-white text-[#0D4785]"
                                    : "bg-muted text-muted-foreground"
                                }`}
                              >
                                {idx + 1}
                              </span>
                              <span>{opt}</span>
                            </button>
                          );
                        })}
                      </div>
                    ) : q.type === "rating" ? (
                      <div className="flex gap-2">
                        {[1, 2, 3, 4, 5].map((n) => {
                          const selected = Number(answers[q.id]) === n;
                          return (
                            <button
                              key={n}
                              type="button"
                              onClick={() =>
                                setAnswers((prev) => ({ ...prev, [q.id]: n }))
                              }
                              className={`flex-1 h-9 rounded-lg text-xs font-bold border transition-all ${
                                selected
                                  ? "bg-[#0D4785] text-white border-[#0D4785]"
                                  : "bg-background hover:bg-[#0D4785]/5 border-input"
                              }`}
                            >
                              {n}
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <Input
                        type={q.type === "number" ? "number" : "text"}
                        step="any"
                        required={q.required}
                        placeholder={
                          q.type === "number"
                            ? "Enter number..."
                            : "Write your answer here..."
                        }
                        value={String(answers[q.id] ?? "")}
                        onChange={(e) =>
                          setAnswers((prev) => ({
                            ...prev,
                            [q.id]:
                              q.type === "number" ? Number(e.target.value) : e.target.value,
                          }))
                        }
                        className="h-9 text-xs bg-background"
                      />
                    )}
                  </div>
                ))}

                <div className="rounded-lg bg-muted/60 p-3 flex items-start gap-2.5 text-xs">
                  <input
                    id="research-consent"
                    type="checkbox"
                    checked={consented}
                    onChange={(e) => setConsented(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-gray-300"
                  />
                  <label htmlFor="research-consent" className="leading-relaxed cursor-pointer">
                    {activeSurvey.consentText}
                  </label>
                </div>

                <Button type="submit" disabled={submitting} className="w-full bg-[#0D4785]">
                  {submitting ? "Submitting..." : "Submit Answer"}
                </Button>
              </form>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* VIEW COLLECTED DATA MODAL (CREATOR, APPROVING CR & ADMIN) */}
      <Dialog open={Boolean(resultsSurvey)} onOpenChange={(o) => !o && setResultsSurvey(null)}>
        <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
          {resultsSurvey && (
            <>
              <DialogHeader>
                <DialogTitle>
                  Collected Thesis Responses ({resultsSurvey.responseCount})
                </DialogTitle>
                <DialogDescription>{resultsSurvey.title}</DialogDescription>
              </DialogHeader>
              <div className="space-y-3">
                <div className="flex justify-end">
                  <Button
                    size="sm"
                    onClick={() => exportCsv(resultsSurvey)}
                    disabled={!resultsSurvey.responses?.length}
                    className="gap-1.5 text-xs bg-[#0D4785]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download Excel / SPSS (.csv)
                  </Button>
                </div>
                {!resultsSurvey.responses?.length ? (
                  <p className="text-xs text-muted-foreground py-6 text-center">
                    No responses submitted yet.
                  </p>
                ) : (
                  <div className="overflow-x-auto border rounded-lg">
                    <table className="w-full text-xs">
                      <thead className="bg-muted">
                        <tr>
                          <th className="p-2 text-left">Roll</th>
                          <th className="p-2 text-left">Batch</th>
                          {resultsSurvey.questions.map((q) => (
                            <th key={q.id} className="p-2 text-left">
                              {q.label}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {resultsSurvey.responses.map((r) => (
                          <tr key={r.id} className="border-t">
                            <td className="p-2 font-medium">{r.respondentRoll}</td>
                            <td className="p-2">{r.respondentBatch}</td>
                            {resultsSurvey.questions.map((q) => (
                              <td key={q.id} className="p-2">
                                {String(r.answers[q.id] ?? "—")}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
