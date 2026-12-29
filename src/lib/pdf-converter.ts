import JSZip from "jszip";
import { jsPDF } from "jspdf";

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

async function extractPptxSlides(buffer: Uint8Array): Promise<string[][]> {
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

async function extractDocxParagraphs(buffer: Uint8Array): Promise<string[]> {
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

export interface PdfConversionResult {
  converted: boolean;
  pdfBytes: Uint8Array | null;
  method: "native-pdf" | "fallback-pdf" | "original-only";
  message: string;
}

/**
 * Pure-JS / Workers-compatible OOXML (.pptx / .docx) -> .pdf converter.
 * Runs fully in memory with zero filesystem or binary dependencies.
 */
export async function convertOfficeBufferToPdf(opts: {
  buffer: Uint8Array;
  ext: string;
  title: string;
  courseCode?: string;
}): Promise<PdfConversionResult> {
  const ext = opts.ext.toLowerCase().replace(/^\./, "");

  if (ext === "pdf") {
    return {
      converted: true,
      pdfBytes: opts.buffer,
      method: "native-pdf",
      message: "Native PDF uploaded",
    };
  }

  try {
    if (ext === "pptx") {
      const slides = await extractPptxSlides(opts.buffer).catch(() => []);
      const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
      const pageW = doc.internal.pageSize.getWidth();
      const pageH = doc.internal.pageSize.getHeight();
      const slideList = slides.length
        ? slides
        : [[opts.title, "Uploaded PowerPoint presentation converted to PDF handout."]];

      slideList.forEach((lines, idx) => {
        if (idx > 0) doc.addPage();
        doc.setFillColor(11, 46, 89);
        doc.rect(0, 0, pageW, 20, "F");
        doc.setTextColor(255, 255, 255);
        doc.setFontSize(11);
        doc.text(
          `DeptSync RU — Dept. of PESS, University of Rajshahi ${
            opts.courseCode ? `| ${opts.courseCode}` : ""
          }`,
          14,
          12.5
        );
        doc.setFontSize(10);
        doc.text(`Slide ${idx + 1} / ${slideList.length}`, pageW - 36, 12.5);

        doc.setTextColor(15, 23, 42);
        let y = 34;
        lines.forEach((line, lineIdx) => {
          doc.setFontSize(lineIdx === 0 ? 18 : 12);
          const wrapped = doc.splitTextToSize(line, pageW - 28);
          for (const wLine of wrapped) {
            if (y > pageH - 18) break;
            doc.text(wLine, 14, y);
            y += lineIdx === 0 ? 9 : 7;
          }
          if (lineIdx === 0) y += 4;
        });

        doc.setFontSize(8);
        doc.setTextColor(100, 116, 139);
        doc.text(opts.title, 14, pageH - 8);
      });

      return {
        converted: true,
        pdfBytes: new Uint8Array(doc.output("arraybuffer")),
        method: "fallback-pdf",
        message: "Converted .pptx slides to downloadable PDF handout.",
      };
    }

    if (ext === "docx") {
      const paragraphs = await extractDocxParagraphs(opts.buffer).catch(() => []);
      const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
      const pageW = doc.internal.pageSize.getWidth();
      const pageH = doc.internal.pageSize.getHeight();

      const drawHeader = () => {
        doc.setFillColor(11, 46, 89);
        doc.rect(0, 0, pageW, 18, "F");
        doc.setTextColor(255, 255, 255);
        doc.setFontSize(10);
        doc.text(
          `DeptSync RU — University of Rajshahi ${opts.courseCode ? `| ${opts.courseCode}` : ""}`,
          14,
          11
        );
        doc.setTextColor(15, 23, 42);
      };

      drawHeader();
      doc.setFontSize(15);
      doc.text(opts.title, 14, 28);
      doc.setFontSize(11);

      let y = 38;
      const bodyLines = paragraphs.length
        ? paragraphs
        : ["Uploaded Word document converted to PDF handout."];

      for (const para of bodyLines) {
        const wrapped = doc.splitTextToSize(para, pageW - 28);
        for (const line of wrapped) {
          if (y > pageH - 16) {
            doc.addPage();
            drawHeader();
            doc.setFontSize(11);
            y = 28;
          }
          doc.text(line, 14, y);
          y += 6.2;
        }
        y += 2;
      }

      return {
        converted: true,
        pdfBytes: new Uint8Array(doc.output("arraybuffer")),
        method: "fallback-pdf",
        message: "Converted .docx document to downloadable PDF handout.",
      };
    }

    // Legacy .ppt / .doc fallback cover handout
    const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    doc.setFillColor(11, 46, 89);
    doc.rect(0, 0, 210, 24, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(12);
    doc.text("DeptSync RU — Study Material Summary", 14, 15);
    doc.setTextColor(15, 23, 42);
    doc.setFontSize(16);
    doc.text(opts.title, 14, 40);
    doc.setFontSize(11);
    doc.text(
      `Course: ${opts.courseCode || "Department of PESS, University of Rajshahi"}`,
      14,
      50
    );
    doc.text(
      `Original legacy .${ext} file is attached and available for direct download in DeptSync RU.`,
      14,
      62
    );

    return {
      converted: true,
      pdfBytes: new Uint8Array(doc.output("arraybuffer")),
      method: "fallback-pdf",
      message: `Generated summary PDF for legacy .${ext} file.`,
    };
  } catch (err) {
    console.warn("[pdf-converter] fallback error:", err);
    return {
      converted: false,
      pdfBytes: null,
      method: "original-only",
      message: "Original file stored; PDF preview unavailable.",
    };
  }
}
