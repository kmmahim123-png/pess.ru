"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Clock,
  Loader2,
  MapPin,
  Pencil,
  Send,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { formatCourseLabel, formatTime12h } from "@/lib/utils";
import { useToast } from "@/components/providers/app-providers";

interface PendingProposal {
  id: string;
  type: "CANCEL" | "RESCHEDULE" | "EXTRA";
  targetDate: string;
  newStartTime: string | null;
  newEndTime: string | null;
  reason: string | null;
  lessonTopic: string | null;
  approvalStatus: "PENDING_TEACHER" | "PENDING_CR" | "APPROVED_LIVE" | "REJECTED";
  proposedByRole: string | null;
  course: { id: string; code: string; title: string };
  batch: { id: string; name: string; yearSemester: string };
  room: { id?: string; roomNumber: string } | null;
  teacher: { id: string; name: string };
}

interface RoomOpt {
  id: string;
  roomNumber: string;
}

export function PendingApprovalsBanner() {
  const { toast } = useToast();
  const [items, setItems] = useState<PendingProposal[]>([]);
  const [rooms, setRooms] = useState<RoomOpt[]>([]);
  const [actingId, setActingId] = useState<string | null>(null);
  const [counterId, setCounterId] = useState<string | null>(null);
  const [counterStart, setCounterStart] = useState("10:00");
  const [counterEnd, setCounterEnd] = useState("11:00");
  const [counterRoomId, setCounterRoomId] = useState("");
  const [counterTopic, setCounterTopic] = useState("");
  const [approveTopics, setApproveTopics] = useState<Record<string, string>>({});

  const loadPending = useCallback(async () => {
    try {
      const [pRes, rRes] = await Promise.all([
        fetch("/api/schedule-changes?status=PENDING_TEACHER"),
        fetch("/api/rooms"),
      ]);
      if (pRes.ok) {
        const data = await pRes.json();
        if (data.ok) {
          setItems(data.changes || []);
        }
      }
      if (rRes.ok) {
        const rData = await rRes.json();
        if (rData.ok) setRooms(rData.rooms || []);
      }
    } catch {
      // Ignore offline error
    }
  }, []);

  useEffect(() => {
    loadPending();
  }, [loadPending]);

  async function handleDecision(
    id: string,
    action: "APPROVE" | "REJECT" | "COUNTER"
  ) {
    setActingId(id);
    try {
      const payload: Record<string, unknown> = { id, action };
      if (action === "REJECT") {
        payload.rejectedReason = "Please propose another room or time slot.";
      } else if (action === "APPROVE" && approveTopics[id]?.trim()) {
        payload.lessonTopic = approveTopics[id].trim();
      } else if (action === "COUNTER") {
        payload.newStartTime = counterStart;
        payload.newEndTime = counterEnd;
        if (counterRoomId) payload.roomId = counterRoomId;
        if (counterTopic.trim()) payload.lessonTopic = counterTopic.trim();
      }

      const res = await fetch("/api/schedule-changes", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        toast({
          title: "Action Failed",
          description: data.error || "Could not process approval",
          variant: "error",
        });
        return;
      }

      if (action === "APPROVE") {
        toast({
          title: "Approved & Published Live!",
          description: `Both Teacher & CR confirmed. ${
            data.notifiedStudentsCount ?? 0
          } student(s) in this batch have been notified.`,
          variant: "success",
        });
      } else if (action === "COUNTER") {
        toast({
          title: "New Time Sent Back to CR!",
          description: "CR will review and approve your suggested time/room.",
          variant: "success",
        });
        setCounterId(null);
      } else {
        toast({
          title: "Proposal Declined",
          description: "The CR has been notified to pick a different time or room.",
          variant: "default",
        });
      }
      setItems((prev) => prev.filter((x) => x.id !== id));
    } catch {
      toast({
        title: "Network Error",
        description: "Unable to connect right now.",
        variant: "error",
      });
    } finally {
      setActingId(null);
    }
  }

  if (items.length === 0) return null;

  return (
    <div className="mb-5 rounded-2xl border-2 border-amber-400/80 bg-amber-50/90 dark:bg-amber-950/35 p-4 sm:p-5 shadow-sm space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Clock className="h-5 w-5 text-amber-600 shrink-0" />
          <h2 className="text-sm sm:text-base font-extrabold text-amber-950 dark:text-amber-100">
            CR Room Proposals Waiting for Your Approval ({items.length})
          </h2>
        </div>
        <Badge variant="warning">2-Way Approval</Badge>
      </div>
      <p className="text-xs text-amber-900/80 dark:text-amber-200/80">
        Approve directly, add tomorrow&apos;s lesson topic, OR click <strong>Change Time/Room</strong> to counter-propose a slot that works better for you.
      </p>

      <div className="space-y-2.5">
        {items.map((item) => {
          const isCountering = counterId === item.id;
          return (
            <div
              key={item.id}
              className="rounded-xl bg-white dark:bg-card border border-amber-300/70 p-3.5 space-y-3"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge
                      variant={
                        item.type === "CANCEL"
                          ? "destructive"
                          : item.type === "EXTRA"
                          ? "success"
                          : "warning"
                      }
                    >
                      {item.type}
                    </Badge>
                    <span className="font-bold text-sm text-foreground">
                      {formatCourseLabel(item.course.code, item.course.title)}
                    </span>
                    <Badge variant="secondary">{item.batch.name}</Badge>
                  </div>
                  <p className="text-xs text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span>📅 {item.targetDate.slice(0, 10)}</span>
                    {item.newStartTime && (
                      <span>
                        🕒 {formatTime12h(item.newStartTime)} –{" "}
                        {formatTime12h(item.newEndTime)}
                      </span>
                    )}
                    {item.room?.roomNumber && (
                      <span className="inline-flex items-center gap-1 font-semibold text-foreground">
                        <MapPin className="h-3.5 w-3.5 text-cyan-700" />
                        {item.room.roomNumber}
                      </span>
                    )}
                    {item.reason && <span>• &ldquo;{item.reason}&rdquo;</span>}
                  </p>
                  {item.lessonTopic && (
                    <p className="text-xs text-[#0D4785] font-medium">
                      📖 Tomorrow&apos;s Topic: {item.lessonTopic}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <Button
                    size="sm"
                    variant="emerald"
                    disabled={actingId === item.id}
                    onClick={() => handleDecision(item.id, "APPROVE")}
                  >
                    {actingId === item.id ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <CheckCircle2 className="h-4 w-4" />
                    )}
                    Approve
                  </Button>
                  {item.type !== "CANCEL" && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        if (isCountering) {
                          setCounterId(null);
                        } else {
                          setCounterId(item.id);
                          setCounterStart(item.newStartTime || "10:00");
                          setCounterEnd(item.newEndTime || "11:00");
                          setCounterRoomId(item.room?.id || rooms[0]?.id || "");
                          setCounterTopic(item.lessonTopic || "");
                        }
                      }}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Change Time/Room
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="outline"
                    className="text-destructive border-destructive/40 hover:bg-red-50"
                    disabled={actingId === item.id}
                    onClick={() => handleDecision(item.id, "REJECT")}
                  >
                    <XCircle className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              {!isCountering && item.type !== "CANCEL" && (
                <Input
                  placeholder="Optional: Write what you will teach tomorrow (students see this after approval)..."
                  value={approveTopics[item.id] ?? item.lessonTopic ?? ""}
                  onChange={(e) =>
                    setApproveTopics((prev) => ({ ...prev, [item.id]: e.target.value }))
                  }
                  className="h-8 text-xs"
                />
              )}

              {isCountering && (
                <div className="rounded-lg bg-slate-50 dark:bg-muted/40 border p-3 space-y-2.5">
                  <p className="text-[11px] font-bold text-[#0D4785]">
                    Suggest a new time / room (goes back to CR for confirmation):
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <Input
                      type="time"
                      value={counterStart}
                      onChange={(e) => setCounterStart(e.target.value)}
                      className="h-8 text-xs"
                    />
                    <Input
                      type="time"
                      value={counterEnd}
                      onChange={(e) => setCounterEnd(e.target.value)}
                      className="h-8 text-xs"
                    />
                    <select
                      value={counterRoomId}
                      onChange={(e) => setCounterRoomId(e.target.value)}
                      className="flex h-8 w-full rounded-md border border-input bg-background px-2 text-xs"
                    >
                      {rooms.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.roomNumber}
                        </option>
                      ))}
                    </select>
                  </div>
                  <Input
                    placeholder="What will be taught tomorrow? (e.g. Chapter 3: Sports Biomechanics)"
                    value={counterTopic}
                    onChange={(e) => setCounterTopic(e.target.value)}
                    className="h-8 text-xs"
                  />
                  <div className="flex justify-end gap-2">
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 text-xs"
                      onClick={() => setCounterId(null)}
                    >
                      Cancel
                    </Button>
                    <Button
                      size="sm"
                      className="h-7 text-xs bg-[#0D4785] text-white"
                      disabled={actingId === item.id}
                      onClick={() => handleDecision(item.id, "COUNTER")}
                    >
                      <Send className="h-3 w-3" />
                      Send New Time to CR
                    </Button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
