"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { ThemeProvider as NextThemesProvider } from "next-themes";
import { playNotificationChime } from "@/lib/sound";
import { AlertTriangle, Bell, CheckCircle2, Info, X } from "lucide-react";

// ============================================================================
// 1. UI Language Context (Default: English; switchable to বাংলা in Settings)
// ============================================================================
export type UiLang = "en" | "bn";

interface LanguageContextValue {
  lang: UiLang;
  setLang: (l: UiLang) => void;
  toggleLang: () => void;
  t: (en: string, bn: string) => string;
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: "en",
  setLang: () => {},
  toggleLang: () => {},
  t: (en) => en,
});

export const useLanguage = () => useContext(LanguageContext);

// ============================================================================
// 2. Refined Toast Context
// ============================================================================
export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant?: "default" | "success" | "error" | "urgent";
}

interface ToastContextValue {
  toast: (item: Omit<ToastItem, "id">) => void;
}

const ToastContext = createContext<ToastContextValue>({
  toast: () => {},
});

export const useToast = () => useContext(ToastContext);

// ============================================================================
// 3. Direct 1-Click PWA Install & Service Worker Context
//    (No manual "Tap Share / Add to Home Screen" modal!)
// ============================================================================
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

interface PwaContextValue {
  isStandalone: boolean;
  canNativePrompt: boolean;
  triggerInstall: () => Promise<boolean>;
  swRegistration: ServiceWorkerRegistration | null;
}

const PwaContext = createContext<PwaContextValue>({
  isStandalone: false,
  canNativePrompt: false,
  triggerInstall: async () => false,
  swRegistration: null,
});

export const usePwa = () => useContext(PwaContext);

export function AppProviders({ children }: { children: React.ReactNode }) {
  // Always default to English unless user explicitly chose বাংলা in Settings
  const [lang, setLangState] = useState<UiLang>("en");

  useEffect(() => {
    const saved = localStorage.getItem("deptsync_lang");
    if (saved === "bn" || saved === "en") {
      setLangState(saved);
    }
  }, []);

  const setLang = useCallback((l: UiLang) => {
    setLangState(l);
    localStorage.setItem("deptsync_lang", l);
  }, []);

  const toggleLang = useCallback(() => {
    setLangState((prev) => {
      const next = prev === "en" ? "bn" : "en";
      localStorage.setItem("deptsync_lang", next);
      return next;
    });
  }, []);

  const t = useCallback(
    (en: string, bn: string) => (lang === "bn" ? bn : en),
    [lang]
  );

  // Toast notifications
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const toast = useCallback((item: Omit<ToastItem, "id">) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { ...item, id }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((x) => x.id !== id));
    }, item.variant === "urgent" ? 7500 : 4200);
  }, []);

  // Direct Native 1-Click PWA Install state
  const deferredPromptRef = useRef<BeforeInstallPromptEvent | null>(null);
  const [canNativePrompt, setCanNativePrompt] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);
  const [swRegistration, setSwRegistration] =
    useState<ServiceWorkerRegistration | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      Boolean((window.navigator as unknown as { standalone?: boolean }).standalone);
    setIsStandalone(standalone);

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      deferredPromptRef.current = e as BeforeInstallPromptEvent;
      setCanNativePrompt(true);
    };

    const onAppInstalled = () => {
      deferredPromptRef.current = null;
      setCanNativePrompt(false);
      setIsStandalone(true);
      toast({
        title: "DeptSync RU App Installed",
        description: "The web app has been installed directly on your device.",
        variant: "success",
      });
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onAppInstalled);

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js", { scope: "/" })
        .then((reg) => setSwRegistration(reg))
        .catch(() => {});

      const handleSwMessage = (event: MessageEvent) => {
        if (event.data?.type === "PUSH_RECEIVED") {
          const payload = event.data.payload || {};
          playNotificationChime(true);
          toast({
            title: payload.title || "DeptSync RU Alert",
            description: payload.body || "",
            variant: payload.isUrgent ? "urgent" : "default",
          });
        }
      };

      navigator.serviceWorker.addEventListener("message", handleSwMessage);
      return () => {
        window.removeEventListener("beforeinstallprompt", onBeforeInstall);
        window.removeEventListener("appinstalled", onAppInstalled);
        navigator.serviceWorker.removeEventListener("message", handleSwMessage);
      };
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onAppInstalled);
    };
  }, [toast]);

  // Pure 1-click native browser install trigger (zero manual popup)
  const triggerInstall = useCallback(async () => {
    if (!deferredPromptRef.current) return false;
    await deferredPromptRef.current.prompt();
    const choice = await deferredPromptRef.current.userChoice;
    if (choice.outcome === "accepted") {
      deferredPromptRef.current = null;
      setCanNativePrompt(false);
      return true;
    }
    return false;
  }, []);

  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="light"
      enableSystem={false}
    >
      <LanguageContext.Provider value={{ lang, setLang, toggleLang, t }}>
        <ToastContext.Provider value={{ toast }}>
          <PwaContext.Provider
            value={{
              isStandalone,
              canNativePrompt,
              triggerInstall,
              swRegistration,
            }}
          >
            {children}

            {/* Floating Swiss-Editorial Toast Stack */}
            <div className="fixed bottom-20 md:bottom-6 right-5 z-[100] flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2.5rem)] pointer-events-none">
              {toasts.map((item) => (
                <div
                  key={item.id}
                  className={`pointer-events-auto flex items-start gap-3 rounded-xl border px-4 py-3.5 ambient-shadow backdrop-blur-md transition-all ${
                    item.variant === "error"
                      ? "bg-red-50/95 border-red-200 text-red-950 dark:bg-red-950/95 dark:border-red-800 dark:text-red-100"
                      : item.variant === "success"
                      ? "bg-emerald-50/95 border-emerald-200 text-emerald-950 dark:bg-emerald-950/95 dark:border-emerald-800 dark:text-emerald-100"
                      : item.variant === "urgent"
                      ? "bg-[#0B2239] border-[#1f3b5c] text-white"
                      : "bg-card/95 border-border text-card-foreground"
                  }`}
                >
                  <div className="mt-0.5 shrink-0">
                    {item.variant === "error" ? (
                      <AlertTriangle className="h-4 w-4 text-red-600" />
                    ) : item.variant === "success" ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    ) : item.variant === "urgent" ? (
                      <Bell className="h-4 w-4 text-amber-400 animate-bounce" />
                    ) : (
                      <Info className="h-4 w-4 text-primary" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[13px] font-semibold leading-tight">
                      {item.title}
                    </p>
                    {item.description && (
                      <p className="mt-1 text-xs opacity-85 leading-relaxed">
                        {item.description}
                      </p>
                    )}
                  </div>
                  <button
                    onClick={() =>
                      setToasts((prev) => prev.filter((x) => x.id !== item.id))
                    }
                    className="opacity-55 hover:opacity-100"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </PwaContext.Provider>
        </ToastContext.Provider>
      </LanguageContext.Provider>
    </NextThemesProvider>
  );
}
