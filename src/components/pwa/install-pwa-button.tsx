"use client";

import React from "react";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLanguage, usePwa } from "@/components/providers/app-providers";

/**
 * Pure 1-Click Native Web App Install Button.
 * Only appears when the browser provides a direct 1-click install prompt
 * (`beforeinstallprompt`) — clicking immediately downloads/installs the PWA
 * with ZERO manual "Tap Share / Add to Home Screen" dialog!
 */
export function InstallPwaButton({
  variant = "default",
  size = "sm",
  className = "",
}: {
  variant?: "default" | "outline" | "teal" | "secondary";
  size?: "default" | "sm" | "lg";
  className?: string;
}) {
  const { isStandalone, canNativePrompt, triggerInstall } = usePwa();
  const { t } = useLanguage();

  if (isStandalone || !canNativePrompt) return null;

  return (
    <Button
      type="button"
      variant={variant}
      size={size}
      onClick={() => triggerInstall()}
      className={className}
    >
      <Download className="h-4 w-4" />
      <span>{t("Install App", "অ্যাপ ডাউনলোড")}</span>
    </Button>
  );
}
