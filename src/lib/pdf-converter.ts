import { execFile } from "child_process";
import { promisify } from "util";
import fs from "fs/promises";
import { existsSync } from "fs";
import path from "path";
import JSZip from "jszip";
import { jsPDF } from "jspdf";

const execFileAsync = promisify(execFile);

/**
 * Detects LibreOffice headless CLI (`soffice`) across Windows, Linux, and macOS
 */
function findLibreOfficeBinary(): string | null {
  if (process.env.LIBREOFFICE_PATH && existsSync(process.env.LIBREOFFICE_PATH)) {
    return process.env.LIBREOFFICE_PATH;
  }

  const candidates = [
    "C:\\Program Files\\LibreOffice\\program\\soffice.exe",
    "C:\\Program Files (x86)\\LibreOffice\\program\\soffice.exe",
    "/usr/bin/soffice",
    "/usr/bin/libreoffice",
    "/usr/local/bin/soffice",
    "/Applications/LibreOffice.app/Contents/MacOS/soffice",
  ];

  for (const candidate of candidates) {
    if (existsSync(candidate)) return candidate;
  }
  return null;
}

function decodeXmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : "";
    })
    .replace(/&#(\d+);/g, (_, dec) => {
      const code = Number(dec);
      return Number.isFinite(code) ? String.fromCodePoint(code) : "";
    });
}

/**
 * Extracts text paragraphs per slide from an OOXML .pptx buffer
 */
async function extractPptxSlides(buffer: Buffer): Promise<string[][]> {
  const zip = await JSZip.loadAsync(buffer);
  const slideFiles = Object.keys(zip.files)
    .filter((name) => /^ppt\/slides\/slide\d+\.xml$/i.test(name))
    .sort((a, b) => {
      const numA = parseInt(a.match(/slide(\d+)\.xml/i)?.[1] || "0", 10);
      const numB = parseInt(b.match(/slide(\d+)\.xml/i)?.[1] || "0", 10);
      return numA - numB;
    });

  const slides: string[][] = [];
  for (const file of slideFiles) {
    const xml = await zip.files[file].async("string");
    const paragraphs = xml.split(/<\/a:p>/i);
    const lines: string[] = [];
    for (const p of paragraphs) {
      const texts = Array.from(p.matchAll(/<a:t[^>]*>([\s\S]*?)<\/a:t>/gi)).map(
        (m) => decodeXmlEntities(m[1])
      );
      const line = texts.join("").trim();
      if (line) lines.push(line);
    }
    slides.push(lines.length ? lines : ["(Visual / Diagram Slide)"]);
  }
  return slides;
}

/**
 * Extracts text paragraphs from an OOXML .docx buffer
 */
async function extractDocxParagraphs(buffer: Buffer): Promise<string[]> {
  const zip = await JSZip.loadAsync(buffer);
  const docFile = zip.files["word/document.xml"];
  if (!docFile) return [];
  const xml = await docFile.async("string");
  const paragraphs = xml.split(/<\/w:p>/i);
  const lines: string[] = [];
  for (const p of paragraphs) {
    const texts = Array.from(p.matchAll(/<w:t[^>]*>([\s\S]*?)<\/w:t>/gi)).map(
      (m) => decodeXmlEntities(m[1])
    );
    const line = texts.join("").trim();
    if (line) lines.push(line);
  }
  return lines;
}

/**
 * Pure-Node Fallback PDF Generator when LibreOffice is not installed on the host machine.
 * Extracts actual slide contents from .pptx or paragraphs from .docx and builds a clean,
 * downloadable RU lecture PDF handout so students/CRs always receive an instant PDF!
 */
async function generateFallbackPdf(opts: {
  inputPath: string;
  outputPdfPath: string;
  ext: string;
  title: string;
  courseCode?: string;
}): Promise<boolean> {
  const buffer = await fs.readFile(opts.inputPath);
  const ext = opts.ext.toLowerCase().replace(/^\./, "");

  if (ext === "pptx") {
    const slides = await extractPptxSlides(buffer).catch(() => []);
    const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
    const pageW = doc.internal.pageSize.getWidth();
    const pageH = doc.internal.pageSize.getHeight();

    const slidesToRender =
      slides.length > 0
        ? slides
        : [[opts.title, "Lecture presentation uploaded via DeptSync RU.", "Download the original PowerPoint file for animations & media."]];

    const drawSlideChrome = (slideNum: number, isContinuation: boolean) => {
      doc.setFillColor(15, 41, 66);
      doc.rect(0, 0, pageW, 20, "F");
      doc.setTextColor(255, 255, 255);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(12);
      doc.text(
        `UNIVERSITY OF RAJSHAHI — Dept. of Physical Education & Sports Science`,
        14,
        9
      );
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9.5);
      doc.text(
        `${opts.courseCode ? opts.courseCode + " | " : ""}${opts.title}  —  Slide ${slideNum} of ${slidesToRender.length}${isContinuation ? " (cont.)" : ""}`,
        14,
        15.5
      );
      doc.setFontSize(8.5);
      doc.setTextColor(120, 130, 140);
      doc.text(
        `Auto-generated PDF Handout • DeptSync RU Slide Hub`,
        16,
        pageH - 8
      );
    };

    slidesToRender.forEach((lines, idx) => {
      if (idx > 0) doc.addPage();
      drawSlideChrome(idx + 1, false);

      // Slide title
      const [heading, ...bullets] = lines;
      doc.setTextColor(15, 41, 66);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(20);
      const wrappedHeading = doc.splitTextToSize(heading || `Slide ${idx + 1}`, pageW - 30);
      doc.text(wrappedHeading, 16, 36);

      // Divider
      const afterHeadingY = 36 + wrappedHeading.length * 8;
      doc.setDrawColor(21, 128, 141);
      doc.setLineWidth(0.6);
      doc.line(16, afterHeadingY, pageW - 16, afterHeadingY);

      // Bullet points (continue cleanly onto next page if overflow)
      doc.setTextColor(35, 45, 55);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(13);
      let y = afterHeadingY + 11;
      for (const b of bullets) {
        const wrapped = doc.splitTextToSize(`•  ${b}`, pageW - 36);
        if (y + wrapped.length * 7 > pageH - 16) {
          doc.addPage();
          drawSlideChrome(idx + 1, true);
          doc.setTextColor(35, 45, 55);
          doc.setFont("helvetica", "normal");
          doc.setFontSize(13);
          y = 32;
        }
        doc.text(wrapped, 18, y);
        y += wrapped.length * 7 + 3;
      }
    });

    const pdfBytes = Buffer.from(doc.output("arraybuffer"));
    await fs.writeFile(opts.outputPdfPath, pdfBytes);
    return true;
  }

  // .docx or legacy .ppt / .doc fallback
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();

  doc.setFillColor(15, 41, 66);
  doc.rect(0, 0, pageW, 24, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text("UNIVERSITY OF RAJSHAHI", 14, 10);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.text(
    `Department of Physical Education & Sports Science | ${opts.courseCode || "Study Material"}`,
    14,
    17
  );

  doc.setTextColor(15, 41, 66);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  const titleLines = doc.splitTextToSize(opts.title, pageW - 28);
  doc.text(titleLines, 14, 36);

  let y = 36 + titleLines.length * 7 + 6;
  doc.setDrawColor(200, 210, 220);
  doc.line(14, y, pageW - 14, y);
  y += 9;

  let paragraphs: string[] = [];
  if (ext === "docx") {
    paragraphs = await extractDocxParagraphs(buffer).catch(() => []);
  }
  if (!paragraphs.length) {
    paragraphs = [
      `Lecture Material: ${opts.title}`,
      `Original format (.${ext}) is stored on DeptSync RU and available for direct download alongside this PDF summary.`,
      `Note for System Admin: Install LibreOffice on the host server for full visual layout conversion of legacy .${ext} files.`,
    ];
  }

  doc.setFont("helvetica", "normal");
  doc.setFontSize(11);
  doc.setTextColor(30, 40, 50);

  for (const para of paragraphs) {
    const lines = doc.splitTextToSize(para, pageW - 28);
    if (y + lines.length * 6 > pageH - 18) {
      doc.addPage();
      y = 20;
    }
    doc.text(lines, 14, y);
    y += lines.length * 6 + 3;
  }

  const pdfBytes = Buffer.from(doc.output("arraybuffer"));
  await fs.writeFile(opts.outputPdfPath, pdfBytes);
  return true;
}

export interface OfficeToPdfResult {
  converted: boolean;
  pdfFilePath: string | null;
  method: "native-pdf" | "libreoffice" | "fallback-pdf" | "original-only";
}

/**
 * Converts uploaded .pptx / .ppt / .docx / .doc to .pdf:
 *  1. Uses LibreOffice headless CLI (`soffice --headless --convert-to pdf`) when installed.
 *  2. Falls back gracefully to pure-JS OOXML -> PDF renderer when LibreOffice is not present.
 */
export async function convertOfficeToPdf(opts: {
  inputPath: string;
  outDir: string;
  title: string;
  courseCode?: string;
}): Promise<OfficeToPdfResult> {
  const ext = path.extname(opts.inputPath).toLowerCase();
  if (ext === ".pdf") {
    return {
      converted: true,
      pdfFilePath: opts.inputPath,
      method: "native-pdf",
    };
  }

  const baseName = path.basename(opts.inputPath, ext);
  const expectedPdfPath = path.join(opts.outDir, `${baseName}.pdf`);

  // Attempt 1: LibreOffice Headless CLI
  const soffice = findLibreOfficeBinary() || "soffice";
  try {
    await execFileAsync(
      soffice,
      ["--headless", "--convert-to", "pdf", "--outdir", opts.outDir, opts.inputPath],
      { timeout: 45000 }
    );
    if (existsSync(expectedPdfPath)) {
      return {
        converted: true,
        pdfFilePath: expectedPdfPath,
        method: "libreoffice",
      };
    }
  } catch {
    // LibreOffice not installed on host — proceed cleanly to pure-Node fallback
  }

  // Attempt 2: Pure-Node OOXML (.pptx / .docx) -> PDF Fallback Renderer
  try {
    const fallbackPdfPath = path.join(opts.outDir, `${baseName}-handout.pdf`);
    const ok = await generateFallbackPdf({
      inputPath: opts.inputPath,
      outputPdfPath: fallbackPdfPath,
      ext,
      title: opts.title,
      courseCode: opts.courseCode,
    });
    if (ok && existsSync(fallbackPdfPath)) {
      return {
        converted: true,
        pdfFilePath: fallbackPdfPath,
        method: "fallback-pdf",
      };
    }
  } catch (err) {
    console.warn("[DeptSync PDF Fallback Warning]:", err);
  }

  return {
    converted: false,
    pdfFilePath: null,
    method: "original-only",
  };
}
