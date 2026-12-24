"use client";

import React, {
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { useSearchParams } from "next/navigation";
import { Loader2, MessageSquare, Send, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useLanguage, useToast } from "@/components/providers/app-providers";
import { formatCourseLabel } from "@/lib/utils";

interface CourseThread {
  id: string;
  code: string;
  title: string;
  teacher: { id: string; name: string; designation: string | null };
  batch: {
    id: string;
    name: string;
    users: Array<{ id: string; name: string; designation: string | null }>;
  };
}

interface ChatMessage {
  id: string;
  content: string;
  createdAt: string;
  sender: { id: string; name: string; role: string; designation: string | null };
}

function TeacherCrMessagingInner() {
  const searchParams = useSearchParams();
  const queryCourseId = searchParams.get("courseId") || "";

  const { t } = useLanguage();
  const { toast } = useToast();

  const [currentUserId, setCurrentUserId] = useState("");
  const [courses, setCourses] = useState<CourseThread[]>([]);
  const [activeCourseId, setActiveCourseId] = useState(queryCourseId);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [unreadByCourse, setUnreadByCourse] = useState<Record<string, number>>({});
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const prevMsgCountRef = useRef<number>(0);
  const hasHydratedThreadRef = useRef<boolean>(false);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => {
        if (d.ok && d.user) setCurrentUserId(d.user.id);
      });
  }, []);

  const loadThread = useCallback(async (cId?: string) => {
    const qs = cId ? `?courseId=${encodeURIComponent(cId)}` : "";
    const res = await fetch(`/api/messages${qs}`);
    const data = await res.json();
    if (data.ok) {
      setCourses(data.courses || []);
      setActiveCourseId(data.activeCourseId || "");
      setMessages(data.messages || []);
      setUnreadByCourse(data.unreadByCourse || {});
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadThread(activeCourseId || undefined);
    const timer = setInterval(() => {
      loadThread(activeCourseId || undefined);
    }, 8000);
    return () => clearInterval(timer);
  }, [activeCourseId, loadThread]);

  useEffect(() => {
    if (!hasHydratedThreadRef.current) {
      if (!loading) {
        hasHydratedThreadRef.current = true;
        prevMsgCountRef.current = messages.length;
        if (scrollContainerRef.current) {
          scrollContainerRef.current.scrollTop = scrollContainerRef.current.scrollHeight;
        }
      }
      return;
    }
    if (messages.length > prevMsgCountRef.current && scrollContainerRef.current) {
      scrollContainerRef.current.scrollTo({
        top: scrollContainerRef.current.scrollHeight,
        behavior: "smooth",
      });
    }
    prevMsgCountRef.current = messages.length;
  }, [messages.length, loading]);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim() || !activeCourseId) return;

    setSending(true);
    try {
      const res = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          courseId: activeCourseId,
          content: text,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        toast({
          title: "Send Failed",
          description: data.error || "Could not send message",
          variant: "error",
        });
        setSending(false);
        return;
      }
      setText("");
      setMessages((prev) => [...prev, data.message]);
    } finally {
      setSending(false);
    }
  }

  const activeCourse = courses.find((c) => c.id === activeCourseId);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
          {t(
            "Official Course-Wise Teacher–CR Messaging",
            "কোর্সভিত্তিক অফিসিয়াল শিক্ষক–CR মেসেজিং"
          )}
        </h1>
        <p className="text-sm text-muted-foreground flex items-center gap-1.5 mt-0.5">
          <ShieldCheck className="h-4 w-4 text-cyan-700" />
          Dedicated departmental channel — keeps academic notices separate from
          personal WhatsApp.
        </p>
      </div>

      <div className="grid lg:grid-cols-12 gap-4 min-h-[68vh]">
        {/* Left Course Threads Sidebar */}
        <Card className="lg:col-span-4 min-w-0 flex flex-col">
          <CardHeader className="pb-3 border-b">
            <CardTitle className="text-sm uppercase tracking-wider text-muted-foreground">
              Course Threads ({courses.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="p-2 space-y-1.5 overflow-y-auto flex-1">
            {courses.map((c) => {
              const unread = unreadByCourse[c.id] || 0;
              const isSelected = c.id === activeCourseId;
              const crNames =
                c.batch.users.map((u) => u.name).join(", ") || "No CR assigned";
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    hasHydratedThreadRef.current = false;
                    setActiveCourseId(c.id);
                  }}
                  className={`w-full text-left rounded-xl p-3 transition border ${
                    isSelected
                      ? "bg-primary text-primary-foreground border-primary"
                      : "hover:bg-accent border-transparent"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-extrabold text-sm">{c.code}</span>
                    {unread > 0 && (
                      <Badge variant="warning" className="text-[10px]">
                        {unread} new
                      </Badge>
                    )}
                  </div>
                  <p
                    className={`text-xs truncate mt-0.5 ${
                      isSelected
                        ? "text-primary-foreground/90"
                        : "text-foreground font-medium"
                    }`}
                  >
                    {c.title}
                  </p>
                  <p
                    className={`text-[11px] truncate mt-1 ${
                      isSelected
                        ? "text-primary-foreground/75"
                        : "text-muted-foreground"
                    }`}
                  >
                    {c.batch.name} • CR: {crNames}
                  </p>
                </button>
              );
            })}
          </CardContent>
        </Card>

        {/* Right Conversation Panel */}
        <Card className="lg:col-span-8 min-w-0 flex flex-col">
          {activeCourse ? (
            <>
              <div className="p-4 border-b flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="font-extrabold text-base">
                    {formatCourseLabel(activeCourse.code, activeCourse.title)}
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Teacher: <strong>{activeCourse.teacher.name}</strong> •
                    Batch: <strong>{activeCourse.batch.name}</strong> • CR:{" "}
                    <strong>
                      {activeCourse.batch.users.map((u) => u.name).join(", ") ||
                        "Pending"}
                    </strong>
                  </p>
                </div>
                <Badge variant="info">Official RU Thread</Badge>
              </div>

              <div
                ref={scrollContainerRef}
                className="flex-1 p-4 space-y-3 overflow-y-auto max-h-[52vh] bg-muted/20"
              >
                {loading ? (
                  <div className="py-12 flex justify-center">
                    <Loader2 className="h-6 w-6 animate-spin text-primary" />
                  </div>
                ) : messages.length === 0 ? (
                  <div className="py-12 text-center text-xs text-muted-foreground space-y-1">
                    <MessageSquare className="h-7 w-7 mx-auto opacity-50" />
                    <p>No messages yet in this course thread.</p>
                  </div>
                ) : (
                  messages.map((msg) => {
                    const isMe = msg.sender.id === currentUserId;
                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${
                          isMe ? "items-end" : "items-start"
                        }`}
                      >
                        <div
                          className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-sm shadow-xs ${
                            isMe
                              ? "bg-primary text-primary-foreground rounded-br-sm"
                              : "bg-card border rounded-bl-sm"
                          }`}
                        >
                          <p className="text-[11px] font-bold opacity-80 mb-0.5">
                            {msg.sender.name} ({msg.sender.role})
                          </p>
                          <p className="leading-relaxed whitespace-pre-wrap">
                            {msg.content}
                          </p>
                        </div>
                        <span className="text-[10px] text-muted-foreground mt-1 px-1">
                          {new Date(msg.createdAt).toLocaleString("en-BD", {
                            dateStyle: "short",
                            timeStyle: "short",
                          })}
                        </span>
                      </div>
                    );
                  })
                )}
              </div>

              <form
                onSubmit={handleSend}
                className="p-3 border-t flex items-center gap-2 bg-card rounded-b-xl"
              >
                <Input
                  placeholder="Write an official message to Course Teacher / Batch CR..."
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  className="flex-1"
                />
                <Button type="submit" disabled={sending || !text.trim()}>
                  {sending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                  Send
                </Button>
              </form>
            </>
          ) : (
            <div className="p-12 text-center text-sm text-muted-foreground">
              Select a course thread on the left to start messaging.
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

export default function TeacherCrMessagingPage() {
  return (
    <Suspense
      fallback={
        <div className="py-16 flex justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      }
    >
      <TeacherCrMessagingInner />
    </Suspense>
  );
}
