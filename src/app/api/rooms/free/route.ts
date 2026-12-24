import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { computeRoomAvailability } from "@/lib/room-availability";
import { isValidDateStr, isValidTimeStr } from "@/lib/utils";

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const dateStr = searchParams.get("date");
  const startTime = searchParams.get("startTime") || "09:00";
  const endTime = searchParams.get("endTime") || "09:50";
  const excludeRoutineSlotId = searchParams.get("excludeRoutineSlotId") || undefined;
  const hasProjector = searchParams.get("hasProjector") === "true";
  const isLab = searchParams.get("isLab") === "true";
  const minCapacity = Number(searchParams.get("minCapacity") || "0");

  if (!dateStr || !isValidDateStr(dateStr)) {
    return NextResponse.json(
      { ok: false, error: "Valid date query parameter (YYYY-MM-DD) is required" },
      { status: 400 }
    );
  }

  if (!isValidTimeStr(startTime) || !isValidTimeStr(endTime)) {
    return NextResponse.json(
      { ok: false, error: "Valid 24-hour startTime and endTime (HH:MM) are required" },
      { status: 400 }
    );
  }

  if (startTime >= endTime) {
    return NextResponse.json(
      { ok: false, error: "endTime must be after startTime" },
      { status: 400 }
    );
  }

  const { dayOfWeek, freeRooms, occupiedRooms } = await computeRoomAvailability({
    dateStr,
    startTime,
    endTime,
    excludeRoutineSlotId,
  });

  const filteredFree = freeRooms.filter((r) => {
    if (hasProjector && !r.hasProjector) return false;
    if (isLab && !r.isLab) return false;
    if (minCapacity > 0 && r.capacity < minCapacity) return false;
    return true;
  });

  return NextResponse.json({
    ok: true,
    date: dateStr,
    dayOfWeek,
    startTime,
    endTime,
    freeRooms: filteredFree,
    occupiedRooms,
  });
}
