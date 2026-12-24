"use client";

import React, { useEffect, useState } from "react";
import { AlertCircle, BellRing, Loader2, MessageSquareText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/providers/app-providers";
import { formatCourseLabel } from "@/lib/utils";

export interface ScheduleModalSeed {
  mode: "CANCEL" | "RESCHEDULE" | "EXTRA";
  routineSlotId?: string | null;
  courseId?: string;
  courseCode?: string;
  originalDate?: string;
  targetDate: string;
  startTime?: string;
  endTime?: string;
  roomId?: string | null;
}

interface FreeRoomOption {
  id: string;
  roomNumber: string;
  building: string;
  capacity: number;
  hasProjector: boolean;
  isLab: boolean;
}

interface CourseOption {
  id: string;
  code: string;
  title: string;
  batch: { name: string };
}

export function ScheduleChangeModal({
  open,
  onOpenChange,
  seed,
  courses,
  onSuccess,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  seed: ScheduleModalSeed | null;
  courses: CourseOption[];
  onSuccess: () => void;
}) {
  const { toast } = useToast();

  const [type, setType] = useState<"CANCEL" | "RESCHEDULE" | "EXTRA">("CANCEL");
  const [courseId, setCourseId] = useState("");
  const [targetDate, setTargetDate] = useState("");
  const [newStartTime, setNewStartTime] = useState("10:00");
  const [newEndTime, setNewEndTime] = useState("10:50");
  const [roomId, setRoomId] = useState("");
  const [reason, setReason] = useState("");
  const [sendSms, setSendSms] = useState(false);

  const [freeRooms, setFreeRooms] = useState<FreeRoomOption[]>([]);
  const [loadingRooms, setLoadingRooms] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!seed) return;
    setType(seed.mode);
    setCourseId(seed.courseId || courses[0]?.id || "");
    setTargetDate(seed.targetDate);
    setNewStartTime(seed.startTime || "10:00");
    setNewEndTime(seed.endTime || "10:50");
    setRoomId(seed.roomId || "");
    setReason("");
    setSendSms(false);
  }, [seed, courses]);

  // Dynamically load genuinely free rooms whenever Date / Time changes for RESCHEDULE or EXTRA
  useEffect(() => {
    if (!open || type === "CANCEL" || !targetDate || !newStartTime || !newEndTime) {
      return;
    }
    if (newStartTime >= newEndTime) {
      setFreeRooms([]);
      return;
    }
    let active = true;
    setLoadingRooms(true);
    const excludeSlotParam =
      type === "RESCHEDULE" &&
      seed?.routineSlotId &&
      (seed?.originalDate || seed?.targetDate) === targetDate
        ? `&excludeRoutineSlotId=${encodeURIComponent(seed.routineSlotId)}`
        : "";
    fetch(
      `/api/rooms/free?date=${encodeURIComponent(
        targetDate
      )}&startTime=${encodeURIComponent(newStartTime)}&endTime=${encodeURIComponent(
        newEndTime
      )}${excludeSlotParam}`
    )
      .then((r) => r.json())
      .then((d) => {
        if (!active) return;
        if (d.ok && Array.isArray(d.freeRooms)) {
          setFreeRooms(d.freeRooms);
          setRoomId((prev) => {
            if (prev && d.freeRooms.some((x: FreeRoomOption) => x.id === prev)) {
              return prev;
            }
            return d.freeRooms[0]?.id || "";
          });
        } else {
          setFreeRooms([]);
        }
      })
      .catch(() => {
        if (active) setFreeRooms([]);
      })
      .finally(() => {
        if (active) setLoadingRooms(false);
      });

    return () => {
      active = false;
    };
  }, [open, type, targetDate, newStartTime, newEndTime, seed?.routineSlotId, seed?.originalDate, seed?.targetDate]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!courseId) return;

    setSubmitting(true);
    try {
      const res = await fetch("/api/schedule-changes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type,
          routineSlotId: seed?.routineSlotId || null,
          courseId,
          originalDate:
            type === "RESCHEDULE" ? seed?.originalDate || seed?.targetDate : null,
          targetDate,
          newStartTime: type === "CANCEL" ? null : newStartTime,
          newEndTime: type === "CANCEL" ? null : newEndTime,
          roomId: type === "CANCEL" ? seed?.roomId || null : roomId,
          reason,
          sendSms,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        toast({
          title: "Schedule Update Failed",
          description: data.error || "Could not update schedule",
          variant: "error",
        });
        setSubmitting(false);
        return;
      }

      toast({
        title:
          type === "CANCEL"
            ? "Class Cancelled & CR Alerted!"
            : type === "RESCHEDULE"
            ? "Class Rescheduled & CR Alerted!"
            : "Extra Class Scheduled & CR Alerted!",
        description: `High-priority Push sent to ${data.notifiedCrsCount} CR(s)${
          data.smsDispatchedCount > 0
            ? ` + ${data.smsDispatchedCount} Urgent SMS dispatched.`
            : "."
        }`,
        variant: "success",
      });

      onOpenChange(false);
      onSuccess();
    } catch {
      toast({
        title: "Network Error",
        description: "Failed to save schedule update.",
        variant: "error",
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {type === "CANCEL"
              ? "Cancel Class & Notify Batch CR"
              : type === "RESCHEDULE"
              ? "Reschedule Class to Conflict-Free Room"
              : "Schedule Extra Class"}
          </DialogTitle>
          <DialogDescription>
            Instantly updates the live routine, prevents double-booking, and
            sends a high-priority Push Notification (with sound &amp; vibration)
            to the Batch CR.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Action Type Switcher */}
          <div className="grid grid-cols-3 gap-2">
            {(["CANCEL", "RESCHEDULE", "EXTRA"] as const).map((tOpt) => (
              <button
                key={tOpt}
                type="button"
                onClick={() => setType(tOpt)}
                className={`rounded-lg border py-2 px-2 text-xs font-bold transition ${
                  type === tOpt
                    ? tOpt === "CANCEL"
                      ? "bg-red-600 text-white border-red-600"
                      : "bg-primary text-primary-foreground border-primary"
                    : "hover:bg-accent"
                }`}
              >
                {tOpt === "CANCEL"
                  ? "Cancel Class"
                  : tOpt === "RESCHEDULE"
                  ? "Reschedule"
                  : "Extra Class"}
              </button>
            ))}
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold uppercase text-muted-foreground">
              Course &amp; Batch
            </label>
            <select
              value={courseId}
              onChange={(e) => setCourseId(e.target.value)}
              className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
              required
            >
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {formatCourseLabel(c.code, c.title)} ({c.batch.name})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase text-muted-foreground">
                {type === "CANCEL" ? "Cancel Date" : "Target Date"}
              </label>
              <Input
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                required
              />
            </div>

            {type !== "CANCEL" && (
              <>
                <div className="space-y-1.5">
                  <label className="text-xs font-bold uppercase text-muted-foreground">
                    Start Time
                  </label>
                  <Input
                    type="time"
                    value={newStartTime}
                    onChange={(e) => setNewStartTime(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-bold uppercase text-muted-foreground">
                    End Time
                  </label>
                  <Input
                    type="time"
                    value={newEndTime}
                    onChange={(e) => setNewEndTime(e.target.value)}
                    required
                  />
                </div>
              </>
            )}
          </div>

          {type !== "CANCEL" && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold uppercase text-muted-foreground">
                  Available Conflict-Free Room
                </label>
                {loadingRooms ? (
                  <span className="text-xs text-muted-foreground inline-flex items-center gap-1">
                    <Loader2 className="h-3 w-3 animate-spin" /> Checking conflicts...
                  </span>
                ) : (
                  <Badge variant={freeRooms.length > 0 ? "success" : "destructive"}>
                    {freeRooms.length} Free Room(s)
                  </Badge>
                )}
              </div>

              {freeRooms.length === 0 && !loadingRooms ? (
                <div className="rounded-lg border border-red-300 bg-red-50 dark:bg-red-950/40 p-3 text-xs text-red-800 dark:text-red-300 flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>
                    All rooms are occupied during this time slot. Pick a different time.
                  </span>
                </div>
              ) : (
                <select
                  value={roomId}
                  onChange={(e) => setRoomId(e.target.value)}
                  className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
                  required
                >
                  {freeRooms.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.roomNumber} (Cap: {r.capacity}
                      {r.hasProjector ? " • Projector" : ""}
                      {r.isLab ? " • Lab" : ""})
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}

          <div className="space-y-1.5">
            <label className="text-xs font-bold uppercase text-muted-foreground">
              Reason / Note for CR (Optional)
            </label>
            <Input
              placeholder="e.g. Academic Committee Meeting / Bring lab notebook"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>

          {/* Urgent SMS Checkbox */}
          <label className="flex items-start gap-3 rounded-xl border bg-muted/40 p-3 cursor-pointer">
            <input
              type="checkbox"
              checked={sendSms}
              onChange={(e) => setSendSms(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-gray-300"
            />
            <div className="text-xs">
              <p className="font-bold flex items-center gap-1.5">
                <MessageSquareText className="h-3.5 w-3.5 text-cyan-700" />
                Also notify CR via Urgent Bulk SMS (BulkSMSBD)
              </p>
              <p className="text-muted-foreground mt-0.5">
                Sends a direct mobile SMS in addition to the Web Push notification.
              </p>
            </div>
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Close
            </Button>
            <Button
              type="submit"
              variant={type === "CANCEL" ? "destructive" : "default"}
              disabled={
                submitting ||
                (type !== "CANCEL" && (loadingRooms || freeRooms.length === 0))
              }
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <BellRing className="h-4 w-4" />
              )}
              {type === "CANCEL"
                ? "Confirm Cancellation & Alert CR"
                : type === "RESCHEDULE"
                ? "Save Reschedule & Alert CR"
                : "Book Extra Class & Alert CR"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
