"use client";

import React from "react";
import { Phone } from "lucide-react";

export interface CrContact {
  id: string;
  name: string;
  phone: string;
}

export function normalizeBdCallNumber(phone: string): string {
  const digits = String(phone || "").replace(/\D/g, "");
  if (digits.startsWith("8801") && digits.length === 13) {
    return `0${digits.slice(3)}`;
  }
  if (digits.startsWith("1") && digits.length === 10) {
    return `0${digits}`;
  }
  return digits;
}

export function normalizeBdWhatsAppNumber(phone: string): string {
  const digits = String(phone || "").replace(/\D/g, "");
  if (digits.startsWith("8801") && digits.length === 13) return digits;
  if (digits.startsWith("01") && digits.length === 11) return `88${digits}`;
  if (digits.startsWith("1") && digits.length === 10) return `880${digits}`;
  return digits;
}

export function buildWhatsAppUrl(phone: string, text?: string): string {
  const waNum = normalizeBdWhatsAppNumber(phone);
  if (!text) return `https://wa.me/${waNum}`;
  return `https://wa.me/${waNum}?text=${encodeURIComponent(text)}`;
}

export function WhatsAppIcon({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path d="M20.52 3.48A11.82 11.82 0 0 0 12.06 0C5.47 0 .11 5.36.11 11.95c0 2.1.55 4.16 1.59 5.97L0 24l6.25-1.64a11.9 11.9 0 0 0 5.81 1.48h.01c6.59 0 11.95-5.36 11.95-11.95 0-3.19-1.24-6.19-3.5-8.41ZM12.07 21.82h-.01a9.89 9.89 0 0 1-5.04-1.38l-.36-.21-3.71.97.99-3.62-.24-.37a9.88 9.88 0 0 1-1.52-5.26c0-5.46 4.44-9.9 9.9-9.9 2.64 0 5.13 1.03 7 2.9a9.82 9.82 0 0 1 2.9 7c0 5.46-4.44 9.87-9.91 9.87Zm5.43-7.41c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.07-.15-.67-1.61-.92-2.21-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.88 1.22 3.08.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.63.71.23 1.36.2 1.87.12.57-.09 1.76-.72 2.01-1.41.25-.69.25-1.29.17-1.41-.07-.12-.27-.2-.57-.35Z" />
    </svg>
  );
}

/**
 * Renders 1st: Direct Normal Call (tel:) and 2nd: Direct WhatsApp Chat (wa.me)
 * dynamically bound to the Batch's current verified CR phone number(s).
 */
export function CrContactButtons({
  crs,
  whatsappMessage,
  variant = "pill",
  showInfo = false,
}: {
  crs?: CrContact[];
  whatsappMessage?: string;
  variant?: "pill" | "icon" | "micro";
  showInfo?: boolean;
}) {
  if (!crs || crs.length === 0) {
    if (!showInfo) return null;
    return (
      <span className="text-[11px] text-muted-foreground italic">
        No CR assigned
      </span>
    );
  }

  const primary = crs[0];
  const callNum = normalizeBdCallNumber(primary.phone);
  const waHref = buildWhatsAppUrl(primary.phone, whatsappMessage);
  const extraCount = crs.length - 1;

  if (variant === "micro") {
    return (
      <div className="inline-flex items-center gap-1 shrink-0">
        {/* 1st: Normal Phone Call */}
        <a
          href={`tel:${callNum}`}
          onClick={(e) => e.stopPropagation()}
          className="inline-flex items-center justify-center p-1 rounded bg-[#EBF3FC] text-[#0D4785] hover:bg-[#0D4785] hover:text-white dark:bg-sky-950/60 dark:text-sky-300 transition"
          title={`Call CR: ${primary.name} (${callNum})`}
        >
          <Phone className="h-2.5 w-2.5" />
        </a>
        {/* 2nd: WhatsApp Chat */}
        <a
          href={waHref}
          target="_blank"
          rel="noreferrer"
          onClick={(e) => e.stopPropagation()}
          className="inline-flex items-center justify-center p-1 rounded bg-[#E6F6EE] text-[#137A55] hover:bg-[#25D366] hover:text-white dark:bg-emerald-950/60 dark:text-emerald-300 transition"
          title={`WhatsApp CR: ${primary.name} (${callNum})`}
        >
          <WhatsAppIcon className="h-2.5 w-2.5" />
        </a>
      </div>
    );
  }

  if (variant === "icon") {
    return (
      <div className="inline-flex items-center gap-1.5">
        {showInfo && (
          <div className="min-w-0 mr-1">
            <p className="text-xs font-semibold text-foreground truncate max-w-[130px]">
              {primary.name}
              {extraCount > 0 ? ` +${extraCount}` : ""}
            </p>
            <p className="text-[11px] font-mono text-muted-foreground">
              {callNum}
            </p>
          </div>
        )}
        {/* 1st: Normal Phone Call */}
        <a
          href={`tel:${callNum}`}
          className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#EBF3FC] hover:bg-[#0D4785] text-[#0D4785] hover:text-white dark:bg-sky-950/60 dark:text-sky-300 dark:hover:bg-sky-600 dark:hover:text-white text-[11px] font-bold transition whitespace-nowrap"
          title={`Normal Call CR: ${primary.name} (${callNum})`}
        >
          <Phone className="h-3 w-3 shrink-0" />
          Call
        </a>
        {/* 2nd: WhatsApp Chat */}
        <a
          href={waHref}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#E6F6EE] hover:bg-[#25D366] text-[#137A55] hover:text-white dark:bg-emerald-950/60 dark:text-emerald-300 dark:hover:bg-[#25D366] dark:hover:text-white text-[11px] font-bold transition whitespace-nowrap"
          title={`WhatsApp CR: ${primary.name} (${callNum})`}
        >
          <WhatsAppIcon className="h-3 w-3 shrink-0" />
          WhatsApp
        </a>
      </div>
    );
  }

  // Default "pill" variant (ideal for Calendar cards & expanded rows)
  return (
    <div className="inline-flex flex-wrap items-center gap-1.5">
      {showInfo && (
        <span className="text-[11px] text-muted-foreground font-medium truncate max-w-[190px]">
          CR: <strong className="text-foreground">{primary.name}</strong>{" "}
          <span className="font-mono">({callNum})</span>
          {extraCount > 0 ? ` +${extraCount}` : ""}
        </span>
      )}
      {/* 1st: Normal Phone Call */}
      <a
        href={`tel:${callNum}`}
        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#EBF3FC] hover:bg-[#0D4785] text-[#0D4785] hover:text-white dark:bg-sky-950/60 dark:text-sky-300 dark:hover:bg-sky-600 dark:hover:text-white text-[11px] font-bold transition whitespace-nowrap"
        title={`Call CR: ${primary.name} (${callNum})`}
      >
        <Phone className="h-3 w-3 shrink-0" />
        Call CR
      </a>
      {/* 2nd: WhatsApp Chat */}
      <a
        href={waHref}
        target="_blank"
        rel="noreferrer"
        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#E6F6EE] hover:bg-[#25D366] text-[#137A55] hover:text-white dark:bg-emerald-950/60 dark:text-emerald-300 dark:hover:bg-[#25D366] dark:hover:text-white text-[11px] font-bold transition whitespace-nowrap"
        title={`WhatsApp CR: ${primary.name} (${callNum})`}
      >
        <WhatsAppIcon className="h-3 w-3 shrink-0" />
        WhatsApp
      </a>
    </div>
  );
}
