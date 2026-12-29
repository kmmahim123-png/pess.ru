import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { isSharedVenueRoom, isValidTimeStr, timesOverlap } from "@/lib/utils";

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const teacherId = searchParams.get("teacherId");
  const batchId = searchParams.get("batchId");
  const roomId = searchParams.get("roomId");

  const where: Record<string, unknown> = {};
  if (teacherId) where.teacherId = teacherId;
  if (batchId) where.batchId = batchId;
  if (roomId) where.roomId = roomId;

  const isFacultyOrAdmin = user.role === "ADMIN" || user.role === "TEACHER";

  const [slots, teachers, rawBatches, rooms, recentChanges] = await Promise.all([
    prisma.routineSlot.findMany({
      where,
      orderBy: [{ startTime: "asc" }],
      include: {
        course: true,
        teacher: { select: { id: true, name: true, designation: true } },
        batch: true,
        room: true,
      },
    }),
    prisma.user.findMany({
      where: { role: { in: ["TEACHER", "ADMIN"] } },
      select: { id: true, name: true, designation: true, role: true },
      orderBy: { name: "asc" },
    }),
    prisma.batch.findMany({
      orderBy: { createdAt: "asc" },
      include: isFacultyOrAdmin
        ? {
            users: {
              where: { role: "CR", isVerified: true },
              orderBy: { name: "asc" },
              select: { id: true, name: true, phone: true },
            },
          }
        : undefined,
    }),
    prisma.room.findMany({ orderBy: { roomNumber: "asc" } }),
    prisma.scheduleChange.findMany({
      where: {
        targetDate: {
          gte: new Date(Date.now() - 2 * 86400000),
        },
        ...(batchId ? { batchId } : {}),
        ...(teacherId ? { teacherId } : {}),
      },
      orderBy: { targetDate: "asc" },
      include: {
        course: true,
        teacher: { select: { id: true, name: true } },
        batch: true,
        room: true,
      },
    }),
  ]);

  const batches = rawBatches.map((b) => {
    const withUsers = b as typeof b & {
      users?: Array<{ id: string; name: string; phone: string }>;
    };
    const { users: batchCrUsers, ...batchFields } = withUsers;
    return {
      ...batchFields,
      ...(isFacultyOrAdmin ? { crs: batchCrUsers || [] } : {}),
    };
  });

  return NextResponse.json({
    ok: true,
    slots,
    teachers,
    batches,
    rooms,
    recentChanges,
  });
}

const createSlotSchema = z.object({
  // Either pick an existing courseId OR provide manual courseCode + courseTitle + batchId/batchName
  courseId: z.string().optional(),
  courseCode: z.string().optional(),
  courseTitle: z.string().optional(),
  batchId: z.string().optional(),
  batchName: z.string().optional(),
  roomId: z.string().optional(),
  roomNumber: z.string().optional(),
  teacherId: z.string().optional(),
  dayOfWeek: z.enum(["SUN", "MON", "TUE", "WED", "THU"]),
  startTime: z.string().refine(isValidTimeStr, "Start time must be valid 24-hour HH:MM"),
  endTime: z.string().refine(isValidTimeStr, "End time must be valid 24-hour HH:MM"),
  skipConflictCheck: z.boolean().optional().default(false),
});

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user || (user.role !== "ADMIN" && user.role !== "TEACHER")) {
    return NextResponse.json(
      { ok: false, error: "Only Faculty Members or Admin can add routine slots" },
      { status: 403 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = createSlotSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: parsed.error.issues[0]?.message || "Invalid slot data" },
      { status: 400 }
    );
  }

  const data = parsed.data;
  if (data.startTime >= data.endTime) {
    return NextResponse.json(
      { ok: false, error: "End time must be after start time" },
      { status: 400 }
    );
  }

  // 1. Resolve Room (by roomId or roomNumber)
  let room = data.roomId
    ? await prisma.room.findUnique({ where: { id: data.roomId } })
    : null;
  if (!room && data.roomNumber?.trim()) {
    const cleanRoom = data.roomNumber.trim();
    const allRooms = await prisma.room.findMany();
    room =
      allRooms.find(
        (r) => r.roomNumber.trim().toLowerCase() === cleanRoom.toLowerCase()
      ) ?? null;
    if (!room) {
      room = await prisma.room.create({
        data: {
          roomNumber: cleanRoom,
          building: "Academic Building (PESS)",
          capacity: /ground|gym|stadium/i.test(cleanRoom) ? 120 : 60,
          hasProjector: !/ground|gym|stadium/i.test(cleanRoom),
          isLab: /lab|ground|gym/i.test(cleanRoom),
        },
      });
    }
  }
  if (!room) {
    return NextResponse.json({ ok: false, error: "Please select or enter a room" }, { status: 400 });
  }

  // 2. Resolve Course & Teacher
  let course = data.courseId
    ? await prisma.course.findUnique({ where: { id: data.courseId } })
    : null;

  if (data.courseId && !course) {
    return NextResponse.json({ ok: false, error: "Selected course not found" }, { status: 404 });
  }

  if (course && user.role === "TEACHER" && course.teacherId !== user.id) {
    return NextResponse.json(
      { ok: false, error: "You can only add routine slots for your own assigned courses" },
      { status: 403 }
    );
  }

  let assignedTeacherId =
    user.role === "ADMIN" && data.teacherId
      ? data.teacherId
      : course
      ? user.role === "ADMIN"
        ? course.teacherId
        : user.id
      : user.id;

  if (user.role === "ADMIN" && data.teacherId) {
    const teacherExists = await prisma.user.findFirst({
      where: { id: data.teacherId, role: { in: ["TEACHER", "ADMIN"] } },
      select: { id: true },
    });
    if (!teacherExists) {
      return NextResponse.json({ ok: false, error: "Selected teacher not found" }, { status: 404 });
    }
  }

  if (!course) {
    if (!data.courseCode?.trim()) {
      return NextResponse.json(
        { ok: false, error: "Select an existing course or provide a Course Code" },
        { status: 400 }
      );
    }

    // Resolve Batch
    let batch = data.batchId
      ? await prisma.batch.findUnique({ where: { id: data.batchId } })
      : null;
    if (!batch && data.batchName?.trim()) {
      const bn = data.batchName.trim();
      const bnLower = bn.toLowerCase();
      const allBatches = await prisma.batch.findMany();
      batch =
        allBatches.find(
          (b) =>
            b.name.trim().toLowerCase() === bnLower ||
            b.yearSemester.trim().toLowerCase() === bnLower
        ) ?? null;
      if (!batch) {
        batch = await prisma.batch.create({
          data: {
            name: bn,
            session: "2025-26",
            yearSemester: bn,
          },
        });
      }
    }
    if (!batch) {
      return NextResponse.json(
        { ok: false, error: "Please select a Batch / Year-Semester" },
        { status: 400 }
      );
    }

    const cleanCode = data.courseCode.trim();
    const cleanTitle = data.courseTitle?.trim() || cleanCode;

    const batchCourses = await prisma.course.findMany({
      where: { batchId: batch.id },
    });
    course =
      batchCourses.find(
        (c) => c.code.trim().toLowerCase() === cleanCode.toLowerCase()
      ) ?? null;
    if (course && user.role === "TEACHER" && course.teacherId !== user.id) {
      return NextResponse.json(
        {
          ok: false,
          error: `Course ${course.code} for ${batch.name} is assigned to another faculty member`,
        },
        { status: 403 }
      );
    }
    if (!course) {
      course = await prisma.course.create({
        data: {
          code: cleanCode,
          title: cleanTitle,
          credits: /prac|\(p\)/i.test(cleanCode) ? 2.0 : 4.0,
          batchId: batch.id,
          teacherId: assignedTeacherId,
          syllabusTopics: [],
        },
      });
    }
  } else if (user.role === "ADMIN" && data.teacherId) {
    assignedTeacherId = data.teacherId;
  }

  // 3. Conflict Check (skipConflictCheck strictly restricted to ADMIN; open outdoor venues allow shared sessions)
  const allowSkipConflicts = user.role === "ADMIN" && Boolean(data.skipConflictCheck);
  if (!allowSkipConflicts) {
    const isSharedVenue = isSharedVenueRoom(room);
    const sameDaySlots = await prisma.routineSlot.findMany({
      where: { dayOfWeek: data.dayOfWeek },
      include: { course: true, room: true, teacher: true, batch: true },
    });

    for (const s of sameDaySlots) {
      if (timesOverlap(data.startTime, data.endTime, s.startTime, s.endTime)) {
        if (!isSharedVenue && s.roomId === room.id) {
          return NextResponse.json(
            {
              ok: false,
              error: `Room conflict: ${s.room.roomNumber} is already booked for ${s.course.code} (${s.batch.yearSemester}, ${s.startTime}–${s.endTime})`,
            },
            { status: 409 }
          );
        }
        if (s.batchId === course.batchId) {
          return NextResponse.json(
            {
              ok: false,
              error: `Batch conflict: ${s.batch.name} already has ${s.course.code} (${s.startTime}–${s.endTime})`,
            },
            { status: 409 }
          );
        }
        if (s.teacherId === assignedTeacherId) {
          return NextResponse.json(
            {
              ok: false,
              error: `Teacher conflict: ${s.teacher.name} is already teaching ${s.course.code} in ${s.room.roomNumber} (${s.startTime}–${s.endTime})`,
            },
            { status: 409 }
          );
        }
      }
    }
  }

  const slot = await prisma.routineSlot.create({
    data: {
      courseId: course.id,
      teacherId: assignedTeacherId,
      batchId: course.batchId,
      roomId: room.id,
      dayOfWeek: data.dayOfWeek,
      startTime: data.startTime,
      endTime: data.endTime,
    },
    include: {
      course: true,
      teacher: { select: { id: true, name: true, designation: true } },
      batch: true,
      room: true,
    },
  });

  return NextResponse.json({ ok: true, slot });
}

export async function DELETE(req: Request) {
  const user = await getCurrentUser();
  if (!user || (user.role !== "ADMIN" && user.role !== "TEACHER")) {
    return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ ok: false, error: "Slot id required" }, { status: 400 });
  }

  const existing = await prisma.routineSlot.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ ok: false, error: "Slot not found" }, { status: 404 });
  }
  if (user.role === "TEACHER" && existing.teacherId !== user.id) {
    return NextResponse.json(
      { ok: false, error: "You can only delete your own routine slots" },
      { status: 403 }
    );
  }

  await prisma.routineSlot.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
