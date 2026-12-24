"use client";

import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";

async function loadLogoDataUrl(): Promise<string | null> {
  try {
    const res = await fetch("/logo-pdf.png");
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export async function exportOfficialAttendancePdf(opts: {
  courseCode: string;
  courseTitle: string;
  batchName: string;
  teacherName: string;
  attendanceMaxMarks: number;
  totalClasses: number;
  summary: {
    collegiateCount: number;
    nonCollegiateCount: number;
    disCollegiateCount: number;
    averagePercentage: number;
  };
  rows: Array<{
    rollNumber: string;
    name: string;
    attended: number;
    percentage: number;
    status: string;
    marks: number;
  }>;
}) {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();
  const logoData = await loadLogoDataUrl();

  if (logoData) {
    doc.addImage(logoData, "PNG", 14, 10, 20, 20);
  }

  doc.setTextColor(15, 41, 66);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.text("UNIVERSITY OF RAJSHAHI", pageW / 2 + 6, 16, { align: "center" });

  doc.setFontSize(11.5);
  doc.text(
    "Department of Physical Education and Sports Science",
    pageW / 2 + 6,
    22,
    { align: "center" }
  );

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(70, 80, 90);
  doc.text(
    "OFFICIAL ATTENDANCE & COLLEGIATE COMPLIANCE SHEET",
    pageW / 2 + 6,
    27.5,
    { align: "center" }
  );

  doc.setDrawColor(15, 41, 66);
  doc.setLineWidth(0.5);
  doc.line(14, 33, pageW - 14, 33);

  doc.setTextColor(25, 35, 45);
  doc.setFontSize(9.5);
  doc.setFont("helvetica", "bold");
  doc.text(`Course: ${opts.courseCode} — ${opts.courseTitle}`, 14, 39);
  doc.setFont("helvetica", "normal");
  doc.text(`Batch / Session: ${opts.batchName}`, 14, 44.5);
  doc.text(`Course Teacher: ${opts.teacherName}`, 14, 50);

  doc.text(`Total Classes Held: ${opts.totalClasses}`, pageW - 14, 39, {
    align: "right",
  });
  doc.text(
    `Collegiate (>=75%): ${opts.summary.collegiateCount} | Non-Coll: ${opts.summary.nonCollegiateCount} | Dis-Coll: ${opts.summary.disCollegiateCount}`,
    pageW - 14,
    44.5,
    { align: "right" }
  );
  doc.text(
    `Printed Date: ${new Date().toLocaleDateString("en-GB")}`,
    pageW - 14,
    50,
    { align: "right" }
  );

  autoTable(doc, {
    startY: 55,
    head: [
      [
        "SL",
        "Roll Number",
        "Student Name",
        `Attended (/${opts.totalClasses})`,
        "Attendance %",
        "RU Status",
        `Marks (/${opts.attendanceMaxMarks})`,
      ],
    ],
    body: opts.rows.map((r, idx) => [
      idx + 1,
      r.rollNumber,
      r.name,
      r.attended,
      `${r.percentage.toFixed(1)}%`,
      r.status === "COLLEGIATE"
        ? "Collegiate"
        : r.status === "NON_COLLEGIATE"
        ? "Non-Collegiate"
        : "Dis-Collegiate",
      r.marks,
    ]),
    styles: { fontSize: 8.8, cellPadding: 2.3 },
    headStyles: {
      fillColor: [15, 41, 66],
      textColor: [255, 255, 255],
      halign: "center",
    },
    columnStyles: {
      0: { halign: "center", cellWidth: 10 },
      1: { halign: "center", cellWidth: 28 },
      3: { halign: "center", cellWidth: 24 },
      4: { halign: "center", cellWidth: 24 },
      5: { halign: "center", cellWidth: 28 },
      6: { halign: "center", cellWidth: 20 },
    },
    didParseCell(data) {
      if (data.section === "body" && data.column.index === 5) {
        const val = String(data.cell.raw);
        if (val === "Collegiate") {
          data.cell.styles.textColor = [22, 101, 52];
          data.cell.styles.fontStyle = "bold";
        } else if (val === "Non-Collegiate") {
          data.cell.styles.textColor = [180, 83, 9];
          data.cell.styles.fontStyle = "bold";
        } else {
          data.cell.styles.textColor = [185, 28, 28];
          data.cell.styles.fontStyle = "bold";
        }
      }
    },
  });

  const finalY =
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable
      ?.finalY || 220;
  const sigY = Math.min(272, finalY + 26);

  doc.setDrawColor(100, 110, 120);
  doc.setLineWidth(0.3);
  doc.line(18, sigY, 78, sigY);
  doc.line(pageW - 78, sigY, pageW - 18, sigY);

  doc.setFontSize(9);
  doc.setTextColor(40, 50, 60);
  doc.text("Signature of Course Teacher", 48, sigY + 5, { align: "center" });
  doc.text("Chairman, Dept. of PESS, RU", pageW - 48, sigY + 5, {
    align: "center",
  });

  doc.save(`${opts.courseCode}_RU_Attendance_Sheet.pdf`);
}

export async function exportContinuousAssessmentPdf(opts: {
  courseCode: string;
  courseTitle: string;
  batchName: string;
  teacherName: string;
  attendanceMax: number;
  combinedMax: number;
  assessments: Array<{ id: string; title: string; maxMarks: number }>;
  rows: Array<{
    rollNumber: string;
    name: string;
    attendancePercentage: number;
    attendanceMarks: number;
    marksByAssessment: Record<string, number | null>;
    grandTotal: number;
  }>;
}) {
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();
  const logoData = await loadLogoDataUrl();

  if (logoData) {
    doc.addImage(logoData, "PNG", 14, 9, 18, 18);
  }

  doc.setTextColor(15, 41, 66);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.text("UNIVERSITY OF RAJSHAHI", pageW / 2, 15, { align: "center" });
  doc.setFontSize(11.5);
  doc.text(
    "Department of Physical Education and Sports Science — Continuous Assessment Sheet",
    pageW / 2,
    21,
    { align: "center" }
  );

  doc.setDrawColor(15, 41, 66);
  doc.line(14, 29, pageW - 14, 29);

  doc.setFontSize(9.5);
  doc.text(
    `Course: ${opts.courseCode} — ${opts.courseTitle}   |   Batch: ${opts.batchName}   |   Teacher: ${opts.teacherName}`,
    14,
    35
  );

  const headRow = [
    "SL",
    "Roll Number",
    "Student Name",
    "Att. %",
    `Att. (/${opts.attendanceMax})`,
    ...opts.assessments.map((a) => `${a.title} (/${a.maxMarks})`),
    `Total (/${opts.combinedMax})`,
  ];

  const bodyRows = opts.rows.map((r, i) => [
    i + 1,
    r.rollNumber,
    r.name,
    `${r.attendancePercentage.toFixed(0)}%`,
    r.attendanceMarks,
    ...opts.assessments.map((a) =>
      r.marksByAssessment[a.id] !== null && r.marksByAssessment[a.id] !== undefined
        ? r.marksByAssessment[a.id]
        : "-"
    ),
    r.grandTotal,
  ]);

  autoTable(doc, {
    startY: 40,
    head: [headRow],
    body: bodyRows,
    styles: { fontSize: 8.8, cellPadding: 2.2 },
    headStyles: {
      fillColor: [15, 41, 66],
      textColor: [255, 255, 255],
      halign: "center",
    },
    columnStyles: {
      0: { halign: "center", cellWidth: 10 },
      1: { halign: "center", cellWidth: 28 },
      3: { halign: "center" },
      4: { halign: "center" },
    },
  });

  const finalY =
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable
      ?.finalY || 165;
  const sigY = Math.min(192, finalY + 22);

  doc.setDrawColor(100, 110, 120);
  doc.line(20, sigY, 85, sigY);
  doc.line(pageW - 85, sigY, pageW - 20, sigY);
  doc.setFontSize(9);
  doc.text("Signature of Course Teacher", 52, sigY + 5, { align: "center" });
  doc.text("Chairman, Exam Committee / Dept. of PESS", pageW - 52, sigY + 5, {
    align: "center",
  });

  doc.save(`${opts.courseCode}_Continuous_Assessment_RU.pdf`);
}
