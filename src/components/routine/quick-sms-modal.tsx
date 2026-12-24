"use client";

import React, { useEffect, useState } from "react";
import {
  BellRing,
  Clock,
  Loader2,
  MapPin,
  MessageSquareText,
  Phone,
  Send,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/components/providers/app-providers";
import { formatCourseLabel, formatTime12h } from "@/lib/utils";
import { CrContactButtons } from "@/components/routine/cr-contact-buttons";

export interface QuickSmsSeed {
  courseId: string;
  courseCode: string;
  courseTitle: string;
  batchId?: string;
  batchName: string;
  roomNumber?: string;
  startTime?: string;
  endTime?: string;
  dateLabel?: string;
  batchCrs?: Array<{ id: string; name: string; phone: string }>;
}

const QUICK_MESSAGE_CHIPS = [
  {
    label: "Starts in 10 mins",
    build: (s: QuickSmsSeed) =>
      `Reminder: ${s.courseCode} class starts in 10 minutes${
        s.roomNumber ? ` in ${s.roomNumber}` : ""
      }. Please gather promptly.`,
  },
  {
    label: "Delayed by 15 mins",
    build: (s: QuickSmsSeed) =>
      `Update: ${s.courseCode}${
        s.startTime ? ` (${formatTime12h(s.startTime)})` : ""
      } is delayed by 15 minutes. Please wait in ${s.roomNumber || "the classroom"}.`,
  },
  {
    label: "Bring practical kit",
    build: (s: QuickSmsSeed) =>
      `Notice for ${s.batchName}: Bring your practical sports kit & notebook for ${s.courseCode} at ${
        s.roomNumber || "RU Sports Ground"
      }.`,
  },
  {
    label: "Class shifted",
    build: (s: QuickSmsSeed) =>
      `Schedule Update: ${s.courseCode} (${s.batchName}) timing/venue has been updated. Please check DeptSync RU portal immediately.`,
  },
];

export function QuickSmsModal({
  open,
  onOpenChange,
  seed,
  onSuccess,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  seed: QuickSmsSeed | null;
  onSuccess?: () => void;
}) {
  const { toast } = useToast();

  const [message, setMessage] = useState("");
  const [extraPhone, setExtraPhone] = useState("");
  const [sendSms, setSendSms] = useState(true);
  const [sendPush, setSendPush] = useState(true);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!seed || !open) return;
    setMessage(
      `Reminder: ${seed.courseCode} (${seed.batchName}) class${
        seed.startTime ? ` at ${formatTime12h(seed.startTime)}` : ""
      }${seed.roomNumber ? ` in ${seed.roomNumber}` : ""}. Please inform all students.`
    );
    setExtraPhone("");
    setSendSms(true);
    setSendPush(true);
  }, [seed, open]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!seed) return;
    const trimmed = message.trim();
    if (trimmed.length < 3) {
      toast({
        title: "Message Too Short",
        description: "Please enter at least 3 characters.",
        variant: "error",
      });
      return;
    }
    if (!sendSms && !sendPush) {
      toast({
        title: "Choose a Delivery Channel",
        description: "Select SMS, Push Notification, or both.",
        variant: "error",
      });
      return;
    }

    const customPhones = extraPhone
      .split(/[,;\s]+/)
      .map((p) => p.trim())
      .filter(Boolean);

    setSending(true);
    try {
      const res = await fetch("/api/sms/notify-class", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          courseId: seed.courseId,
          batchId: seed.batchId,
          message: trimmed,
          sendSms,
          sendPush,
          customPhones: customPhones.length > 0 ? customPhones : undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        toast({
          title: "Could Not Send Alert",
          description: data.error || "Please check recipient or message.",
          variant: "error",
        });
        return;
      }

      const parts: string[] = [];
      if (sendSms) {
        if (data.smsError) {
          parts.push(`SMS issue: ${data.smsError}`);
        } else {
          parts.push(
            `${data.smsSentCount ?? 0} SMS (${String(data.smsMode || "mock").toUpperCase()})`
          );
        }
      }
      if (sendPush) {
        parts.push(
          `${data.notifiedCrsCount ?? 0} CR Push & ${data.messagesLoggedCount ?? 0} Chat`
        );
      }

      toast({
        title: data.smsError ? "Alert Partially Dispatched" : "Class Alert Dispatched!",
        description: parts.join(" • ") || "Batch CR has been notified.",
        variant: data.smsError ? "urgent" : "success",
      });
      onOpenChange(false);
      onSuccess?.();
    } catch {
      toast({
        title: "Network Error",
        description: "Unable to send SMS / Push alert right now.",
        variant: "error",
      });
    } finally {
      setSending(false);
    }
  }

  const crs = seed?.batchCrs || [];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-[#0D4785] dark:text-primary">
            <MessageSquareText className="h-5 w-5 text-[#F5A623]" />
            1-Click Class SMS &amp; CR Push Alert
          </DialogTitle>
          <DialogDescription>
            Send an instant BulkSMSBD mobile SMS and/or high-priority Web Push +
            Official CR Chat notice for this class.
          </DialogDescription>
        </DialogHeader>

        {seed && (
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Selected Class Summary Banner */}
            <div className="rounded-xl border border-[#0D4785]/20 bg-[#EBF3FC]/70 dark:bg-primary/10 p-3.5 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-bold text-sm text-foreground">
                  {formatCourseLabel(seed.courseCode, seed.courseTitle)}
                </p>
                <Badge variant="secondary" className="text-[11px]">
                  {seed.batchName}
                </Badge>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                {seed.startTime && (
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <Clock className="h-3.5 w-3.5 text-[#0D4785] dark:text-primary" />
                    {formatTime12h(seed.startTime)}
                    {seed.endTime ? ` – ${formatTime12h(seed.endTime)}` : ""}
                    {seed.dateLabel ? ` (${seed.dateLabel})` : ""}
                  </span>
                )}
                {seed.roomNumber && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-[#22A06B]" />
                    {seed.roomNumber}
                  </span>
                )}
              </div>
            </div>

            {/* Auto-Detected Batch CR Recipients */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <Users className="h-3.5 w-3.5" />
                Batch CR Recipient(s)
              </label>
              {crs.length > 0 ? (
                <div className="space-y-1.5">
                  {crs.map((cr) => (
                    <div
                      key={cr.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-secondary/40 px-2.5 py-1.5 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="font-semibold text-foreground">
                          {cr.name}
                        </span>{" "}
                        <span className="font-mono text-[11px] text-muted-foreground">
                          ({cr.phone})
                        </span>
                      </div>
                      <CrContactButtons
                        crs={[cr]}
                        variant="icon"
                        whatsappMessage={message}
                      />
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground rounded-lg border border-dashed p-2.5">
                  No verified CR listed for this batch yet — enter a BD phone
                  number below to send SMS directly.
                </p>
              )}
            </div>

            {/* Optional Extra BD Phone */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <Phone className="h-3.5 w-3.5" />
                Additional BD Mobile Number (Optional)
              </label>
              <Input
                type="tel"
                placeholder="e.g. 017XXXXXXXX (comma-separated for multiple)"
                value={extraPhone}
                onChange={(e) => setExtraPhone(e.target.value)}
                className="h-9 text-xs"
              />
            </div>

            {/* 4 One-Tap Quick Message Chips */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Quick 1-Tap Message Templates
              </label>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_MESSAGE_CHIPS.map((chip) => (
                  <button
                    key={chip.label}
                    type="button"
                    onClick={() => setMessage(chip.build(seed))}
                    className="rounded-full border border-[#0D4785]/25 bg-[#EBF3FC]/60 dark:bg-primary/10 hover:bg-[#0D4785] hover:text-white dark:hover:bg-primary dark:hover:text-primary-foreground px-2.5 py-1 text-[11px] font-semibold text-[#0D4785] dark:text-primary transition"
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Editable Message Textarea */}
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Message Content
                </label>
                <span className="text-[11px] text-muted-foreground tabular-nums">
                  {message.length} / 480 chars
                </span>
              </div>
              <textarea
                rows={3}
                maxLength={480}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="w-full rounded-xl border border-input bg-background p-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                placeholder="Type your announcement to the Batch CR..."
                required
              />
            </div>

            {/* Delivery Channels */}
            <div className="grid sm:grid-cols-2 gap-2.5">
              <label className="flex items-start gap-2.5 rounded-xl border bg-secondary/40 p-2.5 cursor-pointer text-xs">
                <input
                  type="checkbox"
                  checked={sendSms}
                  onChange={(e) => setSendSms(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded"
                />
                <div>
                  <p className="font-bold text-foreground">
                    Send SMS (BulkSMSBD)
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    Instant mobile SMS to CR phone(s)
                  </p>
                </div>
              </label>

              <label className="flex items-start gap-2.5 rounded-xl border bg-secondary/40 p-2.5 cursor-pointer text-xs">
                <input
                  type="checkbox"
                  checked={sendPush}
                  onChange={(e) => setSendPush(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded"
                />
                <div>
                  <p className="font-bold text-foreground flex items-center gap-1">
                    <BellRing className="h-3 w-3 text-[#0D4785] dark:text-primary" />
                    Push + CR Chat
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    Web Push alert &amp; official thread log
                  </p>
                </div>
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={sending || !message.trim()}
                className="bg-[#0D4785] hover:bg-[#093566] text-white"
              >
                {sending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                Send Class Alert
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
