import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { getDhakaNow, RU_DAYS, timeToMinutes } from "@/lib/utils";

const DEPARTMENTAL_CODES = ["MR", "RI", "RKR", "HBH", "FRO", "MAR", "JH", "MAA"];

function extractTeacherCode(name: string, designation?: string | null): string {
  const m =
    name.match(/\(([A-Z0-9]{2,4})\)/) ||
    (designation || "").match(/\(([A-Z0-9]{2,4})\)/);
  if (m) return m[1];
  return name
    .split(" ")
    .filter((w) => !["Prof.", "Dr.", "Mr.", "Mrs.", "Ms.", "Md."].includes(w))
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
}

function getTeacherGroup(
  code: string,
  designation?: string | null
): "DEPARTMENTAL" | "PART_TIME" | "INSTRUCTOR" {
  if (DEPARTMENTAL_CODES.includes(code)) return "DEPARTMENTAL";
  if (/instructor|pool|tba/i.test(designation || "") || code === "RL" || code === "TBA") {
    return "INSTRUCTOR";
  }
  return "PART_TIME";
}

function extractCoTeacherCodes(courseTitle: string): string[] {
  // Matches patterns like "(MAR/RKR/HBH)" or "(HBH/JH)"
  const matches = courseTitle.match(/\(([A-Z0-9]+(?:\/[A-Z0-9]+)+)\)/);
  if (!matches) return [];
  return matches[1].split("/").map((c) => c.trim().toUpperCase());
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }
  if (user.role === "CR") {
    return NextResponse.json(
      { ok: false, error: "Faculty directory is restricted to faculty and admin" },
      { status: 403 }
    );
  }

  const dhaka = getDhakaNow();
  const todayDayOfWeek = dhaka.dayOfWeek;

  const [facultyUsers, allSlots, allCrs, allMaterials, allDuties] =
    await Promise.all([
      prisma.user.findMany({
        where: { role: { in: ["TEACHER", "ADMIN"] }, isVerified: true },
        select: {
          id: true,
          name: true,
          phone: true,
          role: true,
          designation: true,
          department: true,
        },
        orderBy: { name: "asc" },
      }),
      prisma.routineSlot.findMany({
        include: {
          course: true,
          batch: true,
          room: true,
          teacher: { select: { id: true, name: true, designation: true } },
        },
      }),
      prisma.user.findMany({
        where: { role: "CR", isVerified: true, batchId: { not: null } },
        select: { id: true, name: true, phone: true, batchId: true },
        orderBy: { name: "asc" },
      }),
      prisma.studyMaterial.findMany({
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          courseId: true,
          title: true,
          originalFileName: true,
          pdfFileUrl: true,
          originalFileUrl: true,
        },
      }),
      prisma.facultyDuty.findMany({
        where: { isCompleted: false },
        orderBy: { dueDateTime: "asc" },
      }),
    ]);

  // Index CRs by batchId
  const crsByBatch = new Map<
    string,
    Array<{ id: string; name: string; phone: string }>
  >();
  for (const cr of allCrs) {
    if (!cr.batchId) continue;
    const list = crsByBatch.get(cr.batchId) || [];
    list.push({ id: cr.id, name: cr.name, phone: cr.phone });
    crsByBatch.set(cr.batchId, list);
  }

  // Index latest slide by courseId
  const latestMaterialByCourse = new Map<
    string,
    {
      id: string;
      title: string;
      originalFileName: string;
      pdfFileUrl: string | null;
      originalFileUrl: string;
    }
  >();
  for (const m of allMaterials) {
    if (!latestMaterialByCourse.has(m.courseId)) {
      latestMaterialByCourse.set(m.courseId, {
        id: m.id,
        title: m.title,
        originalFileName: m.originalFileName,
        pdfFileUrl: m.pdfFileUrl,
        originalFileUrl: m.originalFileUrl,
      });
    }
  }

  // Index duties by teacherId
  const dutiesByTeacher = new Map<string, typeof allDuties>();
  for (const d of allDuties) {
    const list = dutiesByTeacher.get(d.teacherId) || [];
    list.push(d);
    dutiesByTeacher.set(d.teacherId, list);
  }

  const dayOrder = (day: string) => {
    const idx = (RU_DAYS as readonly string[]).indexOf(day);
    return idx === -1 ? 99 : idx;
  };

  const teachers = facultyUsers.map((f) => {
    const shortCode = extractTeacherCode(f.name, f.designation);
    const group = getTeacherGroup(shortCode, f.designation);

    // Include both directly assigned slots AND co-taught practicals mentioning this teacher's code (e.g. MAR/RKR/HBH, HBH/JH)
    const matchedSlots = allSlots
      .filter((s) => {
        if (s.teacherId === f.id) return true;
        const coCodes = extractCoTeacherCodes(s.course.title);
        return coCodes.includes(shortCode);
      })
      .sort((a, b) => {
        const dDiff = dayOrder(a.dayOfWeek) - dayOrder(b.dayOfWeek);
        if (dDiff !== 0) return dDiff;
        return timeToMinutes(a.startTime) - timeToMinutes(b.startTime);
      });

    // Build unique batches taught by this teacher (with CR contacts)
    const batchMap = new Map<
      string,
      {
        id: string;
        name: string;
        yearSemester: string;
        crs: Array<{ id: string; name: string; phone: string }>;
      }
    >();
    const courseMap = new Map<
      string,
      {
        id: string;
        code: string;
        title: string;
        batchName: string;
        yearSemester: string;
        completedTopics: number;
        totalTopics: number;
        percentage: number;
      }
    >();

    const formattedSlots = matchedSlots.map((s) => {
      const batchCrs = crsByBatch.get(s.batchId) || [];
      if (!batchMap.has(s.batchId)) {
        batchMap.set(s.batchId, {
          id: s.batch.id,
          name: s.batch.name,
          yearSemester: s.batch.yearSemester,
          crs: batchCrs,
        });
      }
      if (!courseMap.has(s.courseId)) {
        const topics = Array.isArray(s.course.syllabusTopics)
          ? (s.course.syllabusTopics as Array<{ completed?: boolean }>)
          : [];
        const done = topics.filter((t) => Boolean(t.completed)).length;
        courseMap.set(s.courseId, {
          id: s.course.id,
          code: s.course.code,
          title: s.course.title,
          batchName: s.batch.name,
          yearSemester: s.batch.yearSemester,
          completedTopics: done,
          totalTopics: topics.length,
          percentage:
            topics.length > 0 ? Math.round((done / topics.length) * 100) : 0,
        });
      }

      return {
        id: s.id,
        dayOfWeek: s.dayOfWeek,
        startTime: s.startTime,
        endTime: s.endTime,
        courseId: s.courseId,
        courseCode: s.course.code,
        courseTitle: s.course.title,
        batchId: s.batchId,
        batchName: s.batch.name,
        yearSemester: s.batch.yearSemester,
        roomId: s.roomId,
        roomNumber: s.room.roomNumber,
        isCoTaught: s.teacherId !== f.id,
        batchCrs,
        latestMaterial: latestMaterialByCourse.get(s.courseId) || null,
      };
    });

    const todayCount = formattedSlots.filter(
      (s) => s.dayOfWeek === todayDayOfWeek
    ).length;

    return {
      id: f.id,
      shortCode,
      name: f.name,
      phone: f.phone,
      role: f.role,
      designation: f.designation,
      group,
      weeklyCount: formattedSlots.length,
      todayCount,
      batches: Array.from(batchMap.values()),
      courses: Array.from(courseMap.values()),
      slots: formattedSlots,
      duties: (dutiesByTeacher.get(f.id) || []).slice(0, 5),
    };
  });

  // Sort: Departmental teachers in official RU PESS routine order first, then Part-time, then Instructors
  teachers.sort((a, b) => {
    const groupRank = { DEPARTMENTAL: 0, PART_TIME: 1, INSTRUCTOR: 2 };
    if (groupRank[a.group] !== groupRank[b.group]) {
      return groupRank[a.group] - groupRank[b.group];
    }
    if (a.group === "DEPARTMENTAL" && b.group === "DEPARTMENTAL") {
      return (
        DEPARTMENTAL_CODES.indexOf(a.shortCode) -
        DEPARTMENTAL_CODES.indexOf(b.shortCode)
      );
    }
    return b.weeklyCount - a.weeklyCount;
  });

  return NextResponse.json({
    ok: true,
    todayDateStr: dhaka.dateStr,
    todayDayOfWeek,
    currentUserId: user.id,
    currentUserRole: user.role,
    teachers,
  });
}
