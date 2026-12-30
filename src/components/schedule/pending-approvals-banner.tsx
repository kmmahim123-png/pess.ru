"use client";

import React, { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Clock, Loader2, MapPin, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatCourseLabel, formatTime12h } from "@/lib/utils";
import { useToast } from "@/components/providers/app-providers";

interface PendingProposal {
  id: string;
  type: "CANCEL" | "RESCHEDULE" | "EXTRA";
  targetDate: string;
  newStartTime: string | null;
  newEndTime: string | null;
  reason: string | null;
  approvalStatus: "PENDING_TEACHER" | "PENDING_CR" | "APPROVED_LIVE" | "REJECTED";
  proposedByRole: string | null;
  course: { id: string; code: string; title: string };
  batch: { id: string; name: string; yearSemester: string };
  room: { roomNumber: string } | null;
  teacher: { id: string; name: string };
}

export function PendingApprovalsBanner() {
  const { toast } = useToast();
  const [items, setItems] = useState<PendingProposal[]>([]);
  const [actingId, setActingId] = useState<string | null>(null);

  const loadPending = useCallback(async () => {
    try {
      const res = await fetch("/api/schedule-changes?status=PENDING_TEACHER");
      if (!res.ok) return;
      const data = await res.json();
      if (data.ok) {
        setItems(data.changes || []);
      }
    } catch {
      // Ignore offline error
    }
  }, []);

  useEffect(() => {
    loadPending();
  }, [loadPending]);

  async function handleDecision(id: string, action: "APPROVE" | "REJECT") {
    setActingId(id);
    try {
      const res = await fetch("/api/schedule-changes", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id,
          action,
          ...(action === "REJECT"
            ? { rejectedReason: "Please propose another room or time slot." }
            : {}),
        }),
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
        Nothing goes live to students until both Teacher &amp; CR approve. Review and tap once to publish to that batch only.
      </p>

      <div className="space-y-2.5">
        {items.map((item) => (
          <div
            key={item.id}
            className="rounded-xl bg-white dark:bg-card border border-amber-300/70 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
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
            </div>

            <div className="flex items-center gap-2 shrink-0">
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
                Approve &amp; Publish
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="text-destructive border-destructive/40 hover:bg-red-50"
                disabled={actingId === item.id}
                onClick={() => handleDecision(item.id, "REJECT")}
              >
                <XCircle className="h-4 w-4" />
                Decline
              </Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
