import { NextResponse } from "next/server";
import fs from "fs/promises";
import { existsSync } from "fs";
import path from "path";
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

export async function GET(
  _req: Request,
  { params }: { params: { filename: string } }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  const safeName = path.basename(params.filename || "");
  if (!safeName || safeName.includes("..")) {
    return NextResponse.json({ ok: false, error: "Invalid filename" }, { status: 400 });
  }

  // Scope CR downloads to study materials belonging to their own batch
  if (user.role === "CR") {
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

  const storagePath = path.join(process.cwd(), "storage", "materials", safeName);
  const legacyPath = path.join(
    process.cwd(),
    "public",
    "uploads",
    "materials",
    safeName
  );
  const filePath = existsSync(storagePath)
    ? storagePath
    : existsSync(legacyPath)
    ? legacyPath
    : null;

  if (!filePath) {
    return NextResponse.json({ ok: false, error: "File not found" }, { status: 404 });
  }

  const ext = path.extname(safeName).toLowerCase();
  const contentType = MIME_MAP[ext] || "application/octet-stream";
  const fileBuffer = await fs.readFile(filePath);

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
