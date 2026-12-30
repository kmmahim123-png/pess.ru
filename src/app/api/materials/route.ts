import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { convertOfficeBufferToPdf } from "@/lib/pdf-converter";
import { notifyBatchCRs } from "@/lib/push";
import { isTeacherAssignedToCourse } from "@/lib/course-access";

const ALLOWED_EXTENSIONS = new Set([".pdf", ".pptx", ".ppt", ".docx", ".doc"]);
// D1 row limit friendly cap (8 MB per upload, plenty for lecture slides & PDFs)
const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;

const MIME_MAP: Record<string, string> = {
  ".pdf": "application/pdf",
  ".pptx":
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  ".ppt": "application/ms-powerpoint",
  ".docx":
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".doc": "application/msword",
};

function getExtension(filename: string): string {
  const idx = filename.lastIndexOf(".");
  return idx >= 0 ? filename.slice(idx).toLowerCase() : "";
}

function getBaseName(url: string): string {
  const parts = url.split("/");
  return parts[parts.length - 1] || "";
}

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const courseId = searchParams.get("courseId");
  const sessionYear = searchParams.get("sessionYear");

  const where: Record<string, unknown> = {};
  if (user.role === "CR" || user.role === "STUDENT") {
    if (!user.batchId) {
      return NextResponse.json({ ok: true, materials: [], reusableArchive: [] });
    }
    where.course = { batchId: user.batchId };
  }
  if (courseId) where.courseId = courseId;
  if (sessionYear) where.sessionYear = sessionYear;

  const materials = await prisma.studyMaterial.findMany({
    where,
    orderBy: { createdAt: "desc" },
    include: {
      course: {
        include: { batch: true },
      },
      teacher: {
        select: { id: true, name: true, designation: true },
      },
    },
  });

  let reusableArchive: typeof materials = [];
  if (user.role === "TEACHER" || user.role === "ADMIN") {
    reusableArchive = await prisma.studyMaterial.findMany({
      where: user.role === "TEACHER" ? { teacherId: user.id } : {},
      orderBy: { createdAt: "desc" },
      take: 60,
      include: {
        course: { include: { batch: true } },
        teacher: { select: { id: true, name: true, designation: true } },
      },
    });
  }

  return NextResponse.json({
    ok: true,
    materials,
    reusableArchive,
  });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user || (user.role !== "TEACHER" && user.role !== "ADMIN")) {
    return NextResponse.json(
      { ok: false, error: "Only Teachers and Admins can upload or reuse materials" },
      { status: 403 }
    );
  }

  const contentType = req.headers.get("content-type") || "";

  // Branch A: 1-Click Year-over-Year Reuse from Previous Session (JSON)
  if (contentType.includes("application/json")) {
    let body: { action?: unknown; targetCourseId?: unknown; materialIds?: unknown };
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ ok: false, error: "Invalid JSON payload" }, { status: 400 });
    }
    if (body.action !== "reuse") {
      return NextResponse.json({ ok: false, error: "Unsupported action" }, { status: 400 });
    }

    const targetCourseId = String(body.targetCourseId || "");
    const materialIds: string[] = Array.isArray(body.materialIds)
      ? body.materialIds.map((x) => String(x))
      : [];

    if (!targetCourseId || !materialIds.length) {
      return NextResponse.json(
        { ok: false, error: "Target course and at least one slide are required" },
        { status: 400 }
      );
    }

    const targetCourse = await prisma.course.findUnique({
      where: { id: targetCourseId },
      include: { batch: true },
    });
    if (!targetCourse) {
      return NextResponse.json({ ok: false, error: "Target course not found" }, { status: 404 });
    }
    if (user.role === "TEACHER") {
      const allowed = await isTeacherAssignedToCourse(targetCourse.id, user.id);
      if (!allowed) {
        return NextResponse.json(
          { ok: false, error: "You can only reuse slides into your own assigned courses" },
          { status: 403 }
        );
      }
    }

    const sources = await prisma.studyMaterial.findMany({
      where:
        user.role === "TEACHER"
          ? { id: { in: materialIds }, teacherId: user.id }
          : { id: { in: materialIds } },
    });

    const cloned = [];
    for (const src of sources) {
      const copy = await prisma.studyMaterial.create({
        data: {
          courseId: targetCourse.id,
          teacherId: user.id,
          title: src.title.replace(/\s*\(\d{4}-\d{2}\s*Archive\)/i, ""),
          topic: src.topic,
          originalFileName: src.originalFileName,
          originalFileUrl: src.originalFileUrl,
          pdfFileUrl: src.pdfFileUrl,
          fileType: src.fileType,
          fileSize: src.fileSize,
          conversionMethod: src.conversionMethod,
          sessionYear: targetCourse.batch.session,
          reusedFromId: src.id,
        },
      });
      cloned.push(copy);
    }

    if (cloned.length > 0) {
      await notifyBatchCRs({
        batchId: targetCourse.batchId,
        title: `📚 ${cloned.length} Study Material(s) Shared — ${targetCourse.code}`,
        body: `${user.name} shared ${cloned.length} lecture slide(s) for ${targetCourse.title}. Ready for PDF download!`,
        type: "SLIDE_UPLOAD",
        url: "/dashboard/materials",
        isUrgent: false,
      });
    }

    return NextResponse.json({ ok: true, reusedCount: cloned.length, materials: cloned });
  }

  // Branch B: File Upload + Pure-Workers Auto-PDF Conversion -> Cloudflare D1 Blob Storage
  try {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const courseId = String(formData.get("courseId") || "");
    const title = String(formData.get("title") || "").trim();
    const topic = String(formData.get("topic") || "").trim();

    if (!file || !courseId || !title) {
      return NextResponse.json(
        { ok: false, error: "Course, Lecture Title, and File are required" },
        { status: 400 }
      );
    }

    if (file.size === 0) {
      return NextResponse.json(
        { ok: false, error: "Uploaded file is empty (0 bytes)" },
        { status: 400 }
      );
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        { ok: false, error: "File exceeds maximum allowed size (8 MB)" },
        { status: 413 }
      );
    }

    const ext = getExtension(file.name);
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      return NextResponse.json(
        {
          ok: false,
          error: "Unsupported file format. Upload .pptx, .ppt, .docx, .doc, or .pdf",
        },
        { status: 400 }
      );
    }

    const course = await prisma.course.findUnique({
      where: { id: courseId },
      include: { batch: true },
    });
    if (!course) {
      return NextResponse.json({ ok: false, error: "Course not found" }, { status: 404 });
    }
    if (user.role === "TEACHER") {
      const allowed = await isTeacherAssignedToCourse(course.id, user.id);
      if (!allowed) {
        return NextResponse.json(
          { ok: false, error: "You can only upload study materials to your own assigned courses" },
          { status: 403 }
        );
      }
    }

    const safeStem = file.name
      .replace(/\.[^/.]+$/, "")
      .replace(/[^a-zA-Z0-9_-]/g, "-")
      .slice(0, 60);
    const uniqueBase = `${Date.now()}-${safeStem}`;
    const savedFileName = `${uniqueBase}${ext}`;

    const bytes = new Uint8Array(await file.arrayBuffer());
    const base64Original = Buffer.from(bytes).toString("base64");

    await prisma.materialBlob.upsert({
      where: { filename: savedFileName },
      update: {
        mimeType: MIME_MAP[ext] || "application/octet-stream",
        base64Data: base64Original,
        sizeBytes: bytes.length,
      },
      create: {
        filename: savedFileName,
        mimeType: MIME_MAP[ext] || "application/octet-stream",
        base64Data: base64Original,
        sizeBytes: bytes.length,
      },
    });

    const originalFileUrl = `/api/materials/file/${savedFileName}`;
    let pdfFileUrl: string | null = ext === ".pdf" ? originalFileUrl : null;
    let conversionMethod = "native-pdf";

    if (ext !== ".pdf") {
      const conversion = await convertOfficeBufferToPdf({
        buffer: bytes,
        ext,
        title,
        courseCode: course.code,
      });
      conversionMethod = conversion.method;
      if (conversion.converted && conversion.pdfBytes) {
        const pdfFileName = `${uniqueBase}.pdf`;
        await prisma.materialBlob.upsert({
          where: { filename: pdfFileName },
          update: {
            mimeType: "application/pdf",
            base64Data: Buffer.from(conversion.pdfBytes).toString("base64"),
            sizeBytes: conversion.pdfBytes.length,
          },
          create: {
            filename: pdfFileName,
            mimeType: "application/pdf",
            base64Data: Buffer.from(conversion.pdfBytes).toString("base64"),
            sizeBytes: conversion.pdfBytes.length,
          },
        });
        pdfFileUrl = `/api/materials/file/${pdfFileName}`;
      }
    }

    const created = await prisma.studyMaterial.create({
      data: {
        courseId: course.id,
        teacherId: user.id,
        title,
        topic: topic || null,
        originalFileName: file.name,
        originalFileUrl,
        pdfFileUrl,
        fileType: ext.replace(".", ""),
        fileSize: bytes.length,
        conversionMethod,
        sessionYear: course.batch.session,
      },
      include: {
        course: { include: { batch: true } },
        teacher: { select: { id: true, name: true } },
      },
    });

    await notifyBatchCRs({
      batchId: course.batchId,
      title: `📄 New Lecture Slide Uploaded — ${course.code}`,
      body: `${user.name} uploaded "${title}" (${
        pdfFileUrl ? "Auto-PDF Ready" : ext.toUpperCase()
      }). Tap to download for ${course.batch.name}.`,
      type: "SLIDE_UPLOAD",
      url: pdfFileUrl || "/dashboard/materials",
      isUrgent: false,
    });

    return NextResponse.json({
      ok: true,
      material: created,
      conversionMethod,
    });
  } catch (err) {
    console.error("[materials upload error]:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to upload and convert study material" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request) {
  const user = await getCurrentUser();
  if (!user || (user.role !== "TEACHER" && user.role !== "ADMIN")) {
    return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ ok: false, error: "Material id required" }, { status: 400 });
  }

  const mat = await prisma.studyMaterial.findUnique({ where: { id } });
  if (!mat) {
    return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });
  }
  if (user.role === "TEACHER" && mat.teacherId !== user.id) {
    return NextResponse.json({ ok: false, error: "Not owner" }, { status: 403 });
  }

  await prisma.studyMaterial.delete({ where: { id } });

  const candidateUrls = Array.from(
    new Set([mat.originalFileUrl, mat.pdfFileUrl].filter((u): u is string => Boolean(u)))
  );
  for (const url of candidateUrls) {
    const stillReferenced = await prisma.studyMaterial.count({
      where: {
        OR: [{ originalFileUrl: url }, { pdfFileUrl: url }],
      },
    });
    if (stillReferenced === 0 && url.startsWith("/api/materials/file/")) {
      const safeName = getBaseName(url);
      if (safeName && !safeName.includes("..")) {
        await prisma.materialBlob
          .delete({ where: { filename: safeName } })
          .catch(() => {});
      }
    }
  }

  return NextResponse.json({ ok: true });
}
