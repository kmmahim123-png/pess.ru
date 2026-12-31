"use client";

import React, { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import {
  BellRing,
  CheckCircle2,
  Clock,
  Download,
  KeyRound,
  Languages,
  Loader2,
  LogOut,
  Moon,
  Save,
  Smartphone,
  Sun,
  Volume2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  useLanguage,
  usePwa,
  useToast,
} from "@/components/providers/app-providers";
import { playNotificationChime, urlBase64ToUint8Array } from "@/lib/sound";

export default function SettingsAndPushTestPage() {
  const { theme, setTheme } = useTheme();
  const { t, lang, setLang } = useLanguage();
  const { toast } = useToast();
  const { swRegistration, isStandalone, canNativePrompt, triggerInstall } =
    usePwa();

  const [mounted, setMounted] = useState(false);
  const [name, setName] = useState("");
  const [designation, setDesignation] = useState("");
  const [role, setRole] = useState("");
  const [phone, setPhone] = useState("");
  const [reminderMinutes, setReminderMinutes] = useState(20);
  const [savingReminder, setSavingReminder] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);

  const [vapidPublicKey, setVapidPublicKey] = useState("");
  const [isPushSubscribed, setIsPushSubscribed] = useState(false);
  const [subCount, setSubCount] = useState(0);
  const [pushBusy, setPushBusy] = useState(false);
  const [testingPush, setTestingPush] = useState(false);

  useEffect(() => {
    Promise.all([fetch("/api/auth/me"), fetch("/api/push/subscribe")])
      .then(async ([meRes, pushRes]) => {
        const meJson = await meRes.json();
        const pushJson = await pushRes.json();
        if (meJson.ok && meJson.user) {
          setName(meJson.user.name);
          setDesignation(meJson.user.designation || "");
          setRole(meJson.user.role);
          setPhone(meJson.user.phone);
          setReminderMinutes(meJson.user.reminderMinutes || 20);
        }
        if (pushJson.ok) {
          setVapidPublicKey(pushJson.vapidPublicKey || "");
          setIsPushSubscribed(Boolean(pushJson.subscribed));
          setSubCount(pushJson.count || 0);
        }
      })
      .catch(() => {});
  }, []);

  async function handleEnableWebPush() {
    if (typeof window === "undefined" || !("Notification" in window)) {
      toast({
        title: "Notifications Not Supported",
        description: "This browser does not support Web Notifications.",
        variant: "error",
      });
      return;
    }

    setPushBusy(true);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        toast({
          title: "Permission Denied",
          description: "Allow notifications in your browser settings.",
          variant: "error",
        });
        setPushBusy(false);
        return;
      }

      const reg = swRegistration || (await navigator.serviceWorker.ready);
      if (vapidPublicKey && "pushManager" in reg) {
        const sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(
            vapidPublicKey
          ) as BufferSource,
        });

        const subJson = sub.toJSON();
        const res = await fetch("/api/push/subscribe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            endpoint: subJson.endpoint,
            keys: subJson.keys,
            deviceType: /Mobi|Android|iPhone/i.test(navigator.userAgent)
              ? "mobile"
              : "desktop",
          }),
        });

        if (res.ok) {
          setIsPushSubscribed(true);
          setSubCount((c) => c + 1);
          playNotificationChime(true);
          toast({
            title: "Background Web Push Enabled",
            description: "You will receive alerts even when the browser is closed.",
            variant: "success",
          });
        } else {
          const errData = await res.json().catch(() => ({}));
          toast({
            title: "Push Subscription Failed",
            description: errData.error || "Could not save push subscription.",
            variant: "error",
          });
        }
      }
    } catch (err) {
      toast({
        title: "Web Push Error",
        description:
          err instanceof Error
            ? err.message
            : "Could not enable background push on this browser.",
        variant: "error",
      });
    } finally {
      setPushBusy(false);
    }
  }

  async function handleSaveReminderMinutes(mins: number) {
    const prev = reminderMinutes;
    setReminderMinutes(mins);
    setSavingReminder(true);
    try {
      const res = await fetch("/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reminderMinutes: mins }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        setReminderMinutes(prev);
        toast({
          title: "Could Not Update Reminder",
          description: data.error || "Please try again.",
          variant: "error",
        });
        return;
      }
      toast({
        title: `Reminder set to ${mins} minutes before class`,
        variant: "success",
      });
    } catch {
      setReminderMinutes(prev);
      toast({
        title: "Network Error",
        description: "Unable to save reminder lead time.",
        variant: "error",
      });
    } finally {
      setSavingReminder(false);
    }
  }

  async function handleDisableWebPush() {
    setPushBusy(true);
    try {
      if (swRegistration && "pushManager" in swRegistration) {
        const sub = await swRegistration.pushManager.getSubscription();
        if (sub) await sub.unsubscribe();
      }
      await fetch("/api/push/subscribe", { method: "DELETE" });
      setIsPushSubscribed(false);
      setSubCount(0);
      toast({ title: "Push Notifications Disabled" });
    } catch {
      toast({
        title: "Error",
        description: "Could not disable push notifications right now.",
        variant: "error",
      });
    } finally {
      setPushBusy(false);
    }
  }

  async function handleTestNotification() {
    setTestingPush(true);
    try {
      await playNotificationChime(true);

      if (typeof window !== "undefined" && "Notification" in window) {
        if (Notification.permission === "default") {
          await Notification.requestPermission();
        }
        if (Notification.permission === "granted" && !isPushSubscribed) {
          const reg =
            swRegistration || (await navigator.serviceWorker.getRegistration());
          if (reg) {
            reg.showNotification("DeptSync RU — Sound & Vibration Verified", {
              body: "Notification chime & custom vibration pattern active.",
              icon: "/icons/icon-192x192.png",
            });
          }
        }
      }

      const res = await fetch("/api/push/test", { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast({
          title: "Test Notification Failed",
          description: data.error || "Could not dispatch test push.",
          variant: "error",
        });
        return;
      }

      toast({
        title: "Test Notification Dispatched",
        description:
          data.pushSent > 0
            ? `Delivered via Web Push to ${data.pushSent} device(s) + Chime & Vibration.`
            : "Sound chime & vibration verified! Enable Web Push above for background delivery.",
        variant: "urgent",
      });
    } catch {
      toast({
        title: "Network Error",
        description: "Unable to dispatch test notification right now.",
        variant: "error",
      });
    } finally {
      setTestingPush(false);
    }
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await fetch("/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          designation,
          reminderMinutes,
          ...(newPassword ? { currentPassword, newPassword } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        toast({
          title: "Update Failed",
          description: data.error || "Check your inputs",
          variant: "error",
        });
        setSavingProfile(false);
        return;
      }

      setCurrentPassword("");
      setNewPassword("");
      toast({ title: "Preferences & Profile Saved", variant: "success" });
    } catch {
      toast({
        title: "Network Error",
        description: "Unable to save profile right now.",
        variant: "error",
      });
    } finally {
      setSavingProfile(false);
    }
  }

  const isDarkTheme = mounted && theme === "dark";

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl sm:text-[28px] font-semibold tracking-tight">
          {t("Settings & Preferences", "সেটিংস ও প্রেফারেন্স")}
        </h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          Manage appearance, language, app installation, push notifications, and
          profile
        </p>
      </div>

      {/* 1. APPEARANCE (LIGHT / DARK) & LANGUAGE (ENGLISH / বাংলা) — HOUSED CLEANLY IN SETTINGS */}
      <div className="grid sm:grid-cols-2 gap-4">
        <Card className="ambient-shadow">
          <CardContent className="p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Sun className="h-4 w-4 text-primary" />
              <p className="font-semibold text-sm">
                {t("Appearance Theme", "অ্যাপিয়ারেন্স থিম")}
              </p>
            </div>
            <p className="text-xs text-muted-foreground">
              Default is Light Mode for high-contrast daytime readability.
            </p>
            <div className="flex gap-2 pt-1">
              <Button
                size="sm"
                variant={!isDarkTheme ? "default" : "outline"}
                className={
                  !isDarkTheme
                    ? "bg-[#0B2239] text-white dark:bg-primary dark:text-primary-foreground"
                    : ""
                }
                onClick={() => setTheme("light")}
              >
                <Sun className="h-3.5 w-3.5" /> Light Mode
              </Button>
              <Button
                size="sm"
                variant={isDarkTheme ? "default" : "outline"}
                className={
                  isDarkTheme
                    ? "bg-[#0B2239] text-white dark:bg-primary dark:text-primary-foreground"
                    : ""
                }
                onClick={() => setTheme("dark")}
              >
                <Moon className="h-3.5 w-3.5" /> Dark Mode
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card className="ambient-shadow">
          <CardContent className="p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Languages className="h-4 w-4 text-primary" />
              <p className="font-semibold text-sm">
                {t("Interface Language", "ভাষা নির্বাচন")}
              </p>
            </div>
            <p className="text-xs text-muted-foreground">
              Default is English. Switch to বাংলা anytime for navigation labels.
            </p>
            <div className="flex gap-2 pt-1">
              <Button
                size="sm"
                variant={lang === "en" ? "default" : "outline"}
                className={
                  lang === "en"
                    ? "bg-[#0B2239] text-white dark:bg-primary dark:text-primary-foreground"
                    : ""
                }
                onClick={() => setLang("en")}
              >
                English (Default)
              </Button>
              <Button
                size="sm"
                variant={lang === "bn" ? "default" : "outline"}
                className={
                  lang === "bn"
                    ? "bg-[#0B2239] text-white dark:bg-primary dark:text-primary-foreground"
                    : ""
                }
                onClick={() => setLang("bn")}
              >
                বাংলা
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* 2. WEB PUSH, SOUND & VIBRATION + 1-CLICK APP INSTALL */}
      <Card className="ambient-shadow">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <BellRing className="h-5 w-5 text-[#0B2239] dark:text-primary" />
              Web Push Alerts, Sound Chime &amp; Direct App Install
            </CardTitle>
            {isPushSubscribed ? (
              <Badge variant="success" className="gap-1">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Active ({subCount} Device)
              </Badge>
            ) : (
              <Badge variant="outline">Not Subscribed</Badge>
            )}
          </div>
          <CardDescription>
            Test notification sound chime and mobile vibration, or install the
            standalone web app in one click when opened in Chrome/Edge.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            {!isPushSubscribed ? (
              <Button
                onClick={handleEnableWebPush}
                disabled={pushBusy}
                className="bg-[#0B2239] text-white dark:bg-primary dark:text-primary-foreground"
              >
                {pushBusy ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <BellRing className="h-4 w-4" />
                )}
                Enable Background Push
              </Button>
            ) : (
              <Button
                variant="outline"
                onClick={handleDisableWebPush}
                disabled={pushBusy}
              >
                Disable Web Push
              </Button>
            )}

            <Button
              variant="outline"
              onClick={handleTestNotification}
              disabled={testingPush}
            >
              {testingPush ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Volume2 className="h-4 w-4" />
              )}
              Test Notification (Sound &amp; Vibration)
            </Button>

            {canNativePrompt && !isStandalone && (
              <Button
                className="bg-[#137A55] hover:bg-[#0f6445] text-white"
                onClick={() => triggerInstall()}
              >
                <Download className="h-4 w-4" />
                Download &amp; Install Web App
              </Button>
            )}
          </div>

          {isStandalone ? (
            <p className="text-xs font-semibold text-[#137A55] flex items-center gap-1.5">
              <Smartphone className="h-4 w-4" />
              Installed as a standalone DeptSync RU App.
            </p>
          ) : !canNativePrompt ? (
            <p className="text-xs text-muted-foreground">
              Open this site directly in Chrome or Edge (HTTPS / localhost) to
              enable direct 1-click app download without manual steps.
            </p>
          ) : null}

          {(role === "TEACHER" || role === "ADMIN") && (
            <div className="pt-3 border-t border-border flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold flex items-center gap-1.5">
                  <Clock className="h-4 w-4 text-primary" />
                  Pre-Class Reminder Lead Time
                </p>
                <p className="text-xs text-muted-foreground">
                  Minutes before class starts to receive a reminder notification
                </p>
              </div>
              <div className="flex items-center gap-2">
                {[15, 20, 30].map((mins) => (
                  <Button
                    key={mins}
                    type="button"
                    size="sm"
                    disabled={savingReminder}
                    variant={reminderMinutes === mins ? "default" : "outline"}
                    className={
                      reminderMinutes === mins
                        ? "bg-[#0B2239] text-white dark:bg-primary dark:text-primary-foreground"
                        : ""
                    }
                    onClick={() => handleSaveReminderMinutes(mins)}
                  >
                    {mins} min
                  </Button>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* 3. PROFILE & PASSWORD */}
      <Card className="ambient-shadow">
        <CardHeader>
          <CardTitle className="text-base">
            Academic Profile &amp; Security ({phone})
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold uppercase text-muted-foreground">
                  Full Name
                </label>
                <Input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold uppercase text-muted-foreground">
                  Designation / CR Roll
                </label>
                <Input
                  value={designation}
                  onChange={(e) => setDesignation(e.target.value)}
                />
              </div>
            </div>

            <div className="pt-3 border-t border-border space-y-3">
              <p className="text-xs font-semibold uppercase text-muted-foreground flex items-center gap-1.5">
                <KeyRound className="h-3.5 w-3.5" /> Change Password (Optional)
              </p>
              <div className="grid sm:grid-cols-2 gap-4">
                <Input
                  type="password"
                  placeholder="Current Password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                />
                <Input
                  type="password"
                  placeholder="New Password (min 6 chars)"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
              </div>
            </div>

            <Button
              type="submit"
              disabled={savingProfile}
              className="bg-[#0B2239] text-white dark:bg-primary dark:text-primary-foreground"
            >
              {savingProfile ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              Save Preferences &amp; Profile
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Dedicated Always-Accessible Sign Out Card (Mobile + Desktop) */}
      <Card className="border-red-300/70 bg-red-50/40 dark:bg-red-950/20">
        <CardContent className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="font-bold text-sm text-foreground">
              {t("Sign Out of Account", "অ্যাকাউন্ট থেকে লগআউট করুন")}
            </p>
            <p className="text-xs text-muted-foreground">
              {name ? `${name} (${phone})` : phone}
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            className="w-full sm:w-auto border-red-400 bg-red-600 hover:bg-red-700 text-white hover:text-white font-bold gap-2"
            onClick={async () => {
              try {
                if (typeof window !== "undefined" && "caches" in window) {
                  await window.caches.delete("deptsync-ru-api-v1");
                }
              } catch {
                // ignore
              }
              await fetch("/api/auth/logout", { method: "POST" });
              window.location.href = "/login";
            }}
          >
            <LogOut className="h-4 w-4" />
            {t("Sign Out / লগআউট", "লগআউট (Sign Out)")}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
