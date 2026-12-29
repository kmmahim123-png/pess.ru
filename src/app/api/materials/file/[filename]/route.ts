import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const MIME_MAP: Record<string, string> = {
  ".pdf": "application/pdf",
  ".pptx":
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  ".ppt": "application/vnd.ms-powerpoint",
  ".docx":
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".doc": "application/msword",
};

function getExt(name: string): string {
  const idx = name.lastIndexOf(".");
  return idx >= 0 ? name.slice(idx).toLowerCase() : "";
}

export async function GET(
  _req: Request,
  context: { params: Promise<{ filename: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  const resolvedParams = await context.params;
  const rawName = resolvedParams?.filename || "";
  const safeName = rawName.split("/").pop()?.split("\\").pop() || "";
  if (!safeName || safeName.includes("..")) {
    return NextResponse.json({ ok: false, error: "Invalid filename" }, { status: 400 });
  }

  // Scope CR & Student downloads to study materials belonging to their own batch
  if (user.role === "CR" || user.role === "STUDENT") {
    if (!user.batchId) {
      return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
    }
    const fileUrl = `/api/materials/file/${safeName}`;
    const matchingMaterial = await prisma.studyMaterial.findFirst({
      where: {
        OR: [{ originalFileUrl: fileUrl }, { pdfFileUrl: fileUrl }],
        course: { batchId: user.batchId },
      },
      select: { id: true },
    });
    if (!matchingMaterial) {
      return NextResponse.json(
        { ok: false, error: "You can only download study materials for your own batch" },
        { status: 403 }
      );
    }
  }

  const blob = await prisma.materialBlob.findUnique({
    where: { filename: safeName },
  });

  if (!blob) {
    return NextResponse.json({ ok: false, error: "File not found" }, { status: 404 });
  }

  const ext = getExt(safeName);
  const contentType = blob.mimeType || MIME_MAP[ext] || "application/octet-stream";
  const fileBuffer = Buffer.from(blob.base64Data, "base64");

  return new NextResponse(fileBuffer, {
    status: 200,
    headers: {
      "Content-Type": contentType,
      "Content-Disposition": `${
        ext === ".pdf" ? "inline" : "attachment"
      }; filename="${safeName}"`,
      "Cache-Control": "private, max-age=3600",
    },
  });
}
