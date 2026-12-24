import { NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { calculateRuAttendanceStats } from "@/lib/utils";

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user || (user.role !== "TEACHER" && user.role !== "ADMIN")) {
    return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const courseId = searchParams.get("courseId");
  const exportType = searchParams.get("type") || "attendance"; // "attendance" | "continuous"

  if (!courseId) {
    return NextResponse.json({ ok: false, error: "courseId required" }, { status: 400 });
  }

  const course = await prisma.course.findUnique({
    where: { id: courseId },
    include: {
      batch: true,
      teacher: { select: { name: true, designation: true } },
    },
  });

  if (!course) {
    return NextResponse.json({ ok: false, error: "Course not found" }, { status: 404 });
  }
  if (user.role === "TEACHER" && course.teacherId !== user.id) {
    return NextResponse.json(
      { ok: false, error: "You can only export sheets for your own assigned courses" },
      { status: 403 }
    );
  }

  const [students, sessions, assessments] = await Promise.all([
    prisma.student.findMany({
      where: { batchId: course.batchId },
      orderBy: { rollNumber: "asc" },
    }),
    prisma.attendanceSession.findMany({
      where: { courseId: course.id },
      orderBy: { date: "asc" },
      include: { records: true },
    }),
    prisma.assessment.findMany({
      where: { courseId: course.id },
      orderBy: { createdAt: "asc" },
      include: { marks: true },
    }),
  ]);

  const totalClasses = sessions.length;
  const attendedByStudent = new Map<string, number>();
  for (const s of sessions) {
    for (const r of s.records) {
      if (r.isPresent) {
        attendedByStudent.set(r.studentId, (attendedByStudent.get(r.studentId) || 0) + 1);
      }
    }
  }

  const workbook = new ExcelJS.Workbook();
  workbook.creator = "DeptSync RU — University of Rajshahi";
  workbook.created = new Date();

  const sheetTitle =
    exportType === "continuous" ? "Continuous Assessment" : "RU Attendance Sheet";
  const ws = workbook.addWorksheet(sheetTitle);

  // Header Banner
  const totalCols =
    exportType === "continuous" ? 6 + assessments.length : 7;

  ws.mergeCells(1, 1, 1, totalCols);
  ws.getCell(1, 1).value = "UNIVERSITY OF RAJSHAHI";
  ws.getCell(1, 1).font = { bold: true, size: 15, color: { argb: "FFFFFFFF" } };
  ws.getCell(1, 1).alignment = { horizontal: "center", vertical: "middle" };
  ws.getCell(1, 1).fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF0F2942" },
  };
  ws.getRow(1).height = 26;

  ws.mergeCells(2, 1, 2, totalCols);
  ws.getCell(2, 1).value =
    "Department of Physical Education and Sports Science";
  ws.getCell(2, 1).font = { bold: true, size: 12, color: { argb: "FF0F2942" } };
  ws.getCell(2, 1).alignment = { horizontal: "center", vertical: "middle" };
  ws.getRow(2).height = 20;

  ws.mergeCells(3, 1, 3, totalCols);
  ws.getCell(3, 1).value = `${course.code}: ${course.title}  |  Batch: ${course.batch.name}  |  Teacher: ${course.teacher.name}`;
  ws.getCell(3, 1).font = { size: 10, italic: true };
  ws.getCell(3, 1).alignment = { horizontal: "center" };

  ws.addRow([]);

  if (exportType === "attendance") {
    const headerRow = ws.addRow([
      "SL",
      "Roll Number",
      "Student Name",
      `Attended (/${totalClasses})`,
      "Percentage (%)",
      "RU Compliance Status",
      `Attendance Marks (/${course.attendanceMaxMarks})`,
    ]);
    headerRow.font = { bold: true, color: { argb: "FFFFFFFF" } };
    headerRow.eachCell((cell) => {
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF155E75" },
      };
      cell.alignment = { horizontal: "center", vertical: "middle" };
    });
    headerRow.height = 22;

    students.forEach((st, idx) => {
      const attended = attendedByStudent.get(st.id) || 0;
      const stats = calculateRuAttendanceStats(
        attended,
        totalClasses,
        course.attendanceMaxMarks,
        course.collegiateThreshold,
        course.nonCollegiateThreshold
      );
      const statusLabel =
        stats.status === "COLLEGIATE"
          ? "Collegiate"
          : stats.status === "NON_COLLEGIATE"
          ? "Non-Collegiate"
          : "Dis-Collegiate";

      const row = ws.addRow([
        idx + 1,
        st.rollNumber,
        st.name,
        attended,
        stats.percentage,
        statusLabel,
        stats.marks,
      ]);

      const statusCell = row.getCell(6);
      statusCell.font = {
        bold: true,
        color: {
          argb:
            stats.status === "COLLEGIATE"
              ? "FF166534"
              : stats.status === "NON_COLLEGIATE"
              ? "FF92400E"
              : "FF991B1B",
        },
      };
      row.getCell(1).alignment = { horizontal: "center" };
      row.getCell(2).alignment = { horizontal: "center" };
      row.getCell(4).alignment = { horizontal: "center" };
      row.getCell(5).alignment = { horizontal: "center" };
      row.getCell(6).alignment = { horizontal: "center" };
      row.getCell(7).alignment = { horizontal: "center" };
    });
  } else {
    // Combined Continuous Assessment Export
    const maxAssessments = assessments.reduce((acc, a) => acc + a.maxMarks, 0);
    const combinedMax = course.attendanceMaxMarks + maxAssessments;

    const headers = [
      "SL",
      "Roll Number",
      "Student Name",
      "Attendance %",
      `Att. Marks (/${course.attendanceMaxMarks})`,
      ...assessments.map((a) => `${a.title} (/${a.maxMarks})`),
      `Total Continuous (/${combinedMax})`,
    ];

    const headerRow = ws.addRow(headers);
    headerRow.font = { bold: true, color: { argb: "FFFFFFFF" } };
    headerRow.eachCell((cell) => {
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF155E75" },
      };
      cell.alignment = { horizontal: "center", vertical: "middle" };
    });
    headerRow.height = 22;

    students.forEach((st, idx) => {
      const attended = attendedByStudent.get(st.id) || 0;
      const stats = calculateRuAttendanceStats(
        attended,
        totalClasses,
        course.attendanceMaxMarks,
        course.collegiateThreshold,
        course.nonCollegiateThreshold
      );

      let assessSum = 0;
      const markCells = assessments.map((a) => {
        const m = a.marks.find((x) => x.studentId === st.id);
        if (m) {
          assessSum += m.marksObtained;
          return m.marksObtained;
        }
        return "-";
      });

      const total =
        Math.round((stats.marks + assessSum + Number.EPSILON) * 100) / 100;

      const row = ws.addRow([
        idx + 1,
        st.rollNumber,
        st.name,
        `${stats.percentage}%`,
        stats.marks,
        ...markCells,
        total,
      ]);
      row.getCell(1).alignment = { horizontal: "center" };
      row.getCell(2).alignment = { horizontal: "center" };
      row.getCell(4).alignment = { horizontal: "center" };
      row.getCell(5).alignment = { horizontal: "center" };
      row.getCell(headers.length).font = { bold: true };
      row.getCell(headers.length).alignment = { horizontal: "center" };
    });
  }

  ws.columns.forEach((col, i) => {
    col.width = i === 0 ? 6 : i === 1 ? 15 : i === 2 ? 28 : 20;
  });

  const buffer = await workbook.xlsx.writeBuffer();
  const safeCode = course.code.replace(/[^a-zA-Z0-9_-]/g, "_");
  const fileName = `${safeCode}_${exportType}_RU_PESS.xlsx`;

  return new NextResponse(buffer as ArrayBuffer, {
    status: 200,
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${fileName}"`,
    },
  });
}
