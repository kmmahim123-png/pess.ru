"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  BookOpen,
  CopyPlus,
  Download,
  FileCheck2,
  FileText,
  Loader2,
  Search,
  Trash2,
  Upload,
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useLanguage, useToast } from "@/components/providers/app-providers";
import { formatCourseLabel } from "@/lib/utils";

interface MaterialItem {
  id: string;
  courseId: string;
  title: string;
  topic: string | null;
  originalFileName: string;
  originalFileUrl: string;
  pdfFileUrl: string | null;
  fileType: string;
  fileSize: number;
  conversionMethod: string | null;
  sessionYear: string;
  reusedFromId: string | null;
  createdAt: string;
  course: {
    id: string;
    code: string;
    title: string;
    batch: { id: string; name: string; session: string };
  };
  teacher: { id: string; name: string };
}

function SlideAndMaterialHubInner() {
  const searchParams = useSearchParams();
  const initialCourseId = searchParams.get("courseId") || "";

  const { t } = useLanguage();
  const { toast } = useToast();

  const [role, setRole] = useState<string>("");
  const [userId, setUserId] = useState<string>("");
  const [materials, setMaterials] = useState<MaterialItem[]>([]);
  const [archive, setArchive] = useState<MaterialItem[]>([]);
  const [knownSessions, setKnownSessions] = useState<string[]>([]);
  const [courses, setCourses] = useState<
    Array<{
      id: string;
      code: string;
      title: string;
      teacher: { id: string };
      batch: { name: string; session: string };
    }>
  >([]);

  const [filterCourse, setFilterCourse] = useState(initialCourseId);
  const [filterSession, setFilterSession] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);

  // Upload Form
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadCourseId, setUploadCourseId] = useState("");
  const [uploadTitle, setUploadTitle] = useState("");
  const [uploadTopic, setUploadTopic] = useState("");
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  // 1-Click Reuse Previous Year Modal
  const [reuseOpen, setReuseOpen] = useState(false);
  const [targetCourseId, setTargetCourseId] = useState("");
  const [selectedArchiveIds, setSelectedArchiveIds] = useState<string[]>([]);
  const [reusing, setReusing] = useState(false);

  const loadMaterials = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (filterCourse) qs.set("courseId", filterCourse);
      if (filterSession) qs.set("sessionYear", filterSession);

      const [mRes, cRes, meRes] = await Promise.all([
        fetch(`/api/materials?${qs.toString()}`),
        fetch("/api/courses"),
        fetch("/api/auth/me"),
      ]);
      const mData = await mRes.json();
      const cData = await cRes.json();
      const meData = await meRes.json();

      if (meData.ok && meData.user) {
        setRole(meData.user.role);
        setUserId(meData.user.id);
      }
      if (mData.ok) {
        const mats: MaterialItem[] = mData.materials || [];
        const arch: MaterialItem[] = mData.reusableArchive || [];
        setMaterials(mats);
        setArchive(arch);
        setKnownSessions((prev) =>
          Array.from(
            new Set([
              ...prev,
              ...mats.map((m) => m.sessionYear),
              ...arch.map((m) => m.sessionYear),
            ])
          ).sort()
        );
      }
      if (cData.ok && Array.isArray(cData.courses)) {
        setCourses(cData.courses);
        const ownCourses =
          meData.user?.role === "TEACHER"
            ? cData.courses.filter(
                (c: { teacher: { id: string } }) =>
                  c.teacher.id === meData.user.id
              )
            : cData.courses;
        if (ownCourses[0]) {
          setUploadCourseId((prev) => prev || ownCourses[0].id);
          setTargetCourseId((prev) => prev || ownCourses[0].id);
        }
      }
    } finally {
      setLoading(false);
    }
  }, [filterCourse, filterSession]);

  useEffect(() => {
    loadMaterials();
  }, [loadMaterials]);

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!uploadFile || !uploadCourseId) return;

    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("courseId", uploadCourseId);
      fd.append("title", uploadTitle);
      fd.append("topic", uploadTopic);
      fd.append("file", uploadFile);

      const res = await fetch("/api/materials", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        toast({
          title: "Upload Failed",
          description: data.error || "Could not upload slide",
          variant: "error",
        });
        setUploading(false);
        return;
      }

      toast({
        title: "Slide Uploaded & CR Alerted!",
        description:
          data.conversionMethod === "libreoffice"
            ? "Auto-converted to PDF via LibreOffice & sent to Batch CR."
            : data.conversionMethod === "fallback-pdf"
            ? "Auto-converted to PDF Handout & sent to Batch CR."
            : "PDF shared directly with Batch CR.",
        variant: "success",
      });

      setUploadOpen(false);
      setUploadTitle("");
      setUploadTopic("");
      setUploadFile(null);
      loadMaterials();
    } catch {
      toast({
        title: "Network Error",
        description: "Unable to upload study material right now.",
        variant: "error",
      });
    } finally {
      setUploading(false);
    }
  }

  async function handleReuseSlides(e: React.FormEvent) {
    e.preventDefault();
    if (!targetCourseId || selectedArchiveIds.length === 0) return;

    setReusing(true);
    try {
      const res = await fetch("/api/materials", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "reuse",
          targetCourseId,
          materialIds: selectedArchiveIds,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        toast({
          title: "Reuse Failed",
          description: data.error || "Could not copy slides",
          variant: "error",
        });
        setReusing(false);
        return;
      }

      toast({
        title: `${data.reusedCount} Slide(s) Reused!`,
        description: "Instantly linked to the new batch & CR notified.",
        variant: "success",
      });
      setSelectedArchiveIds([]);
      setReuseOpen(false);
      loadMaterials();
    } catch {
      toast({
        title: "Network Error",
        description: "Unable to reuse slides right now.",
        variant: "error",
      });
    } finally {
      setReusing(false);
    }
  }

  async function handleDelete(id: string) {
    if (!window.confirm("Delete this lecture slide / study material?")) {
      return;
    }
    const res = await fetch(`/api/materials?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      toast({ title: "Material deleted", variant: "success" });
      loadMaterials();
    } else {
      const data = await res.json().catch(() => ({}));
      toast({
        title: "Delete Failed",
        description: data.error || "Could not delete study material",
        variant: "error",
      });
    }
  }

  const teacherCourses =
    role === "TEACHER"
      ? courses.filter((c) => c.teacher.id === userId)
      : courses;

  const uniqueSessions = Array.from(
    new Set([
      ...knownSessions,
      ...materials.map((m) => m.sessionYear),
      ...courses.map((c) => c.batch.session),
    ])
  ).filter(Boolean);

  const visibleMaterials = materials.filter((m) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      m.title.toLowerCase().includes(q) ||
      (m.topic || "").toLowerCase().includes(q) ||
      m.course.code.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            {t(
              "Slide & Study Material Hub",
              "লেকচার স্লাইড ও স্টাডি ম্যাটেরিয়াল হাব"
            )}
          </h1>
          <p className="text-sm text-muted-foreground">
            Course &rarr; Session/Batch &rarr; Lectures • Automatic .pptx/.docx to
            .pdf conversion
          </p>
        </div>

        {(role === "TEACHER" || role === "ADMIN") && (
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => setReuseOpen(true)}>
              <CopyPlus className="h-4 w-4 text-cyan-700" />
              {t("Reuse Previous Session Slides", "পূর্ববর্তী সেশনের স্লাইড রিইউজ")}
            </Button>
            <Button onClick={() => setUploadOpen(true)}>
              <Upload className="h-4 w-4" />
              {t("Upload Slide / Doc", "স্লাইড আপলোড")}
            </Button>
          </div>
        )}
      </div>

      {/* Hierarchical Filter Bar: Course -> Session -> Topic */}
      <Card>
        <CardContent className="p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
          <select
            value={filterCourse}
            onChange={(e) => setFilterCourse(e.target.value)}
            className="flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
          >
            <option value="">All Courses</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {formatCourseLabel(c.code, c.title)} ({c.batch.name})
              </option>
            ))}
          </select>

          <select
            value={filterSession}
            onChange={(e) => setFilterSession(e.target.value)}
            className="flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
          >
            <option value="">All Academic Sessions</option>
            {uniqueSessions.map((s) => (
              <option key={s} value={s}>
                Session {s}
              </option>
            ))}
          </select>

          <div className="relative">
            <Search className="h-4 w-4 absolute left-3 top-3 text-muted-foreground" />
            <Input
              placeholder="Search lecture title or chapter topic..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>
        </CardContent>
      </Card>

      {/* Materials Grid */}
      {loading ? (
        <div className="py-16 flex justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      ) : visibleMaterials.length === 0 ? (
        <Card>
          <CardContent className="p-10 text-center space-y-2">
            <BookOpen className="h-8 w-8 mx-auto text-muted-foreground" />
            <p className="font-bold">No study materials found</p>
            <p className="text-xs text-muted-foreground">
              Upload a PowerPoint (.pptx), Word (.docx), or PDF lecture handout to
              share instantly with students and CRs.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {visibleMaterials.map((m) => (
            <Card key={m.id} className="flex flex-col justify-between">
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge>{m.course.code}</Badge>
                    <Badge variant="secondary">Session {m.sessionYear}</Badge>
                    {m.pdfFileUrl && (
                      <Badge variant="success" className="gap-1">
                        <FileCheck2 className="h-3 w-3" />
                        Auto-PDF Ready
                      </Badge>
                    )}
                    {m.reusedFromId && (
                      <Badge variant="info">Reused Slide</Badge>
                    )}
                  </div>
                  {(role === "ADMIN" ||
                    (role === "TEACHER" && m.teacher.id === userId)) && (
                    <button
                      onClick={() => handleDelete(m.id)}
                      className="text-muted-foreground hover:text-destructive"
                      title="Delete material"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
                <CardTitle className="text-base pt-1">{m.title}</CardTitle>
                <CardDescription>
                  {m.course.title} • {m.course.batch.name}
                  {m.topic ? ` • ${m.topic}` : ""}
                </CardDescription>
              </CardHeader>

              <CardContent className="pt-0 space-y-3">
                <p className="text-xs text-muted-foreground">
                  Uploaded by <strong>{m.teacher.name}</strong> •{" "}
                  {new Date(m.createdAt).toLocaleDateString("en-GB")} •{" "}
                  {m.fileType.toUpperCase()}
                </p>

                <div className="flex flex-wrap gap-2">
                  {m.pdfFileUrl && (
                    <Button asChild size="sm" variant="teal" className="flex-1">
                      <a href={m.pdfFileUrl} download target="_blank" rel="noreferrer">
                        <Download className="h-3.5 w-3.5" />
                        Download PDF
                      </a>
                    </Button>
                  )}
                  {(!m.pdfFileUrl || m.pdfFileUrl !== m.originalFileUrl) && (
                    <Button asChild size="sm" variant="outline" className="flex-1">
                      <a
                        href={m.originalFileUrl}
                        download={m.originalFileName}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <FileText className="h-3.5 w-3.5" />
                        Original ({m.fileType.toUpperCase()})
                      </a>
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* UPLOAD & AUTO-CONVERT DIALOG */}
      <Dialog open={uploadOpen} onOpenChange={setUploadOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Upload Lecture Slide / Document</DialogTitle>
            <DialogDescription>
              Upload <code>.pptx</code>, <code>.ppt</code>, <code>.docx</code>, or{" "}
              <code>.pdf</code>. PowerPoint and Word files are automatically
              converted to PDF and pushed to the Batch CR!
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleUpload} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase text-muted-foreground">
                Course &amp; Batch
              </label>
              <select
                value={uploadCourseId}
                onChange={(e) => setUploadCourseId(e.target.value)}
                className="flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
                required
              >
                {teacherCourses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {formatCourseLabel(c.code, c.title)} ({c.batch.name})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase text-muted-foreground">
                Lecture Title
              </label>
              <Input
                placeholder="e.g. Lecture 04 — Angular Momentum in Gymnastics"
                value={uploadTitle}
                onChange={(e) => setUploadTitle(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase text-muted-foreground">
                Chapter / Topic (Optional)
              </label>
              <Input
                placeholder="e.g. Chapter 3: Angular Kinetics"
                value={uploadTopic}
                onChange={(e) => setUploadTopic(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase text-muted-foreground">
                Select File (.pptx, .docx, .pdf)
              </label>
              <Input
                type="file"
                accept=".pdf,.pptx,.ppt,.docx,.doc"
                onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
                required
              />
            </div>

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setUploadOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={uploading || !uploadFile}>
                {uploading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Upload className="h-4 w-4" />
                )}
                Upload &amp; Auto-Convert PDF
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* 1-CLICK REUSE PREVIOUS SESSION SLIDES DIALOG */}
      <Dialog open={reuseOpen} onOpenChange={setReuseOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>1-Click Reuse Previous Session Slides</DialogTitle>
            <DialogDescription>
              Select lecture slides from previous academic sessions to share with
              your current batch immediately without re-uploading.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleReuseSlides} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase text-muted-foreground">
                Destination Course &amp; New Batch
              </label>
              <select
                value={targetCourseId}
                onChange={(e) => setTargetCourseId(e.target.value)}
                className="flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
                required
              >
                {teacherCourses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {formatCourseLabel(c.code, c.title)} &rarr; {c.batch.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="max-h-72 overflow-y-auto rounded-xl border divide-y">
              {archive.length === 0 ? (
                <p className="p-4 text-xs text-muted-foreground text-center">
                  No previously uploaded slides available yet.
                </p>
              ) : (
                archive.map((item) => {
                  const checked = selectedArchiveIds.includes(item.id);
                  return (
                    <label
                      key={item.id}
                      className="flex items-start gap-3 p-3 cursor-pointer hover:bg-accent/50 text-xs"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedArchiveIds((prev) => [...prev, item.id]);
                          } else {
                            setSelectedArchiveIds((prev) =>
                              prev.filter((id) => id !== item.id)
                            );
                          }
                        }}
                        className="mt-0.5 h-4 w-4"
                      />
                      <div className="flex-1 min-w-0">
                        <p className="font-bold truncate">{item.title}</p>
                        <p className="text-muted-foreground">
                          {item.course.code} • Session {item.sessionYear} •{" "}
                          {item.fileType.toUpperCase()}
                        </p>
                      </div>
                    </label>
                  );
                })
              )}
            </div>

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setReuseOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={reusing || selectedArchiveIds.length === 0}
              >
                {reusing ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <CopyPlus className="h-4 w-4" />
                )}
                Share {selectedArchiveIds.length || ""} Selected Slide(s)
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function SlideAndMaterialHubPage() {
  return (
    <Suspense
      fallback={
        <div className="py-16 flex justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      }
    >
      <SlideAndMaterialHubInner />
    </Suspense>
  );
}
