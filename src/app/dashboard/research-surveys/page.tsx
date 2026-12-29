"use client";

import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  Download,
  FlaskConical,
  Loader2,
  Plus,
  Trash2,
  Users,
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
  creatorDesignation: string | null;
  title: string;
  description: string;
  courseCode: string | null;
  targetBatches: string[];
  consentText: string;
  questions: SurveyQuestion[];
  responseCount: number;
  hasSubmitted: boolean;
  isCreator: boolean;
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
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [activeSurvey, setActiveSurvey] = useState<SurveyItem | null>(null);
  const [resultsSurvey, setResultsSurvey] = useState<SurveyItem | null>(null);

  // Create form state
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [courseCode, setCourseCode] = useState("");
  const [targetBatches, setTargetBatches] = useState<string[]>(["1Y2S", "2Y1S", "3Y1S"]);
  const [questions, setQuestions] = useState<SurveyQuestion[]>([
    { id: "q1", label: "Weekly physical training hours (hours/week)", type: "number", required: true },
    {
      id: "q2",
      label: "Primary hydration & recovery habit",
      type: "multiple_choice",
      options: ["Plain Water Only", "Electrolyte / ORS", "Sports Drink", "No Fixed Habit"],
      required: true,
    },
  ]);
  const [newQLabel, setNewQLabel] = useState("");
  const [newQType, setNewQType] = useState<SurveyQuestion["type"]>("short_text");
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
      const json = (await res.json()) as { ok?: boolean; surveys?: SurveyItem[] };
      if (json.ok && json.surveys) {
        setSurveys(json.surveys);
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
    const q: SurveyQuestion = {
      id: `q_${Date.now()}`,
      label: newQLabel.trim(),
      type: newQType,
      required: true,
      ...(newQType === "multiple_choice"
        ? {
            options: newQOptions
              .split(",")
              .map((s) => s.trim())
              .filter(Boolean),
          }
        : {}),
    };
    setQuestions((prev) => [...prev, q]);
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
        setErrorMsg(json.error || "Failed to publish survey");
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

  const handleSubmitResponse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSurvey) return;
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
    const csv = [headers, ...rows]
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
              Publish thesis questionnaires for junior batches (1Y2S–3Y1S) and export
              responses directly to CSV/SPSS — or contribute data to active studies.
            </p>
          </div>
          <Button
            onClick={() => {
              setErrorMsg("");
              setCreateOpen(true);
            }}
            className="rounded-full bg-[#0D4785] hover:bg-[#082E59] gap-2 text-xs h-10 px-5"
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
            No active thesis research surveys yet. Click &ldquo;Create Thesis Survey&rdquo; to
            launch your first study!
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {surveys.map((s) => (
              <div
                key={s.id}
                className="rounded-2xl border bg-card p-5 shadow-xs flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="outline" className="text-[11px]">
                      {s.courseCode || "PESS Thesis Study"}
                    </Badge>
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
                    Researcher: <strong>{s.creatorName}</strong> ({s.creatorRole})
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t">
                  {s.hasSubmitted ? (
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
                      Participate &amp; Submit Data
                    </Button>
                  )}

                  {s.isCreator && (
                    <div className="flex items-center gap-2">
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
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDeleteSurvey(s.id)}
                        className="h-8 w-8 p-0 text-red-600 hover:text-red-700"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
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
            <DialogTitle>Create Thesis Research Data Survey</DialogTitle>
            <DialogDescription>
              Collect structured responses from junior batches with informed consent.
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
                <label className="text-xs font-semibold">Target Batches</label>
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
                    className="flex items-center justify-between gap-2 text-xs bg-muted/50 px-3 py-2 rounded-lg"
                  >
                    <span>
                      {idx + 1}. <strong>{q.label}</strong> ({q.type})
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setQuestions((prev) => prev.filter((x) => x.id !== q.id))
                      }
                      className="text-red-600 hover:underline"
                    >
                      Remove
                    </button>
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
                  <option value="short_text">Short Text</option>
                  <option value="number">Number</option>
                  <option value="multiple_choice">Multiple Choice</option>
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
                  placeholder="Comma-separated options (e.g. Option A, Option B, Option C)"
                />
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="submit" disabled={submitting} className="bg-[#0D4785]">
                {submitting ? "Publishing..." : "Publish Research Survey"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* PARTICIPATE / SUBMIT RESPONSE MODAL */}
      <Dialog open={Boolean(activeSurvey)} onOpenChange={(o) => !o && setActiveSurvey(null)}>
        <DialogContent className="max-w-lg max-h-[88vh] overflow-y-auto">
          {activeSurvey && (
            <>
              <DialogHeader>
                <DialogTitle>{activeSurvey.title}</DialogTitle>
                <DialogDescription>
                  Researcher: {activeSurvey.creatorName}
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleSubmitResponse} className="space-y-4 text-sm">
                {errorMsg && (
                  <p className="text-xs text-red-600 bg-red-50 p-2.5 rounded-lg">{errorMsg}</p>
                )}
                <p className="text-xs text-muted-foreground">{activeSurvey.description}</p>
                {activeSurvey.questions.map((q) => (
                  <div key={q.id} className="space-y-1.5">
                    <label className="text-xs font-semibold">{q.label}</label>
                    {q.type === "multiple_choice" && q.options ? (
                      <select
                        required={q.required}
                        value={String(answers[q.id] || "")}
                        onChange={(e) =>
                          setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                        }
                        className="w-full h-9 rounded-md border bg-background px-3 text-xs"
                      >
                        <option value="">Select an option...</option>
                        {q.options.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    ) : q.type === "rating" ? (
                      <select
                        required={q.required}
                        value={String(answers[q.id] || "")}
                        onChange={(e) =>
                          setAnswers((prev) => ({
                            ...prev,
                            [q.id]: Number(e.target.value),
                          }))
                        }
                        className="w-full h-9 rounded-md border bg-background px-3 text-xs"
                      >
                        <option value="">Select 1 (Low) – 5 (High)</option>
                        {[1, 2, 3, 4, 5].map((n) => (
                          <option key={n} value={n}>
                            {n}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <Input
                        type={q.type === "number" ? "number" : "text"}
                        step="any"
                        required={q.required}
                        value={String(answers[q.id] ?? "")}
                        onChange={(e) =>
                          setAnswers((prev) => ({
                            ...prev,
                            [q.id]:
                              q.type === "number" ? Number(e.target.value) : e.target.value,
                          }))
                        }
                        className="h-9 text-xs"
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
                  {submitting ? "Submitting..." : "Submit Research Data"}
                </Button>
              </form>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* VIEW COLLECTED DATA MODAL (CREATOR ONLY) */}
      <Dialog open={Boolean(resultsSurvey)} onOpenChange={(o) => !o && setResultsSurvey(null)}>
        <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
          {resultsSurvey && (
            <>
              <DialogHeader>
                <DialogTitle>Collected Thesis Responses ({resultsSurvey.responseCount})</DialogTitle>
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
                    Export Excel / SPSS (.csv)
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
