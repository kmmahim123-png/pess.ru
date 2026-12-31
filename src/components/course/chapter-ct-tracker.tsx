"use client";

import React, { useState } from "react";
import {
  CheckSquare,
  Download,
  FileQuestion,
  Loader2,
  Plus,
  Square,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/components/providers/app-providers";

export interface ChapterTopicItem {
  id: string;
  title: string;
  completed: boolean;
  assignedTeacherId?: string | null;
  assignedTeacherName?: string | null;
  hasCt?: boolean;
  ctQuestions?: Array<{ id: string; text: string; createdAt?: string }>;
}

export interface TrackerCourse {
  id: string;
  code: string;
  title: string;
  syllabusTopics: ChapterTopicItem[];
  teacher: { id?: string; name: string };
  coTeachers?: Array<{
    teacher: { id: string; name: string };
  }>;
}

export function ChapterCtTracker({
  courses,
  onUpdated,
}: {
  courses: TrackerCourse[];
  onUpdated: () => void;
}) {
  const { toast } = useToast();
  const [selectedCourseId, setSelectedCourseId] = useState(courses[0]?.id || "");
  const [newTitle, setNewTitle] = useState("");
  const [newTeacherId, setNewTeacherId] = useState("");
  const [questionDrafts, setQuestionDrafts] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const course = courses.find((c) => c.id === selectedCourseId) || courses[0];
  if (!course) return null;

  const teacherOptions = [
    { id: course.teacher.id || "primary", name: course.teacher.name },
    ...(course.coTeachers || []).map((ct) => ({
      id: ct.teacher.id,
      name: ct.teacher.name,
    })),
  ];

  const topics: ChapterTopicItem[] = Array.isArray(course.syllabusTopics)
    ? course.syllabusTopics
    : [];

  const doneCount = topics.filter((t) => t.completed).length;
  const pct = topics.length > 0 ? Math.round((doneCount / topics.length) * 100) : 0;
  const totalCtQuestions = topics.reduce(
    (sum, t) => sum + (t.ctQuestions?.length || 0),
    0
  );

  async function saveTopics(nextTopics: ChapterTopicItem[], msg?: string) {
    setSaving(true);
    try {
      const res = await fetch("/api/courses", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          courseId: course.id,
          syllabusTopics: nextTopics,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        toast({
          title: "Save Failed",
          description: data.error || "Could not update chapter",
          variant: "error",
        });
        return;
      }
      if (msg) toast({ title: msg, variant: "success" });
      onUpdated();
    } finally {
      setSaving(false);
    }
  }

  function downloadAllCtQuestions() {
    const lines: string[] = [
      `University of Rajshahi — Dept. of PESS`,
      `Course: ${course.code} — ${course.title}`,
      `CT Question Bank (Exported ${new Date().toLocaleDateString("en-BD")})`,
      `=================================================`,
      "",
    ];

    let anyFound = false;
    topics.forEach((t, idx) => {
      if (!t.hasCt && (!t.ctQuestions || t.ctQuestions.length === 0)) return;
      anyFound = true;
      lines.push(
        `Chapter ${idx + 1}: ${t.title}${
          t.assignedTeacherName ? ` [Teacher: ${t.assignedTeacherName}]` : ""
        }`
      );
      if (!t.ctQuestions || t.ctQuestions.length === 0) {
        lines.push(`  (CT planned — no questions added yet)`);
      } else {
        t.ctQuestions.forEach((q, qi) => {
          lines.push(`  Q${qi + 1}. ${q.text}`);
        });
      }
      lines.push("");
    });

    if (!anyFound) {
      toast({
        title: "No CT Questions Yet",
        description: "Tick CT on a chapter and add questions first.",
        variant: "default",
      });
      return;
    }

    const blob = new Blob(["\uFEFF" + lines.join("\n")], {
      type: "text/plain;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${course.code.replace(/[^a-zA-Z0-9_-]/g, "_")}_CT_Questions.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <Card className="border-primary/20">
      <CardHeader className="pb-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <CardTitle className="text-base flex items-center gap-2">
              <FileQuestion className="h-5 w-5 text-[#0D4785]" />
              Chapters, Co-Teacher Split &amp; CT Question Bank
            </CardTitle>
            <CardDescription>
              Assign chapters between co-teachers, tick completed chapters, mark CT chapters, save CT questions &amp; download all questions in 1 click.
            </CardDescription>
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="shrink-0 gap-1.5 text-xs"
            onClick={downloadAllCtQuestions}
          >
            <Download className="h-3.5 w-3.5" />
            Download CT Questions ({totalCtQuestions})
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <select
            value={course.id}
            onChange={(e) => setSelectedCourseId(e.target.value)}
            className="flex h-9 rounded-lg border border-input bg-background px-2.5 text-xs font-semibold sm:max-w-md w-full"
          >
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.code} — {c.title}
              </option>
            ))}
          </select>
          <div className="flex items-center gap-2 text-xs font-bold text-[#0D4785]">
            <span>{doneCount}/{topics.length} Done ({pct}%)</span>
            {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          </div>
        </div>

        {/* Add Chapter Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!newTitle.trim()) return;
            const chosen = teacherOptions.find((t) => t.id === newTeacherId);
            saveTopics(
              [
                ...topics,
                {
                  id: `ch_${Date.now()}`,
                  title: newTitle.trim(),
                  completed: false,
                  assignedTeacherId: chosen?.id || teacherOptions[0]?.id || null,
                  assignedTeacherName: chosen?.name || teacherOptions[0]?.name || null,
                  hasCt: false,
                  ctQuestions: [],
                },
              ],
              "Chapter Added!"
            );
            setNewTitle("");
          }}
          className="flex flex-col sm:flex-row gap-2"
        >
          <Input
            placeholder="Add chapter (e.g. Ch 1: Human Skeletal System)"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            className="h-9 text-xs flex-1"
          />
          <select
            value={newTeacherId}
            onChange={(e) => setNewTeacherId(e.target.value)}
            className="flex h-9 rounded-lg border border-input bg-background px-2.5 text-xs sm:w-52"
          >
            <option value="">Assign Teacher...</option>
            {teacherOptions.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
          <Button type="submit" size="sm" className="h-9 text-xs shrink-0" disabled={saving}>
            <Plus className="h-3.5 w-3.5" />
            Add Chapter
          </Button>
        </form>

        {/* Chapter List */}
        {topics.length === 0 ? (
          <p className="text-xs text-muted-foreground text-center py-4">
            No chapters added yet for {course.code}. Add your first chapter above!
          </p>
        ) : (
          <div className="space-y-2.5">
            {topics.map((topic, idx) => (
              <div
                key={topic.id}
                className={`rounded-xl border p-3 space-y-2 ${
                  topic.completed ? "bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-300" : "bg-card"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      saveTopics(
                        topics.map((t) =>
                          t.id === topic.id ? { ...t, completed: !t.completed } : t
                        )
                      )
                    }
                    className="flex items-center gap-2 text-left text-xs sm:text-sm font-bold flex-1 min-w-0"
                  >
                    {topic.completed ? (
                      <CheckSquare className="h-4 w-4 text-emerald-600 shrink-0" />
                    ) : (
                      <Square className="h-4 w-4 text-muted-foreground shrink-0" />
                    )}
                    <span className={topic.completed ? "line-through text-muted-foreground" : ""}>
                      {idx + 1}. {topic.title}
                    </span>
                  </button>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {topic.assignedTeacherName && (
                      <Badge variant="secondary" className="text-[10px]">
                        {topic.assignedTeacherName}
                      </Badge>
                    )}

                    <label className="inline-flex items-center gap-1 text-[11px] font-semibold cursor-pointer bg-amber-50 dark:bg-amber-950/40 border border-amber-300/70 px-2 py-0.5 rounded-full">
                      <input
                        type="checkbox"
                        checked={Boolean(topic.hasCt)}
                        onChange={() =>
                          saveTopics(
                            topics.map((t) =>
                              t.id === topic.id ? { ...t, hasCt: !t.hasCt } : t
                            )
                          )
                        }
                      />
                      CT Planned
                    </label>

                    <button
                      type="button"
                      onClick={() =>
                        saveTopics(
                          topics.filter((t) => t.id !== topic.id),
                          "Chapter Removed"
                        )
                      }
                      className="text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* CT Questions Panel (only shown when CT checkbox is ticked!) */}
                {topic.hasCt && (
                  <div className="pl-6 pt-2 border-t space-y-2">
                    {(topic.ctQuestions || []).length > 0 && (
                      <ul className="space-y-1 text-xs">
                        {(topic.ctQuestions || []).map((q, qi) => (
                          <li
                            key={q.id}
                            className="flex items-start justify-between gap-2 bg-muted/40 rounded px-2.5 py-1.5"
                          >
                            <span>
                              <strong>Q{qi + 1}:</strong> {q.text}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                saveTopics(
                                  topics.map((t) =>
                                    t.id === topic.id
                                      ? {
                                          ...t,
                                          ctQuestions: (t.ctQuestions || []).filter(
                                            (x) => x.id !== q.id
                                          ),
                                        }
                                      : t
                                  )
                                )
                              }
                              className="text-destructive text-[11px] hover:underline shrink-0"
                            >
                              Remove
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                    <div className="flex gap-1.5">
                      <Input
                        placeholder="Add CT question after exam..."
                        value={questionDrafts[topic.id] || ""}
                        onChange={(e) =>
                          setQuestionDrafts((prev) => ({
                            ...prev,
                            [topic.id]: e.target.value,
                          }))
                        }
                        className="h-8 text-xs flex-1"
                      />
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-8 text-xs shrink-0"
                        onClick={() => {
                          const text = (questionDrafts[topic.id] || "").trim();
                          if (!text) return;
                          saveTopics(
                            topics.map((t) =>
                              t.id === topic.id
                                ? {
                                    ...t,
                                    ctQuestions: [
                                      ...(t.ctQuestions || []),
                                      {
                                        id: `q_${Date.now()}`,
                                        text,
                                        createdAt: new Date().toISOString(),
                                      },
                                    ],
                                  }
                                : t
                            ),
                            "CT Question Saved!"
                          );
                          setQuestionDrafts((prev) => ({ ...prev, [topic.id]: "" }));
                        }}
                      >
                        + Add Q
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
