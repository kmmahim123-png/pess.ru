import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import {
  isSharedVenueRoom,
  isValidTimeStr,
  parseDhakaDateTime,
  timesOverlap,
} from "@/lib/utils";
import type { DayOfWeek, DutyCategory } from "@/generated/prisma/client";

const importSchema = z.object({
  replaceExistingRoutine: z.boolean().optional().default(false),
  classes: z
    .array(
      z.object({
        dayOfWeek: z.enum(["SUN", "MON", "TUE", "WED", "THU"]),
        startTime: z.string().trim().min(3),
        endTime: z.string().trim().min(3),
        courseCode: z.string().trim().min(1),
        courseTitle: z.string().trim().optional().default(""),
        roomNumber: z.string().trim().optional().default("Room 413"),
        batchName: z.string().trim().optional().default("1Y2S"),
        teacherId: z.string().optional(),
        teacherInitials: z.string().optional(),
      })
    )
    .optional()
    .default([]),
  duties: z
    .array(
      z.object({
        category: z.enum([
          "EXAM_COMMITTEE",
          "INVIGILATION",
          "SCRIPT_DEADLINE",
          "MEETING",
          "VIVA",
        ]),
        title: z.string().trim().min(2),
        dueDateTime: z.string().min(10),
        location: z.string().optional().nullable(),
        description: z.string().optional().nullable(),
      })
    )
    .optional()
    .default([]),
  syllabusCourseId: z.string().optional(),
  syllabusTopics: z.array(z.string().trim().min(2)).optional().default([]),
  bulkStudentsBatchId: z.string().optional(),
  bulkStudents: z
    .array(
      z.object({
        rollNumber: z.string().trim().min(2),
        name: z.string().trim().min(2),
      })
    )
    .optional()
    .default([]),
});

function normalizeTime24(raw: string, afterStart?: string): string {
  const cleaned = raw.trim().toUpperCase();
  const ampm = cleaned.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/);
  if (ampm) {
    let h = Number(ampm[1]);
    const m = ampm[2];
    if (ampm[3] === "PM" && h < 12) h += 12;
    if (ampm[3] === "AM" && h === 12) h = 0;
    return `${String(h).padStart(2, "0")}:${m}`;
  }
  const hm = cleaned.match(/^(\d{1,2}):(\d{2})$/);
  if (!hm) return raw.trim();
  let h = Number(hm[1]);
  const m = hm[2];
  // RU PESS classes run 07:00-18:00; convert ambiguous afternoon 01:00-06:59 to 13:00-18:59
  if (h >= 1 && h <= 6) {
    h += 12;
  } else if (afterStart) {
    const startH = Number(afterStart.split(":")[0]);
    if (h < startH && h + 12 <= 20) {
      h += 12;
    }
  }
  return `${String(h).padStart(2, "0")}:${m}`;
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

class ImportHttpError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user || (user.role !== "TEACHER" && user.role !== "ADMIN")) {
    return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = importSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error: parsed.error.issues[0]?.message || "Invalid import payload",
      },
      { status: 400 }
    );
  }

  const {
    replaceExistingRoutine,
    classes,
    duties,
    syllabusCourseId,
    syllabusTopics,
    bulkStudentsBatchId,
    bulkStudents,
  } = parsed.data;

  // Normalize & validate class times upfront
  const normalizedClasses = classes.map((cls) => {
    const startTime = normalizeTime24(cls.startTime);
    const endTime = normalizeTime24(cls.endTime, startTime);
    return {
      ...cls,
      startTime,
      endTime,
      courseTitle: cls.courseTitle?.trim() || cls.courseCode.trim(),
      roomNumber: cls.roomNumber?.trim() || "Room 413",
      batchName: cls.batchName?.trim() || "1Y2S",
    };
  });

  for (const cls of normalizedClasses) {
    if (!isValidTimeStr(cls.startTime) || !isValidTimeStr(cls.endTime)) {
      return NextResponse.json(
        {
          ok: false,
          error: `Invalid time format for ${cls.courseCode}: ${cls.startTime}–${cls.endTime} (use HH:MM)`,
        },
        { status: 400 }
      );
    }
    if (cls.startTime >= cls.endTime) {
      return NextResponse.json(
        {
          ok: false,
          error: `Invalid time range for ${cls.courseCode}: endTime (${cls.endTime}) must be after startTime (${cls.startTime})`,
        },
        { status: 400 }
      );
    }
  }

  if (syllabusCourseId && syllabusTopics.length > 0) {
    const targetCourse = await prisma.course.findUnique({
      where: { id: syllabusCourseId },
    });
    if (!targetCourse) {
      return NextResponse.json({ ok: false, error: "Syllabus course not found" }, { status: 404 });
    }
    if (user.role === "TEACHER" && targetCourse.teacherId !== user.id) {
      return NextResponse.json(
        { ok: false, error: "You can only import syllabus topics for your own assigned courses" },
        { status: 403 }
      );
    }
  }

  if (bulkStudentsBatchId && bulkStudents.length > 0) {
    const targetBatch = await prisma.batch.findUnique({
      where: { id: bulkStudentsBatchId },
      select: { id: true },
    });
    if (!targetBatch) {
      return NextResponse.json({ ok: false, error: "Selected student batch not found" }, { status: 404 });
    }
  }

  try {
    const tx = prisma;
    const result = await (async () => {
      let importedClasses = 0;
      let importedDuties = 0;
      let importedTopics = 0;
      let importedStudents = 0;
      let skippedOtherFaculty = 0;
      let skippedConflicts = 0;

      // 1. Atomic Routine Replacement & Class Import
      if (replaceExistingRoutine && normalizedClasses.length > 0) {
        if (user.role === "ADMIN") {
          await tx.routineSlot.deleteMany();
        } else {
          await tx.routineSlot.deleteMany({ where: { teacherId: user.id } });
        }
      }

      if (normalizedClasses.length > 0) {
        const [existingBatches, existingRooms, allFaculty, activeSlots] = await Promise.all([
          tx.batch.findMany(),
          tx.room.findMany(),
          tx.user.findMany({
            where: { role: { in: ["TEACHER", "ADMIN"] } },
            select: { id: true, name: true, designation: true },
          }),
          tx.routineSlot.findMany({
            include: { course: true, room: true, teacher: true, batch: true },
          }),
        ]);

        const trackedSlots = activeSlots.map((s) => ({
          dayOfWeek: s.dayOfWeek,
          startTime: s.startTime,
          endTime: s.endTime,
          roomId: s.roomId,
          roomNumber: s.room.roomNumber,
          roomCapacity: s.room.capacity,
          batchId: s.batchId,
          batchName: s.batch.name,
          teacherId: s.teacherId,
          teacherName: s.teacher.name,
          courseId: s.courseId,
          courseCode: s.course.code,
        }));

        for (const cls of normalizedClasses) {
          // 1a. Resolve Batch strictly (exact name/yearSemester or whole-word yearSemester match, NEVER 4-char prefix)
          const normBatch = cls.batchName.trim().toLowerCase();
          let batch = existingBatches.find((b) => {
            const bName = b.name.toLowerCase();
            const bYs = b.yearSemester.toLowerCase();
            if (bName === normBatch || bYs === normBatch) return true;
            if (bYs.length >= 3) {
              const tokenRe = new RegExp(`(^|[\\s(])${escapeRegExp(bYs)}($|[\\s)])`, "i");
              if (tokenRe.test(normBatch)) return true;
            }
            return false;
          });
          if (!batch) {
            batch = await tx.batch.create({
              data: {
                name: cls.batchName.trim(),
                session: "2025-26",
                yearSemester: cls.batchName.trim().split(" ")[0],
              },
            });
            existingBatches.push(batch);
          }

          // 1b. Resolve Room strictly (exact roomNumber or 3-digit "413" -> "Room 413", NEVER arbitrary substring)
          const rawRoom = cls.roomNumber.trim();
          const normRoom = /^\d{3}$/.test(rawRoom) ? `Room ${rawRoom}` : rawRoom;
          let room = existingRooms.find(
            (r) =>
              r.roomNumber.toLowerCase() === normRoom.toLowerCase() ||
              r.roomNumber.toLowerCase() === rawRoom.toLowerCase()
          );
          if (!room) {
            room = await tx.room.create({
              data: {
                roomNumber: normRoom,
                building: "Academic Building (PESS)",
                capacity: /ground|gym|stadium/i.test(normRoom) ? 120 : 60,
                hasProjector: !/ground|gym|stadium/i.test(normRoom),
                isLab: /lab|ground|gym/i.test(normRoom),
              },
            });
            existingRooms.push(room);
          }

          // 1c. Resolve Target Teacher
          let targetTeacherId = user.id;
          let targetTeacherName = user.name;
          if (cls.teacherId) {
            const found = allFaculty.find((f) => f.id === cls.teacherId);
            if (found) {
              targetTeacherId = found.id;
              targetTeacherName = found.name;
            }
          } else if (cls.teacherInitials?.trim()) {
            const code = cls.teacherInitials.trim().toUpperCase();
            const matchedFaculty = allFaculty.find(
              (f) =>
                f.name.toUpperCase().includes(`(${code})`) ||
                (f.designation || "").toUpperCase().includes(`(${code})`)
            );
            if (matchedFaculty) {
              targetTeacherId = matchedFaculty.id;
              targetTeacherName = matchedFaculty.name;
            }
          }

          if (user.role === "TEACHER" && targetTeacherId !== user.id) {
            skippedOtherFaculty++;
            continue;
          }

          // 1d. Match or Create Course (skip gracefully if course belongs to another teacher)
          const batchCourses = await tx.course.findMany({
            where: { batchId: batch.id },
          });
          let course =
            batchCourses.find(
              (c) => c.code.trim().toLowerCase() === cls.courseCode.trim().toLowerCase()
            ) ?? null;
          if (course && user.role === "TEACHER" && course.teacherId !== user.id) {
            skippedOtherFaculty++;
            continue;
          }
          if (!course) {
            course = await tx.course.create({
              data: {
                code: cls.courseCode.trim(),
                title: cls.courseTitle.trim(),
                credits: /prac|\(p\)/i.test(cls.courseCode) ? 2.0 : 4.0,
                batchId: batch.id,
                teacherId: targetTeacherId,
                syllabusTopics: [],
              },
            });
          }

          // 1e. Skip exact duplicate slot
          const dup = trackedSlots.find(
            (s) =>
              s.courseId === course!.id &&
              s.teacherId === targetTeacherId &&
              s.batchId === batch!.id &&
              s.dayOfWeek === cls.dayOfWeek &&
              s.startTime === cls.startTime
          );
          if (dup) continue;

          // 1f. Room, Batch, and Teacher conflict prevention (skip conflicting slots instead of aborting entire batch)
          const sharedVenue = isSharedVenueRoom(room);
          let hasConflict = false;
          for (const s of trackedSlots) {
            if (
              s.dayOfWeek === cls.dayOfWeek &&
              timesOverlap(cls.startTime, cls.endTime, s.startTime, s.endTime)
            ) {
              if ((!sharedVenue && s.roomId === room.id) || s.batchId === batch.id || s.teacherId === targetTeacherId) {
                hasConflict = true;
                break;
              }
            }
          }
          if (hasConflict) {
            skippedConflicts++;
            continue;
          }

          await tx.routineSlot.create({
            data: {
              courseId: course.id,
              teacherId: targetTeacherId,
              batchId: batch.id,
              roomId: room.id,
              dayOfWeek: cls.dayOfWeek as DayOfWeek,
              startTime: cls.startTime,
              endTime: cls.endTime,
            },
          });

          trackedSlots.push({
            dayOfWeek: cls.dayOfWeek as DayOfWeek,
            startTime: cls.startTime,
            endTime: cls.endTime,
            roomId: room.id,
            roomNumber: room.roomNumber,
            roomCapacity: room.capacity,
            batchId: batch.id,
            batchName: batch.name,
            teacherId: targetTeacherId,
            teacherName: targetTeacherName,
            courseId: course.id,
            courseCode: course.code,
          });
          importedClasses++;
        }
      }

      // 2. Import Duties (parsed in Asia/Dhaka UTC+6 when timezone-naive)
      for (const d of duties) {
        const dt = parseDhakaDateTime(d.dueDateTime);
        if (!dt) continue;
        await tx.facultyDuty.create({
          data: {
            teacherId: user.id,
            category: d.category as DutyCategory,
            title: d.title.trim(),
            description: d.description?.trim() || null,
            dueDateTime: dt,
            location: d.location?.trim() || null,
          },
        });
        importedDuties++;
      }

      // 3. Import Syllabus Chapters
      if (syllabusCourseId && syllabusTopics.length > 0) {
        const course = await tx.course.findUnique({
          where: { id: syllabusCourseId },
        });
        if (course) {
          const current = Array.isArray(course.syllabusTopics)
            ? (course.syllabusTopics as Array<{
                id: string;
                title: string;
                completed: boolean;
              }>)
            : [];
          const appended = [
            ...current,
            ...syllabusTopics.map((title, idx) => ({
              id: `ai-${Date.now()}-${idx}`,
              title: title.trim(),
              completed: false,
            })),
          ];
          await tx.course.update({
            where: { id: course.id },
            data: { syllabusTopics: appended },
          });
          importedTopics = syllabusTopics.length;
        }
      }

      // 4. Bulk Student Roster
      if (bulkStudentsBatchId && bulkStudents.length > 0) {
        for (const st of bulkStudents) {
          await tx.student.upsert({
            where: {
              batchId_rollNumber: {
                batchId: bulkStudentsBatchId,
                rollNumber: st.rollNumber.trim(),
              },
            },
            update: { name: st.name.trim() },
            create: {
              batchId: bulkStudentsBatchId,
              rollNumber: st.rollNumber.trim(),
              name: st.name.trim(),
            },
          });
          importedStudents++;
        }
      }

      if (
        importedClasses === 0 &&
        importedDuties === 0 &&
        importedTopics === 0 &&
        importedStudents === 0 &&
        (skippedOtherFaculty > 0 || skippedConflicts > 0)
      ) {
        throw new ImportHttpError(
          skippedOtherFaculty > 0 && skippedConflicts === 0
            ? "All extracted classes belong to other faculty members. Enter your initials in 'Filter for Specific Teacher' (or log in as Chairman/Admin) to import full departmental routines."
            : "All extracted class slots already exist or conflict with existing slots. Enable 'Replace existing routine' if you want to overwrite.",
          409
        );
      }

      return {
        importedClasses,
        importedDuties,
        importedTopics,
        importedStudents,
        skippedOtherFaculty,
        skippedConflicts,
      };
    })();

    return NextResponse.json({
      ok: true,
      ...result,
    });
  } catch (err) {
    if (err instanceof ImportHttpError) {
      return NextResponse.json({ ok: false, error: err.message }, { status: err.status });
    }
    console.error("[ai import-data error]:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to import academic data" },
      { status: 500 }
    );
  }
}
