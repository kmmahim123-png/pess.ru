"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  BookCheck,
  CheckCircle2,
  ClipboardList,
  FileDown,
  FileSpreadsheet,
  Loader2,
  Plus,
  Save,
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
import { exportContinuousAssessmentPdf } from "@/lib/pdf-export";
import { formatCourseLabel } from "@/lib/utils";

interface SyllabusTopic {
  id: string;
  title: string;
  completed: boolean;
}

interface AssessmentItem {
  id: string;
  title: string;
  type: "INCOURSE" | "TUTORIAL" | "ASSIGNMENT" | "PRESENTATION";
  maxMarks: number;
  examDate: string | null;
}

interface ContinuousStudentRow {
  studentId: string;
  rollNumber: string;
  name: string;
  attendancePercentage: number;
  attendanceStatus: string;
  attendanceMarks: number;
  marksByAssessment: Record<string, number | null>;
  assessmentTotal: number;
  grandTotal: number;
}

export default function IncourseAndSyllabusPage() {
  const { t } = useLanguage();
  const { toast } = useToast();

  const [tab, setTab] = useState<"marks" | "syllabus">("marks");
  const [courses, setCourses] = useState<
    Array<{
      id: string;
      code: string;
      title: string;
      syllabusTopics: SyllabusTopic[];
      batch: { name: string };
      teacher: { name: string };
    }>
  >([]);
  const [selectedCourseId, setSelectedCourseId] = useState("");
  const [loading, setLoading] = useState(true);

  // Continuous Assessment state
  const [assessments, setAssessments] = useState<AssessmentItem[]>([]);
  const [rows, setRows] = useState<ContinuousStudentRow[]>([]);
  const [activeAssessmentId, setActiveAssessmentId] = useState<string>("");
  const activeAssessmentIdRef = React.useRef<string>("");
  activeAssessmentIdRef.current = activeAssessmentId;
  const [draftMarks, setDraftMarks] = useState<Record<string, string>>({});
  const [savingMarks, setSavingMarks] = useState(false);
  const [maxMarksSummary, setMaxMarksSummary] = useState({
    attendanceMax: 10,
    assessmentsMax: 0,
    combinedMax: 10,
  });

  // New Assessment Form
  const [newTitle, setNewTitle] = useState("");
  const [newType, setNewType] = useState<
    "INCOURSE" | "TUTORIAL" | "ASSIGNMENT" | "PRESENTATION"
  >("INCOURSE");
  const [newMaxMarks, setNewMaxMarks] = useState("15");
  const [newExamDate, setNewExamDate] = useState("");

  // Syllabus state
  const [topics, setTopics] = useState<SyllabusTopic[]>([]);
  const [newTopicTitle, setNewTopicTitle] = useState("");

  useEffect(() => {
    fetch("/api/courses?mine=true")
      .then((r) => r.json())
      .then((d) => {
        if (d.ok && Array.isArray(d.courses)) {
          setCourses(d.courses);
          if (d.courses.length === 0) {
            setLoading(false);
          } else {
            setSelectedCourseId(d.courses[0].id);
          }
        } else {
          setLoading(false);
        }
      })
      .catch(() => setLoading(false));
  }, []);

  const loadCourseData = useCallback(async (cId: string, preferredAssessmentId?: string) => {
    if (!cId) return;
    setLoading(true);
    try {
      const aRes = await fetch(`/api/assessments?courseId=${cId}`);
      const aData = await aRes.json();

      if (aData.ok) {
        const list: AssessmentItem[] = aData.assessments || [];
        const sRows: ContinuousStudentRow[] = aData.studentRows || [];
        setAssessments(list);
        setRows(sRows);
        setMaxMarksSummary(aData.maxMarksSummary);

        const targetId = preferredAssessmentId || activeAssessmentIdRef.current;
        const chosenId =
          list.find((x) => x.id === targetId)?.id || list[0]?.id || "";
        setActiveAssessmentId(chosenId);

        if (chosenId) {
          const map: Record<string, string> = {};
          for (const r of sRows) {
            const val = r.marksByAssessment[chosenId];
            map[r.studentId] =
              val !== null && val !== undefined ? String(val) : "";
          }
          setDraftMarks(map);
        } else {
          setDraftMarks({});
        }
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const found = courses.find((x) => x.id === selectedCourseId);
    setTopics(found && Array.isArray(found.syllabusTopics) ? found.syllabusTopics : []);
  }, [selectedCourseId, courses]);

  useEffect(() => {
    if (selectedCourseId) loadCourseData(selectedCourseId);
  }, [selectedCourseId, loadCourseData]);

  function selectAssessmentForEditing(aId: string) {
    setActiveAssessmentId(aId);
    const map: Record<string, string> = {};
    for (const r of rows) {
      const val = r.marksByAssessment[aId];
      map[r.studentId] = val !== null && val !== undefined ? String(val) : "";
    }
    setDraftMarks(map);
  }

  async function handleCreateAssessment(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedCourseId || !newTitle.trim()) return;

    const res = await fetch("/api/assessments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        courseId: selectedCourseId,
        title: newTitle,
        type: newType,
        maxMarks: Number(newMaxMarks),
        examDate: newExamDate || null,
      }),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      toast({
        title: "Could Not Create Assessment",
        description: data.error || "Invalid input",
        variant: "error",
      });
      return;
    }

    toast({
      title: `${data.assessment.title} Created!`,
      description: `Max Marks: ${data.assessment.maxMarks}`,
      variant: "success",
    });
    setNewTitle("");
    setActiveAssessmentId(data.assessment.id);
    loadCourseData(selectedCourseId, data.assessment.id);
  }

  async function handleSaveMarks() {
    if (!activeAssessmentId) return;
    const activeAss = assessments.find((a) => a.id === activeAssessmentId);
    if (!activeAss) return;

    const marksPayload: Array<{ studentId: string; marksObtained: number | null }> = [];
    for (const r of rows) {
      const raw = draftMarks[r.studentId]?.trim();
      if (raw === "" || raw === undefined) {
        marksPayload.push({ studentId: r.studentId, marksObtained: null });
        continue;
      }
      const num = Number(raw);
      if (Number.isNaN(num) || !Number.isFinite(num) || num < 0 || num > activeAss.maxMarks) {
        toast({
          title: "Invalid Mark Entry",
          description: `Roll ${r.rollNumber} (${r.name}): enter a valid number between 0 and ${activeAss.maxMarks}.`,
          variant: "error",
        });
        return;
      }
      marksPayload.push({ studentId: r.studentId, marksObtained: num });
    }

    setSavingMarks(true);
    try {
      const res = await fetch("/api/assessments", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          assessmentId: activeAssessmentId,
          marks: marksPayload,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        toast({
          title: "Validation Error",
          description: data.error || `Marks must be between 0 and ${activeAss.maxMarks}`,
          variant: "error",
        });
        return;
      }

      toast({
        title: "Marks Saved!",
        description: `Combined Continuous Assessment updated for ${activeAss.title}.`,
        variant: "success",
      });
      loadCourseData(selectedCourseId, activeAssessmentId);
    } finally {
      setSavingMarks(false);
    }
  }

  async function handleDeleteAssessment(id: string) {
    const target = assessments.find((a) => a.id === id);
    if (
      !window.confirm(
        `Delete "${target?.title || "this assessment"}"? All student marks entered for it will be permanently removed.`
      )
    ) {
      return;
    }
    const res = await fetch(`/api/assessments?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      toast({ title: "Assessment deleted", variant: "success" });
      loadCourseData(selectedCourseId);
    } else {
      const data = await res.json().catch(() => ({}));
      toast({
        title: "Delete Failed",
        description: data.error || "Could not delete assessment",
        variant: "error",
      });
    }
  }

  async function persistSyllabusTopics(updatedTopics: SyllabusTopic[]) {
    const prevTopics = topics;
    setTopics(updatedTopics);
    try {
      const res = await fetch("/api/courses", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          courseId: selectedCourseId,
          syllabusTopics: updatedTopics,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        setTopics(prevTopics);
        toast({
          title: "Syllabus Update Failed",
          description: data.error || "Could not save syllabus changes",
          variant: "error",
        });
        return;
      }
      setCourses((prev) =>
        prev.map((c) =>
          c.id === selectedCourseId ? { ...c, syllabusTopics: updatedTopics } : c
        )
      );
      toast({ title: "Syllabus Progress Updated", variant: "success" });
    } catch {
      setTopics(prevTopics);
      toast({
        title: "Network Error",
        description: "Could not save syllabus progress.",
        variant: "error",
      });
    }
  }

  const currentCourse = courses.find((c) => c.id === selectedCourseId);
  const completedCount = topics.filter((x) => x.completed).length;
  const syllabusPct =
    topics.length > 0 ? Math.round((completedCount / topics.length) * 100) : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            {t(
              "Incourse Marks & Course Syllabus Tracker",
              "ইনকোর্স নম্বর ও কোর্স সিলেবাস ট্র্যাকার"
            )}
          </h1>
          <p className="text-sm text-muted-foreground">
            Combined Continuous Assessment (Attendance + Incourse/Tutorial) &amp;
            live chapter progress
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="outline"
            disabled={!currentCourse || rows.length === 0}
            onClick={() =>
              currentCourse &&
              exportContinuousAssessmentPdf({
                courseCode: currentCourse.code,
                courseTitle: currentCourse.title,
                batchName: currentCourse.batch.name,
                teacherName: currentCourse.teacher.name,
                attendanceMax: maxMarksSummary.attendanceMax,
                combinedMax: maxMarksSummary.combinedMax,
                assessments,
                rows,
              })
            }
          >
            <FileDown className="h-4 w-4 text-red-600" />
            Combined PDF
          </Button>
          {selectedCourseId && (
            <Button asChild size="sm" variant="outline">
              <a
                href={`/api/export/excel?type=continuous&courseId=${selectedCourseId}`}
                download
              >
                <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
                Combined Excel (.xlsx)
              </a>
            </Button>
          )}
        </div>
      </div>

      {/* Course Selector + Tabs */}
      <Card>
        <CardContent className="p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <select
            value={selectedCourseId}
            onChange={(e) => setSelectedCourseId(e.target.value)}
            className="flex h-10 sm:max-w-md w-full rounded-lg border border-input bg-background px-3 text-sm font-semibold"
          >
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {formatCourseLabel(c.code, c.title)} ({c.batch.name})
              </option>
            ))}
          </select>

          <div className="flex gap-2">
            <Button
              size="sm"
              variant={tab === "marks" ? "default" : "outline"}
              onClick={() => setTab("marks")}
            >
              <ClipboardList className="h-4 w-4" />
              Incourse &amp; Continuous Marks
            </Button>
            <Button
              size="sm"
              variant={tab === "syllabus" ? "default" : "outline"}
              onClick={() => setTab("syllabus")}
            >
              <BookCheck className="h-4 w-4" />
              Syllabus Tracker ({syllabusPct}%)
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* TAB 1: INCOURSE / TUTORIAL MARKS & COMBINED SHEET */}
      {tab === "marks" && (
        <div className="space-y-5">
          {/* Create New Assessment Form */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">
                Create Assessment (Incourse, Tutorial, Assignment, Presentation)
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={handleCreateAssessment}
                className="grid grid-cols-1 sm:grid-cols-5 gap-3 items-end"
              >
                <div className="sm:col-span-2 space-y-1">
                  <label className="text-xs font-bold">Assessment Title</label>
                  <Input
                    placeholder="e.g. Incourse Exam 2"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold">Category</label>
                  <select
                    value={newType}
                    onChange={(e) =>
                      setNewType(e.target.value as AssessmentItem["type"])
                    }
                    className="flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
                  >
                    <option value="INCOURSE">Incourse Exam</option>
                    <option value="TUTORIAL">Tutorial</option>
                    <option value="ASSIGNMENT">Assignment</option>
                    <option value="PRESENTATION">Presentation</option>
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="text-xs font-bold">Max Marks</label>
                    <Input
                      type="number"
                      min={1}
                      max={100}
                      value={newMaxMarks}
                      onChange={(e) => setNewMaxMarks(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold">Date</label>
                    <Input
                      type="date"
                      value={newExamDate}
                      onChange={(e) => setNewExamDate(e.target.value)}
                    />
                  </div>
                </div>
                <Button type="submit">
                  <Plus className="h-4 w-4" /> Create
                </Button>
              </form>
            </CardContent>
          </Card>

          {/* Assessment Selector Pills + Fast Inline Table */}
          <Card>
            <CardHeader className="pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <CardTitle className="text-base">
                  Combined Continuous Assessment Sheet (Total:{" "}
                  {maxMarksSummary.combinedMax} Marks)
                </CardTitle>
                <CardDescription>
                  Click an assessment pill below to enter or edit marks inline.
                </CardDescription>
              </div>
              {activeAssessmentId && (
                <Button
                  size="sm"
                  onClick={handleSaveMarks}
                  disabled={savingMarks}
                >
                  {savingMarks ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  Save Marks
                </Button>
              )}
            </CardHeader>

            <CardContent className="space-y-4">
              {assessments.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {assessments.map((ass) => (
                    <div
                      key={ass.id}
                      className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-bold cursor-pointer transition ${
                        activeAssessmentId === ass.id
                          ? "bg-primary text-primary-foreground border-primary"
                          : "bg-muted/40 hover:bg-accent"
                      }`}
                      onClick={() => selectAssessmentForEditing(ass.id)}
                    >
                      <span>
                        Edit: {ass.title} (/{ass.maxMarks})
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteAssessment(ass.id);
                        }}
                        className="opacity-70 hover:opacity-100"
                        title="Delete assessment"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {loading ? (
                <div className="py-10 flex justify-center">
                  <Loader2 className="h-6 w-6 animate-spin text-primary" />
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm border-collapse">
                    <thead>
                      <tr className="border-b text-left text-xs uppercase text-muted-foreground">
                        <th className="py-2.5 px-2">Roll</th>
                        <th className="py-2.5 px-2">Student Name</th>
                        <th className="py-2.5 px-2 text-center">
                          Att. (/{maxMarksSummary.attendanceMax})
                        </th>
                        {assessments.map((a) => (
                          <th
                            key={a.id}
                            className={`py-2.5 px-2 text-center ${
                              a.id === activeAssessmentId
                                ? "text-primary font-extrabold"
                                : ""
                            }`}
                          >
                            {a.title} (/{a.maxMarks})
                          </th>
                        ))}
                        <th className="py-2.5 px-2 text-center font-extrabold">
                          Total (/{maxMarksSummary.combinedMax})
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {rows.map((r) => (
                        <tr key={r.studentId} className="hover:bg-muted/30">
                          <td className="py-2 px-2 font-mono text-xs font-semibold">
                            {r.rollNumber}
                          </td>
                          <td className="py-2 px-2 font-medium">{r.name}</td>
                          <td className="py-2 px-2 text-center">
                            <span className="font-semibold">
                              {r.attendanceMarks}
                            </span>{" "}
                            <span className="text-[11px] text-muted-foreground">
                              ({r.attendancePercentage.toFixed(0)}%)
                            </span>
                          </td>
                          {assessments.map((a) => (
                            <td key={a.id} className="py-2 px-2 text-center">
                              {a.id === activeAssessmentId ? (
                                <Input
                                  type="number"
                                  step="0.5"
                                  min={0}
                                  max={a.maxMarks}
                                  value={draftMarks[r.studentId] ?? ""}
                                  onChange={(e) =>
                                    setDraftMarks((prev) => ({
                                      ...prev,
                                      [r.studentId]: e.target.value,
                                    }))
                                  }
                                  className="h-8 w-20 mx-auto text-center font-bold"
                                />
                              ) : (
                                <span>
                                  {r.marksByAssessment[a.id] ?? "-"}
                                </span>
                              )}
                            </td>
                          ))}
                          <td className="py-2 px-2 text-center font-extrabold text-primary">
                            {r.grandTotal}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* TAB 2: VISUAL COURSE SYLLABUS TRACKER */}
      {tab === "syllabus" && (
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <CardTitle>Course Syllabus Completion Tracker</CardTitle>
                <CardDescription>
                  Visible in real time to both the Course Teacher and Batch CR
                </CardDescription>
              </div>
              <Badge variant="success" className="text-sm px-3 py-1">
                {syllabusPct}% Syllabus Completed
              </Badge>
            </div>

            {/* Visual Progress Bar */}
            <div className="w-full h-3 rounded-full bg-muted overflow-hidden mt-3">
              <div
                className="h-full bg-gradient-to-r from-cyan-600 to-emerald-600 transition-all duration-300"
                style={{ width: `${syllabusPct}%` }}
              />
            </div>
          </CardHeader>

          <CardContent className="space-y-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newTopicTitle.trim()) return;
                const next = [
                  ...topics,
                  {
                    id: `topic-${Date.now()}`,
                    title: newTopicTitle.trim(),
                    completed: false,
                  },
                ];
                setNewTopicTitle("");
                persistSyllabusTopics(next);
              }}
              className="flex gap-2"
            >
              <Input
                placeholder="Add new chapter or syllabus module (e.g. Ch 7: Sports Nutrition)"
                value={newTopicTitle}
                onChange={(e) => setNewTopicTitle(e.target.value)}
              />
              <Button type="submit">
                <Plus className="h-4 w-4" /> Add Topic
              </Button>
            </form>

            <div className="space-y-2">
              {topics.length === 0 ? (
                <p className="text-sm text-muted-foreground py-4 text-center">
                  No syllabus chapters added yet. Add your course topics above.
                </p>
              ) : (
                topics.map((tp) => (
                  <div
                    key={tp.id}
                    className={`flex items-center justify-between gap-3 rounded-xl border p-3.5 transition ${
                      tp.completed
                        ? "bg-emerald-50/60 border-emerald-300 dark:bg-emerald-950/30 dark:border-emerald-800"
                        : "bg-card"
                    }`}
                  >
                    <label className="flex items-center gap-3 cursor-pointer flex-1">
                      <input
                        type="checkbox"
                        checked={tp.completed}
                        onChange={() => {
                          const updated = topics.map((x) =>
                            x.id === tp.id
                              ? { ...x, completed: !x.completed }
                              : x
                          );
                          persistSyllabusTopics(updated);
                        }}
                        className="h-4 w-4 rounded"
                      />
                      <span
                        className={`text-sm font-semibold ${
                          tp.completed ? "text-emerald-900 dark:text-emerald-200" : ""
                        }`}
                      >
                        {tp.title}
                      </span>
                    </label>

                    <div className="flex items-center gap-2">
                      {tp.completed && (
                        <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          if (
                            !window.confirm(
                              `Remove syllabus topic "${tp.title}"?`
                            )
                          ) {
                            return;
                          }
                          persistSyllabusTopics(
                            topics.filter((x) => x.id !== tp.id)
                          );
                        }}
                        className="text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
