import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const RU_DAYS = ["SUN", "MON", "TUE", "WED", "THU"] as const;
export type RuDay = (typeof RU_DAYS)[number];

export const DAY_LABELS: Record<string, { en: string; bn: string; short: string }> = {
  SUN: { en: "Sunday", bn: "রবিবার", short: "Sun" },
  MON: { en: "Monday", bn: "সোমবার", short: "Mon" },
  TUE: { en: "Tuesday", bn: "মঙ্গলবার", short: "Tue" },
  WED: { en: "Wednesday", bn: "বুধবার", short: "Wed" },
  THU: { en: "Thursday", bn: "বৃহস্পতিবার", short: "Thu" },
  FRI: { en: "Friday (Weekend)", bn: "শুক্রবার (ছুটি)", short: "Fri" },
  SAT: { en: "Saturday (Weekend)", bn: "শনিবার (ছুটি)", short: "Sat" },
};

/**
 * Returns current date & time components in Bangladesh Standard Time (Asia/Dhaka, UTC+6)
 */
export function getDhakaNow() {
  const now = new Date();
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
    weekday: "short",
  });

  const parts = formatter.formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value || "";

  const year = get("year");
  const month = get("month");
  const day = get("day");
  let hour = get("hour");
  if (hour === "24") hour = "00";
  const minute = get("minute");
  const weekdayShort = get("weekday").toUpperCase().slice(0, 3); // SUN, MON, TUE, WED, THU, FRI, SAT

  return {
    dateStr: `${year}-${month}-${day}`,
    timeStr: `${hour}:${minute}`,
    dayOfWeek: weekdayShort,
    minutesSinceMidnight: parseInt(hour, 10) * 60 + parseInt(minute, 10),
  };
}

/**
 * Validates strict YYYY-MM-DD calendar date string (rejects invalid dates like 2026-02-31)
 */
export function isValidDateStr(dateStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const d = new Date(`${dateStr}T00:00:00.000Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === dateStr;
}

/**
 * Validates strict 24-hour HH:MM clock time (00:00 through 23:59)
 */
export function isValidTimeStr(hhmm: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(hhmm);
}

/**
 * Parses a datetime string (including HTML <input type="datetime-local"> without TZ offset)
 * treating timezone-naive strings as Asia/Dhaka (UTC+6). Returns null if invalid.
 */
export function parseDhakaDateTime(input: string): Date | null {
  const raw = String(input || "").trim();
  if (!raw) return null;
  let normalized = raw;
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    if (!isValidDateStr(raw)) return null;
    normalized = `${raw}T00:00:00+06:00`;
  } else if (
    /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/.test(raw)
  ) {
    const datePart = raw.slice(0, 10);
    if (!isValidDateStr(datePart)) return null;
    normalized = `${raw.replace(" ", "T")}+06:00`;
  }
  const d = new Date(normalized);
  return Number.isNaN(d.getTime()) ? null : d;
}

/**
 * Shifts a YYYY-MM-DD date string by deltaDays without local-timezone drift
 */
export function shiftDateStr(dateStr: string, deltaDays: number): string {
  const d = parseDateOnly(dateStr);
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return d.toISOString().slice(0, 10);
}

/**
 * Computes the nearest upcoming YYYY-MM-DD (including fromDateStr if matching)
 * for a given weekday code (SUN..SAT) in Dhaka time.
 */
export function getNextDateForDayOfWeek(
  dayOfWeek: string,
  fromDateStr?: string
): string {
  const names = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
  const targetIdx = names.indexOf(dayOfWeek.toUpperCase());
  const baseStr = fromDateStr && isValidDateStr(fromDateStr) ? fromDateStr : getDhakaNow().dateStr;
  if (targetIdx === -1) return baseStr;
  const baseDate = parseDateOnly(baseStr);
  const currentIdx = baseDate.getUTCDay();
  const diff = (targetIdx - currentIdx + 7) % 7;
  return shiftDateStr(baseStr, diff);
}

/**
 * Shared outdoor/large-capacity venues (e.g. RU Sports Ground / Gym / Stadium)
 * can host multiple simultaneous practical/field batches without hard room conflicts.
 */
export function isSharedVenueRoom(room: {
  roomNumber: string;
  capacity?: number | null;
}): boolean {
  return (
    (room.capacity ?? 0) >= 100 ||
    /ground|stadium|gym|field|court/i.test(room.roomNumber)
  );
}

/**
 * Formats course code + title cleanly without duplicate colons
 * (e.g. "3101: SN — Sports Nutrition" instead of "3101: SN: Sports Nutrition")
 */
export function formatCourseLabel(code: string, title: string): string {
  const c = (code || "").trim();
  const t = (title || "").trim();
  if (!c) return t;
  if (!t) return c;
  return c.includes(":") ? `${c} — ${t}` : `${c}: ${t}`;
}

/**
 * Converts a "YYYY-MM-DD" string to a normalized UTC midnight Date object for Prisma DateTime queries
 */
export function parseDateOnly(dateStr: string): Date {
  const clean = dateStr.slice(0, 10);
  return new Date(`${clean}T00:00:00.000Z`);
}

export function formatDateOnly(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toISOString().slice(0, 10);
}

export function getDayOfWeekFromDateStr(dateStr: string): string {
  const d = parseDateOnly(dateStr);
  const names = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
  return names[d.getUTCDay()];
}

export function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map((n) => parseInt(n, 10) || 0);
  return h * 60 + m;
}

export function formatTime12h(hhmm?: string | null): string {
  if (!hhmm) return "";
  const [hStr, mStr] = hhmm.split(":");
  const h = parseInt(hStr, 10);
  const m = mStr || "00";
  if (isNaN(h)) return hhmm;
  const period = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${m} ${period}`;
}

export function timesOverlap(
  startA: string,
  endA: string,
  startB: string,
  endB: string
): boolean {
  return timeToMinutes(startA) < timeToMinutes(endB) && timeToMinutes(endA) > timeToMinutes(startB);
}

/**
 * Rajshahi University Attendance Compliance & Auto-Marks Calculator
 * - Collegiate: >= 75% (Green)
 * - Non-Collegiate: 60% – 74.99% (Amber)
 * - Dis-Collegiate: < 60% (Red)
 */
export type RuAttendanceStatus = "COLLEGIATE" | "NON_COLLEGIATE" | "DIS_COLLEGIATE";

export function calculateRuAttendanceStats(
  attended: number,
  totalClasses: number,
  maxMarks: number = 10,
  collegiateThreshold: number = 75,
  nonCollegiateThreshold: number = 60
) {
  const percentage =
    totalClasses > 0
      ? Math.round(((attended / totalClasses) * 100 + Number.EPSILON) * 100) / 100
      : 100;

  let status: RuAttendanceStatus = "COLLEGIATE";
  if (totalClasses > 0) {
    if (percentage >= collegiateThreshold) {
      status = "COLLEGIATE";
    } else if (percentage >= nonCollegiateThreshold) {
      status = "NON_COLLEGIATE";
    } else {
      status = "DIS_COLLEGIATE";
    }
  }

  // Standard RU Attendance Slab Formula (out of 10, scaled proportionally if out of 5 or custom maxMarks)
  let baseOut10 = 0;
  if (totalClasses === 0) {
    baseOut10 = 0;
  } else if (percentage >= 90) {
    baseOut10 = 10;
  } else if (percentage >= 85) {
    baseOut10 = 9;
  } else if (percentage >= 80) {
    baseOut10 = 8;
  } else if (percentage >= 75) {
    baseOut10 = 7;
  } else if (percentage >= 70) {
    baseOut10 = 6;
  } else if (percentage >= 65) {
    baseOut10 = 5;
  } else if (percentage >= 60) {
    baseOut10 = 4;
  } else {
    baseOut10 = 0;
  }

  const scale = maxMarks / 10;
  const marks = Math.round((baseOut10 * scale + Number.EPSILON) * 100) / 100;

  return {
    attended,
    totalClasses,
    percentage,
    status,
    marks,
  };
}
