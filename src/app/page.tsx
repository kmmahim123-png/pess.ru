"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  BellRing,
  BookOpen,
  CalendarClock,
  Camera,
  CheckCircle2,
  Shield,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { InstallPwaButton } from "@/components/pwa/install-pwa-button";

export default function LandingPage() {
  const pillars = [
    {
      icon: CalendarClock,
      title: "Visual Today Timeline & Free Rooms",
      desc: "Proportional 08:00–17:00 schedule chart with a live time indicator, zero-conflict free room search, and 1-click reschedule.",
    },
    {
      icon: Camera,
      title: "Camera Paper Khata AI Scanner",
      desc: "Snap a photo of your handwritten attendance khata — AI extracts monthly P/A ticks and calculates Collegiate (>=75%) marks automatically.",
    },
    {
      icon: Sparkles,
      title: "AI Routine & Syllabus Importer",
      desc: "Upload a screenshot or PDF of the department routine or guard duty roster — AI summarizes and loads your week in seconds.",
    },
    {
      icon: BookOpen,
      title: "Slide Hub with Auto-PDF & Reuse",
      desc: "Upload PowerPoint or Word lectures for automatic PDF conversion and 1-click reuse across upcoming academic sessions.",
    },
    {
      icon: Shield,
      title: "Exam Guard, Duties & Thesis Tracker",
      desc: "Unified faculty calendar for invigilation rooms, question moderation committees, script deadlines, and M.S. research supervisees.",
    },
    {
      icon: BellRing,
      title: "Dedicated CR Portal & BulkSMSBD",
      desc: "Instant push alerts, optional urgent SMS to Batch CRs, 1-click 'Confirmed & Informed Batch' receipts, and official course messaging.",
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      {/* Ultra-Clean Header (NO Dark Mode Toggle, NO Language Toggle, NO Manual Install Banner) */}
      <header className="sticky top-0 z-30 h-16 border-b border-border/80 bg-card/95 backdrop-blur-md ambient-shadow">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-full flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-9 w-9 rounded-full bg-white border border-border p-1 flex items-center justify-center shrink-0">
              <img
                src="/logo.png"
                alt="University of Rajshahi PESS Crest"
                className="h-7 w-7 object-contain"
              />
            </div>
            <div className="min-w-0">
              <span className="font-bold text-[17px] tracking-tight text-foreground block leading-none">
                DeptSync RU
              </span>
              <span className="text-[11px] text-muted-foreground hidden sm:block mt-0.5">
                Physical Education &amp; Sports Science · University of Rajshahi
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {/* Pure 1-click native PWA install button (appears automatically on Chrome/Edge) */}
            <InstallPwaButton variant="outline" size="sm" />
            <Button
              asChild
              variant="outline"
              size="sm"
              className="hidden sm:inline-flex"
            >
              <Link href="/register">Register</Link>
            </Button>
            <Button
              asChild
              size="sm"
              className="bg-[#0B2239] hover:bg-[#133252] text-white px-4"
            >
              <Link href="/login">Sign In</Link>
            </Button>
          </div>
        </div>
      </header>

      {/* Editorial Hero */}
      <main className="flex-1">
        <section className="border-b border-border/70 py-14 sm:py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3.5 py-1.5 text-xs font-medium text-muted-foreground ambient-shadow">
                <span className="h-2 w-2 rounded-full bg-[#137A55]" />
                <span>
                  University of Rajshahi · Departmental Academic Suite
                </span>
              </div>

              <h1 className="text-3xl sm:text-4xl lg:text-[46px] font-semibold tracking-tight leading-[1.12] text-foreground">
                Calm, executive academic coordination for{" "}
                <span className="text-[#0B2239] dark:text-primary underline decoration-[#C47F17]/50 decoration-2 underline-offset-4">
                  Dept. of PESS, RU
                </span>
              </h1>

              <p className="text-base text-muted-foreground max-w-xl leading-relaxed">
                A quiet, precision-engineered workspace for Rajshahi University
                faculty and Batch CRs — visual daily class timelines, AI routine
                summarization, paper attendance khata scanning, and official
                Collegiate compliance exports.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Button
                  asChild
                  size="lg"
                  className="bg-[#0B2239] hover:bg-[#133252] text-white px-6"
                >
                  <Link href="/login">
                    Open Faculty / CR Portal
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
                <Button asChild variant="outline" size="lg">
                  <Link href="/register">Register via Mobile OTP</Link>
                </Button>
                <InstallPwaButton size="lg" variant="secondary" />
              </div>

              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-[#137A55]" />
                  Sun–Thu RU Routine
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-[#137A55]" />
                  Paper Khata AI OCR
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-[#137A55]" />
                  Collegiate (&ge;75%) PDF &amp; Excel
                </span>
              </div>
            </div>

            {/* Executive Institutional Preview Card */}
            <div className="lg:col-span-5">
              <div className="bg-card border border-border rounded-2xl overflow-hidden ambient-shadow">
                <div className="bg-[#0B2239] text-white px-6 py-7 flex flex-col items-center text-center">
                  <div className="h-24 w-24 rounded-2xl bg-white p-2 shadow-md mb-4 flex items-center justify-center">
                    <img
                      src="/logo.png"
                      alt="Department of Physical Education & Sports Science Crest"
                      className="h-20 w-20 object-contain"
                    />
                  </div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-300">
                    University of Rajshahi · Since 2015
                  </p>
                  <h2 className="text-lg font-semibold mt-1">
                    Physical Education &amp; Sports Science
                  </h2>
                </div>

                {/* Mini Preview of Today's Timeline & Metrics */}
                <div className="p-6 space-y-4">
                  <div className="grid grid-cols-3 gap-2.5 text-center">
                    <div className="rounded-xl bg-secondary/60 p-3">
                      <p className="text-[11px] text-muted-foreground">Today</p>
                      <p className="text-base font-semibold tabular-nums mt-0.5">
                        3 Classes
                      </p>
                    </div>
                    <div className="rounded-xl bg-[#FEF3DC]/70 p-3">
                      <p className="text-[11px] text-[#8E590B]">Guard</p>
                      <p className="text-base font-semibold text-[#8E590B] tabular-nums mt-0.5">
                        Room 301
                      </p>
                    </div>
                    <div className="rounded-xl bg-[#E6F6EE]/70 p-3">
                      <p className="text-[11px] text-[#137A55]">Syllabus</p>
                      <p className="text-base font-semibold text-[#137A55] tabular-nums mt-0.5">
                        68%
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2 text-xs">
                    <div className="rounded-lg border border-border border-l-4 border-l-[#0B2239] px-3 py-2 flex justify-between items-center">
                      <div>
                        <p className="font-semibold">PESS-3101 Biomechanics</p>
                        <p className="text-muted-foreground">Room 302 · 3rd Year</p>
                      </div>
                      <span className="font-semibold tabular-nums text-muted-foreground">
                        09:00–09:50
                      </span>
                    </div>
                    <div className="rounded-lg border border-border border-l-4 border-l-[#137A55] px-3 py-2 flex justify-between items-center">
                      <div>
                        <p className="font-semibold">PESS-1101 Foundations</p>
                        <p className="text-muted-foreground">Room 301 · 1st Year</p>
                      </div>
                      <span className="font-semibold tabular-nums text-muted-foreground">
                        10:30–11:20
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Capabilities Grid */}
        <section className="py-14 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {pillars.map((p, idx) => {
              const Icon = p.icon;
              return (
                <div
                  key={idx}
                  className="bg-card border border-border rounded-xl p-6 space-y-3 ambient-shadow"
                >
                  <div className="h-10 w-10 rounded-lg bg-secondary flex items-center justify-center text-[#0B2239] dark:text-primary">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="font-semibold text-[15px] text-foreground">
                    {p.title}
                  </h3>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {p.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      </main>

      <footer className="border-t border-border/70 py-6 px-4 text-center text-xs text-muted-foreground">
        DeptSync RU · Department of Physical Education and Sports Science ·
        University of Rajshahi, Bangladesh
      </footer>
    </div>
  );
}
