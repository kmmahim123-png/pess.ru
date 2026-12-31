"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  BookOpen,
  Briefcase,
  CalendarDays,
  CheckCheck,
  CheckSquare,
  ChevronDown,
  ClipboardList,
  GraduationCap,
  Home,
  LogOut,
  Menu,
  MessageSquare,
  Settings,
  ShieldAlert,
  Sparkles,
  Upload,
  Users,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { InstallPwaButton } from "@/components/pwa/install-pwa-button";
import { useLanguage, useToast } from "@/components/providers/app-providers";
import { playNotificationChime } from "@/lib/sound";

export interface AuthenticatedUser {
  id: string;
  phone: string;
  name: string;
  role: "ADMIN" | "TEACHER" | "CR" | "STUDENT";
  designation: string | null;
  department: string;
  isExternal?: boolean;
  homeDepartment?: string | null;
  batchId: string | null;
  batchName: string | null;
  reminderMinutes: number;
}

interface NotificationItem {
  id: string;
  title: string;
  body: string;
  type: string;
  link: string | null;
  isUrgent: boolean;
  isRead: boolean;
  createdAt: string;
}

export function DashboardShell({
  user,
  children,
}: {
  user: AuthenticatedUser;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { t } = useLanguage();
  const { toast } = useToast();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const latestNotifIdRef = useRef<string | null>(null);
  const initialFetchDoneRef = useRef(false);

  const fetchNotifications = useCallback(async () => {
    try {
      const res = await fetch("/api/notifications?limit=20");
      if (!res.ok) return;
      const data = await res.json();
      if (!data.ok) return;

      const list: NotificationItem[] = data.notifications || [];
      setNotifications(list);
      setUnreadCount(data.unreadCount || 0);

      if (list.length > 0) {
        const newest = list[0];
        if (
          initialFetchDoneRef.current &&
          latestNotifIdRef.current !== newest.id &&
          !newest.isRead
        ) {
          playNotificationChime(newest.isUrgent);
          toast({
            title: newest.title,
            description: newest.body,
            variant: newest.isUrgent ? "urgent" : "default",
          });
        }
        latestNotifIdRef.current = newest.id;
      }
      initialFetchDoneRef.current = true;
    } catch {
      // Ignore offline fetch error
    }
  }, [toast]);

  useEffect(() => {
    fetchNotifications();
    // Visibility-aware 60s polling + focus refresh: cuts DB load 80%+ under thousands of concurrent users
    const interval = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      fetchNotifications();
    }, 60000);
    const onFocus = () => fetchNotifications();
    window.addEventListener("focus", onFocus);
    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", onFocus);
    };
  }, [fetchNotifications]);

  async function markAllRead() {
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ markAllRead: true }),
    });
    setUnreadCount(0);
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
  }

  async function handleLogout() {
    try {
      if (typeof window !== "undefined" && "caches" in window) {
        await window.caches.delete("deptsync-ru-api-v1");
      }
    } catch {
      // Ignore cache cleanup error
    }
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  const isExternalTeacher = user.role === "TEACHER" && Boolean(user.isExternal);

  const navItems =
    user.role === "STUDENT"
      ? [
          {
            href: "/dashboard/student",
            icon: GraduationCap,
            en: "Student Portal",
            bn: "স্টুডেন্ট পোর্টাল",
            mobileEn: "Home",
            mobileBn: "হোম",
          },
          {
            href: "/dashboard/routine",
            icon: CalendarDays,
            en: "Batch Routine",
            bn: "ব্যাচ রুটিন",
            mobileEn: "Routine",
            mobileBn: "রুটিন",
          },
          {
            href: "/dashboard/materials",
            icon: BookOpen,
            en: "Slides & PDFs",
            bn: "স্লাইড ও PDF",
            mobileEn: "Slides",
            mobileBn: "স্লাইড",
          },
          {
            href: "/dashboard/research-surveys",
            icon: Sparkles,
            en: "Thesis Research",
            bn: "থিসিস ডেটা",
            mobileEn: "Research",
            mobileBn: "রিসার্চ",
          },
          {
            href: "/dashboard/settings",
            icon: Settings,
            en: "Settings",
            bn: "সেটিংস",
            mobileEn: "Settings",
            mobileBn: "সেটিংস",
          },
        ]
      : isExternalTeacher
      ? [
          {
            href: "/dashboard",
            icon: Home,
            en: "Guest Teacher Home",
            bn: "গেস্ট টিচার হোম",
            mobileEn: "Today",
            mobileBn: "আজকে",
          },
          {
            href: "/dashboard/routine",
            icon: CalendarDays,
            en: "My Class Routine",
            bn: "আমার রুটিন",
            mobileEn: "Routine",
            mobileBn: "রুটিন",
          },
          {
            href: "/dashboard/attendance",
            icon: CheckSquare,
            en: "Attendance",
            bn: "হাজিরা",
            mobileEn: "Attend",
            mobileBn: "হাজিরা",
          },
          {
            href: "/dashboard/materials",
            icon: BookOpen,
            en: "Slide Hub",
            bn: "স্লাইড হাব",
            mobileEn: "Slides",
            mobileBn: "স্লাইড",
          },
          {
            href: "/dashboard/messages",
            icon: MessageSquare,
            en: "CR Messages",
            bn: "CR চ্যাট",
            mobileEn: "Chat",
            mobileBn: "চ্যাট",
          },
          {
            href: "/dashboard/settings",
            icon: Settings,
            en: "Settings",
            bn: "সেটিংস",
            mobileEn: "Settings",
            mobileBn: "সেটিংস",
          },
        ]
      : user.role === "CR"
      ? [
          {
            href: "/dashboard/cr",
            icon: GraduationCap,
            en: "CR Portal",
            bn: "CR পোর্টাল",
            mobileEn: "CR Home",
            mobileBn: "CR হোম",
          },
          {
            href: "/dashboard/routine",
            icon: CalendarDays,
            en: "Visual Routine",
            bn: "রুটিন",
            mobileEn: "Routine",
            mobileBn: "রুটিন",
          },
          {
            href: "/dashboard/materials",
            icon: BookOpen,
            en: "Slides & PDFs",
            bn: "স্লাইড ও PDF",
            mobileEn: "Slides",
            mobileBn: "স্লাইড",
          },
          {
            href: "/dashboard/messages",
            icon: MessageSquare,
            en: "Teacher Chat",
            bn: "শিক্ষক চ্যাট",
            mobileEn: "Chat",
            mobileBn: "চ্যাট",
          },
          {
            href: "/dashboard/research-surveys",
            icon: Sparkles,
            en: "Thesis Research",
            bn: "থিসিস ডেটা",
            mobileEn: "Research",
            mobileBn: "রিসার্চ",
          },
          {
            href: "/dashboard/settings",
            icon: Settings,
            en: "Settings",
            bn: "সেটিংস",
            mobileEn: "Settings",
            mobileBn: "সেটিংস",
          },
        ]
      : [
          {
            href: "/dashboard",
            icon: Home,
            en: "Home",
            bn: "হোম",
            mobileEn: "Today",
            mobileBn: "আজকে",
          },
          {
            href: "/dashboard/teachers",
            icon: Users,
            en: "Faculty Routines",
            bn: "স্যারদের রুটিন",
            mobileEn: "Faculty",
            mobileBn: "স্যাররা",
          },
          {
            href: "/dashboard/routine",
            icon: CalendarDays,
            en: "Calendar & Routine",
            bn: "ক্যালেন্ডার ও রুটিন",
            mobileEn: "Routine",
            mobileBn: "রুটিন",
          },
          {
            href: "/dashboard/attendance",
            icon: CheckSquare,
            en: "Attendance & Khata AI",
            bn: "অ্যাটেনডেন্স ও খাতা AI",
            mobileEn: "Attend",
            mobileBn: "হাজিরা",
          },
          {
            href: "/dashboard/assessments",
            icon: ClipboardList,
            en: "Marks & Syllabus",
            bn: "নম্বর ও সিলেবাস",
            mobileEn: "Marks",
            mobileBn: "নম্বর",
          },
          {
            href: "/dashboard/materials",
            icon: BookOpen,
            en: "Slide Hub",
            bn: "স্লাইড হাব",
            mobileEn: "Slides",
            mobileBn: "স্লাইড",
          },
          {
            href: "/dashboard/duties",
            icon: Briefcase,
            en: "Duties & Guard",
            bn: "দায়িত্ব ও গার্ড",
            mobileEn: "Duties",
            mobileBn: "দায়িত্ব",
          },
          {
            href: "/dashboard/import",
            icon: Sparkles,
            en: "Routine Upload",
            bn: "রুটিন আপলোড",
            mobileEn: "Upload",
            mobileBn: "আপলোড",
          },
          {
            href: "/dashboard/messages",
            icon: MessageSquare,
            en: "CR Messages",
            bn: "CR মেসেজিং",
            mobileEn: "Chat",
            mobileBn: "চ্যাট",
          },
          {
            href: "/dashboard/research-surveys",
            icon: Sparkles,
            en: "Thesis Research",
            bn: "থিসিস ডেটা",
            mobileEn: "Research",
            mobileBn: "রিসার্চ",
          },
          ...(user.role === "ADMIN"
            ? [
                {
                  href: "/dashboard/admin",
                  icon: ShieldAlert,
                  en: "Admin Control",
                  bn: "অ্যাডমিন প্যানেল",
                  mobileEn: "Admin",
                  mobileBn: "অ্যাডমিন",
                },
              ]
            : []),
          {
            href: "/dashboard/settings",
            icon: Settings,
            en: "Settings",
            bn: "সেটিংস",
            mobileEn: "Settings",
            mobileBn: "সেটিংস",
          },
        ];

  const primarySidebarItems = navItems.filter(
    (item) => item.href !== "/dashboard/settings"
  );
  const settingsItem = navItems.find(
    (item) => item.href === "/dashboard/settings"
  );

  const mobileBottomItems =
    user.role === "CR"
      ? navItems.slice(0, 5)
      : [
          navItems[0], // Home
          navItems[1], // Faculty Routines
          navItems[2], // Calendar & Routine
          navItems[3], // Attendance & Khata AI
          navItems[navItems.length - 1], // Settings
        ];

  const initials = user.name
    .split(" ")
    .filter(
      (w) =>
        w &&
        !["Prof.", "Dr.", "Md.", "Mst.", "Mr.", "Mrs.", "Ms.", "Engr."].includes(
          w
        )
    )
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();

  const isExecutiveDashboard = pathname === "/dashboard";

  return (
    <div className="min-h-screen flex flex-col bg-background overflow-x-clip">
      {/* CURVED DEEP ROYAL NAVY HERO BACKDROP + TOP BAR */}
      <div className="relative bg-gradient-to-br from-[#0D4785] via-[#0B3D75] to-[#082E59] dark:from-[#0A2547] dark:via-[#081E3B] dark:to-[#051428] text-white overflow-hidden">
        {/* Subtle Department Corridor Background */}
        <img
          src="/images/dept/dept-balcony-corridor.jpg"
          alt=""
          aria-hidden="true"
          className="pointer-events-none select-none absolute inset-0 w-full h-full object-cover opacity-[0.14] mix-blend-luminosity"
        />
        {/* Subtle Decorative Translucent Circles (Animated 3D Depth) */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute -top-10 right-[18%] h-40 w-40 rounded-full bg-white/[0.06] animate-float-slow" />
          <div className="absolute top-6 right-[25%] h-20 w-20 rounded-full bg-white/[0.05] animate-float-delayed" />
          <div className="absolute -top-14 -right-10 h-52 w-52 rounded-full bg-[#38BDF8]/[0.07] animate-float-slow" />
          {/* Gentle Curved Bottom-Right Accent Sweep */}
          <svg
            viewBox="0 0 1440 70"
            preserveAspectRatio="none"
            className="absolute bottom-0 left-0 w-full h-9 sm:h-12 text-background fill-current"
          >
            <path d="M0,48 C340,72 1120,72 1440,8 L1440,70 L0,70 Z" />
          </svg>
        </div>

        {/* Sticky Top Navigation Bar (64px) — ZERO Language or Dark Mode Toggle */}
        <header className="relative z-30 h-16 max-w-[1440px] mx-auto w-full px-3 sm:px-6 lg:px-8 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <button
              type="button"
              className="lg:hidden p-2 rounded-lg text-white/90 hover:bg-white/15 transition-colors shrink-0"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle Menu"
            >
              {mobileMenuOpen ? (
                <X className="h-5 w-5" />
              ) : (
                <Menu className="h-5 w-5" />
              )}
            </button>

            <Link
              href={user.role === "CR" ? "/dashboard/cr" : "/dashboard"}
              className="flex items-center gap-2.5 sm:gap-3 min-w-0"
            >
              <div className="h-9 w-9 rounded-full bg-white p-1 flex items-center justify-center shrink-0 shadow-sm">
                <img
                  src="/logo.png"
                  alt="University of Rajshahi PESS Crest"
                  className="h-7 w-7 object-contain"
                />
              </div>
              <div className="min-w-0">
                <span className="font-bold text-[17px] tracking-tight text-white whitespace-nowrap block">
                  DeptSync RU
                </span>
                <p className="text-[11px] text-white/70 truncate hidden md:block leading-tight">
                  Physical Education &amp; Sports Science · University of Rajshahi
                </p>
              </div>
            </Link>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {/* Pure 1-Click Direct Native PWA Install Button (Desktop/Tablet header; mobile drawer also has it so brand never crushes on 390px) */}
            <InstallPwaButton
              variant="outline"
              size="sm"
              className="hidden sm:inline-flex bg-white/15 hover:bg-white/25 text-white border-white/25 hover:text-white h-9"
            />

            {(user.role === "TEACHER" || user.role === "ADMIN") && (
              <Button
                asChild
                size="sm"
                className="hidden md:inline-flex bg-white/15 hover:bg-white/25 text-white border border-white/20 rounded-lg px-3 h-9 shadow-none"
              >
                <Link href="/dashboard/import">
                  <Upload className="h-3.5 w-3.5" />
                  <span>{t("Add / AI Upload", "রুটিন আপলোড")}</span>
                </Link>
              </Button>
            )}

            {/* Calendar Quick Shortcut Icon (desktop/tablet; mobile already has Routine tab in bottom bar) */}
            <Link
              href="/dashboard/routine"
              className="hidden sm:inline-flex p-2 rounded-lg text-white/90 hover:bg-white/15 hover:text-white transition-colors"
              aria-label="Weekly Calendar & Routine"
              title="Weekly Calendar & Routine"
            >
              <CalendarDays className="h-[19px] w-[19px]" />
            </Link>

            {/* Quick Mobile Sign Out Icon (always visible on phones) */}
            <button
              type="button"
              onClick={handleLogout}
              className="lg:hidden inline-flex items-center justify-center h-9 w-9 rounded-lg bg-white/10 text-white hover:bg-red-500/40 transition-colors shrink-0"
              aria-label="Sign Out"
              title={t("Sign Out", "লগআউট")}
            >
              <LogOut className="h-[18px] w-[18px]" />
            </button>

            {/* Notification Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                className="relative p-2 rounded-lg text-white/90 hover:bg-white/15 hover:text-white transition-colors"
                aria-label="Notifications"
              >
                <Bell className="h-[19px] w-[19px]" />
                {unreadCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 flex h-2 w-2 rounded-full bg-[#F45B7A] ring-2 ring-[#0D4785]" />
                )}
              </button>

              {notifOpen && (
                <div className="fixed left-3 right-3 top-[4.25rem] sm:absolute sm:left-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-96 max-h-[75vh] overflow-y-auto rounded-xl border bg-card text-foreground floating-card z-50 p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between pb-2.5 border-b">
                    <span className="font-semibold text-sm">
                      {t("Notifications", "নোটিফিকেশন")} ({unreadCount})
                    </span>
                    <div className="flex items-center gap-2">
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={markAllRead}
                          className="text-xs font-medium text-primary hover:underline inline-flex items-center gap-1"
                        >
                          <CheckCheck className="h-3.5 w-3.5" />
                          Mark all read
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setNotifOpen(false)}
                        className="text-muted-foreground hover:text-foreground"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {notifications.length === 0 ? (
                    <p className="text-xs text-muted-foreground text-center py-6">
                      No notifications yet.
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      {notifications.map((n) => (
                        <div
                          key={n.id}
                          onClick={async () => {
                            if (!n.isRead) {
                              await fetch("/api/notifications", {
                                method: "PATCH",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({ id: n.id }),
                              });
                              setUnreadCount((c) => Math.max(0, c - 1));
                              setNotifications((prev) =>
                                prev.map((x) =>
                                  x.id === n.id ? { ...x, isRead: true } : x
                                )
                              );
                            }
                            setNotifOpen(false);
                            if (n.link) router.push(n.link);
                          }}
                          className={`cursor-pointer rounded-lg border p-3 text-xs transition ${
                            !n.isRead
                              ? "bg-secondary/70 border-primary/20"
                              : "border-transparent hover:bg-secondary/40 opacity-80"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="font-semibold leading-snug text-foreground">
                              {n.title}
                            </p>
                            {n.isUrgent && (
                              <Badge variant="warning" className="text-[9px] shrink-0">
                                URGENT
                              </Badge>
                            )}
                          </div>
                          <p className="text-muted-foreground mt-1 leading-relaxed">
                            {n.body}
                          </p>
                          <p className="text-[10px] text-muted-foreground mt-1.5 tabular-nums">
                            {new Date(n.createdAt).toLocaleString("en-BD", {
                              dateStyle: "medium",
                              timeStyle: "short",
                            })}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* White Outlined Profile Avatar Pill (Screenshot Style) */}
            <Link
              href="/dashboard/settings"
              className="flex items-center gap-2 pl-1 pr-1.5 sm:pr-2.5 py-1 rounded-full hover:bg-white/15 transition-colors"
            >
              <div className="h-8 w-8 rounded-full border-2 border-white/80 bg-white/15 text-white text-xs font-bold flex items-center justify-center shrink-0">
                {initials || "RU"}
              </div>
              <div className="hidden md:block text-left leading-tight">
                <p className="text-xs font-semibold text-white max-w-[140px] truncate">
                  {user.name}
                </p>
                <p className="text-[10px] text-white/75 truncate">
                  {user.role === "CR"
                    ? user.batchName || "Batch CR"
                    : user.role === "STUDENT"
                    ? user.batchName || "Student Portal"
                    : isExternalTeacher
                    ? `Guest · ${user.homeDepartment || "External Dept"}`
                    : user.designation || user.role}
                </p>
              </div>
              <ChevronDown className="hidden md:block h-3.5 w-3.5 text-white/75" />
            </Link>
          </div>
        </header>

        {/* Backdrop Extension Height so Floating Cards Overlap Gracefully */}
        <div className="h-24 sm:h-32" />
      </div>

      {/* FLOATING WORKSPACE CONTAINER OVERLAPPING CURVED NAVY BANNER */}
      <div className="relative z-10 flex-1 max-w-[1440px] mx-auto w-full px-3 sm:px-6 lg:px-8 -mt-20 sm:-mt-28 pb-24 lg:pb-10 flex gap-6 items-start">
        {/* Floating White Left Sidebar Card */}
        <aside className="hidden lg:flex w-64 shrink-0 flex-col justify-between rounded-2xl bg-card border border-border/70 floating-card py-5 px-3.5 sticky top-6 min-h-[calc(100vh-8rem)]">
          <div className="space-y-4">
            <div className="px-3 pb-3.5 border-b border-border/70">
              <p className="text-[10px] font-bold uppercase tracking-[0.09em] text-[#0D4785] dark:text-primary">
                Dept. of PESS · RU
              </p>
              <p className="text-[13px] font-semibold text-foreground mt-0.5 leading-snug">
                Physical Education &amp; Sports Science
              </p>
              <div className="flex items-center gap-1.5 mt-1.5">
                <span className="h-2 w-2 rounded-full bg-[#22A06B]" />
                <span className="text-[11px] font-medium text-muted-foreground">
                  Academic Session 2026
                </span>
              </div>
            </div>

            <nav className="space-y-1">
              {primarySidebarItems.map((item) => {
                const Icon = item.icon;
                const active =
                  item.href === "/dashboard"
                    ? pathname === "/dashboard"
                    : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13px] transition-all ${
                      active
                        ? "bg-[#EBF3FC] dark:bg-primary/15 text-[#0D4785] dark:text-primary font-bold shadow-[inset_3px_0_0_#0D4785] dark:shadow-[inset_3px_0_0_hsl(var(--primary))]"
                        : "text-foreground/75 hover:bg-secondary/70 hover:text-foreground font-medium"
                    }`}
                  >
                    <Icon
                      className={`h-[17px] w-[17px] shrink-0 ${
                        active
                          ? "text-[#0D4785] dark:text-primary"
                          : "text-muted-foreground"
                      }`}
                    />
                    <span className="truncate">{t(item.en, item.bn)}</span>
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="pt-4 mt-6 border-t border-border/70 space-y-1">
            {settingsItem && (
              <Link
                href={settingsItem.href}
                className={`flex items-center gap-3 px-3 py-2 rounded-xl text-[13px] transition-all ${
                  pathname.startsWith(settingsItem.href)
                    ? "bg-[#EBF3FC] dark:bg-primary/15 text-[#0D4785] dark:text-primary font-bold"
                    : "text-foreground/75 hover:bg-secondary/70 hover:text-foreground font-medium"
                }`}
              >
                <Settings className="h-[16px] w-[16px] shrink-0 text-muted-foreground" />
                <span>{t(settingsItem.en, settingsItem.bn)}</span>
              </Link>
            )}
            <button
              type="button"
              onClick={handleLogout}
              className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-[13px] font-medium text-muted-foreground hover:bg-red-50 dark:hover:bg-red-950/30 hover:text-destructive transition-colors"
            >
              <LogOut className="h-[16px] w-[16px] shrink-0" />
              <span>{t("Sign Out", "লগআউট")}</span>
            </button>
          </div>
        </aside>

        {/* Main Floating Workspace Canvas */}
        <main key={pathname} className="flex-1 min-w-0 w-full animate-workspace-enter">
          {isExecutiveDashboard ? (
            children
          ) : (
            <div className="bg-card rounded-2xl border border-border/70 floating-card p-4 sm:p-6 lg:p-7 min-w-0">
              {children}
            </div>
          )}
        </main>
      </div>

      {/* Mobile Drawer — Rendered at ROOT level with z-[9999] so header & bottom bar NEVER cover it */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-[9999] lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-[1px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 w-72 max-w-[85vw] bg-card h-[100dvh] flex flex-col shadow-2xl overflow-hidden">
            {/* Fixed Drawer Header */}
            <div className="shrink-0 p-4 pb-3 border-b flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="h-8 w-8 rounded-full bg-[#EBF3FC] p-1 flex items-center justify-center">
                  <img
                    src="/logo.png"
                    alt="Logo"
                    className="h-6 w-6 object-contain"
                  />
                </div>
                <div>
                  <p className="font-bold text-sm text-foreground">
                    DeptSync RU
                  </p>
                  <p className="text-[10px] text-muted-foreground">
                    Dept. of PESS, RU
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 rounded-lg hover:bg-muted"
                aria-label="Close menu"
              >
                <X className="h-5 w-5 text-muted-foreground" />
              </button>
            </div>

            {/* Scrollable Middle Area */}
            <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4">
              <InstallPwaButton className="w-full" />

              <nav className="space-y-1">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const active =
                    item.href === "/dashboard"
                      ? pathname === "/dashboard"
                      : pathname.startsWith(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileMenuOpen(false)}
                      className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm ${
                        active
                          ? "bg-[#EBF3FC] dark:bg-primary/15 text-[#0D4785] dark:text-primary font-bold"
                          : "text-muted-foreground hover:bg-secondary/50 hover:text-foreground"
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span>{t(item.en, item.bn)}</span>
                    </Link>
                  );
                })}
              </nav>
            </div>

            {/* ALWAYS-VISIBLE Pinned Footer with Sign Out */}
            <div className="shrink-0 p-4 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] border-t bg-card space-y-2.5 shadow-[0_-4px_12px_rgba(0,0,0,0.06)]">
              <div>
                <p className="text-xs font-semibold text-foreground truncate">
                  {user.name}
                </p>
                <p className="text-[11px] text-muted-foreground tabular-nums">
                  {user.phone}
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                className="w-full h-10 border-red-300 bg-red-50 text-red-700 hover:bg-red-100 hover:text-red-800 font-bold"
                onClick={handleLogout}
              >
                <LogOut className="h-4 w-4" />
                {t("Sign Out / লগআউট", "লগআউট (Sign Out)")}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile Bottom Bar */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 border-t border-border/80 bg-card/95 backdrop-blur-md px-1 py-1.5 grid grid-cols-5 gap-0.5 shadow-[0_-4px_16px_rgba(13,71,133,0.06)]">
        {mobileBottomItems.map((item) => {
          const Icon = item.icon;
          const active =
            item.href === "/dashboard"
              ? pathname === "/dashboard"
              : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center justify-center py-1 px-1 rounded-lg text-[10px] transition ${
                active
                  ? "text-[#0D4785] dark:text-primary font-bold bg-[#EBF3FC] dark:bg-primary/15"
                  : "text-muted-foreground font-medium"
              }`}
            >
              <Icon className="h-4 w-4 mb-0.5" />
              <span className="truncate max-w-full">
                {t(item.mobileEn, item.mobileBn)}
              </span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
