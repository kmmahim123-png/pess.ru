"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  Award,
  BookOpen,
  Briefcase,
  Building2,
  CalendarClock,
  Camera,
  CheckCircle2,
  ChevronRight,
  FlaskConical,
  Globe2,
  GraduationCap,
  HeartPulse,
  MapPin,
  Menu,
  Microscope,
  Search,
  Shield,
  Sparkles,
  Trophy,
  Users,
  X,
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
import { InstallPwaButton } from "@/components/pwa/install-pwa-button";
import { ScrollReveal, Tilt3DCard } from "@/components/ui/motion-primitives";
import {
  BANGLADESH_CAREERS,
  GLOBAL_CAREERS,
  PART_TIME_AND_INSTRUCTORS,
  PUBLIC_FACULTY,
  PUBLIC_RESEARCH_PAPERS,
  SPORTS_SCIENCE_PILLARS,
  type PublicResearchPaper,
} from "@/data/pess-public-data";

const DISCIPLINES = [
  "All",
  "Biomechanics",
  "Exercise Physiology",
  "Sports Nutrition",
  "Athletic Care & Rehab",
  "Sports Psychology",
] as const;

export default function PessRajshahiPublicWebsite() {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [careerTab, setCareerTab] = useState<"compare" | "bangladesh" | "global">(
    "compare"
  );
  const [showExtendedFaculty, setShowExtendedFaculty] = useState(false);
  const [disciplineFilter, setDisciplineFilter] =
    useState<(typeof DISCIPLINES)[number]>("All");
  const [paperSearch, setPaperSearch] = useState("");
  const [activePaper, setActivePaper] = useState<PublicResearchPaper | null>(null);

  const filteredPapers = useMemo(() => {
    const q = paperSearch.trim().toLowerCase();
    return PUBLIC_RESEARCH_PAPERS.filter((p) => {
      if (disciplineFilter !== "All" && p.discipline !== disciplineFilter) {
        return false;
      }
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.authors.toLowerCase().includes(q) ||
        p.keywords.some((k) => k.toLowerCase().includes(q)) ||
        p.abstract.toLowerCase().includes(q)
      );
    });
  }, [disciplineFilter, paperSearch]);

  const navLinks = [
    { href: "#about", label: "Sports Science" },
    { href: "#careers", label: "Future & Careers" },
    { href: "#programs", label: "Programs" },
    { href: "#faculty", label: "Faculty" },
    { href: "#research", label: "Research Papers" },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F9FC] dark:bg-background text-foreground overflow-x-hidden">
      {/* ===================================================================== */}
      {/* 1. FROSTED GLASS INSTITUTIONAL HEADER (NO Dark/Lang toggles)          */}
      {/* ===================================================================== */}
      <header className="sticky top-0 z-40 h-16 bg-white/85 dark:bg-card/90 backdrop-blur-md border-b border-[#0B2E59]/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-full flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-3 min-w-0 group">
            <div className="h-10 w-10 rounded-lg bg-white border border-[#0B2E59]/12 p-1 shadow-xs flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:scale-105">
              <img
                src="/logo.png"
                alt="Department of Physical Education and Sports Science Crest"
                className="h-8 w-8 object-contain"
              />
            </div>
            <div className="min-w-0">
              <span className="font-bold text-[15px] sm:text-[16px] tracking-tight text-[#0B2E59] dark:text-foreground block leading-tight truncate">
                PESS · University of Rajshahi
              </span>
              <span className="text-[11px] text-muted-foreground hidden sm:block leading-tight mt-0.5">
                Physical Education &amp; Sports Science · Est. 2015
              </span>
            </div>
          </Link>

          <nav className="hidden lg:flex items-center gap-6">
            {navLinks.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="text-[13px] font-medium text-[#334155] dark:text-muted-foreground hover:text-[#0B2E59] dark:hover:text-foreground transition relative py-1 after:content-[''] after:absolute after:left-0 after:bottom-0 after:w-0 after:h-[2px] after:bg-[#C68B19] hover:after:w-full after:transition-all"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <InstallPwaButton
              variant="outline"
              size="sm"
              className="hidden sm:inline-flex border-[#0B2E59]/20 text-[#0B2E59]"
            />
            <Button
              asChild
              size="sm"
              className="bg-[#0B2E59] hover:bg-[#0D4785] text-white rounded-md px-3.5 sm:px-4 h-9 text-xs font-semibold shadow-xs"
            >
              <Link href="/login">
                Faculty &amp; CR Portal
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
            <button
              type="button"
              onClick={() => setMobileNavOpen((v) => !v)}
              className="lg:hidden p-2 rounded-md text-[#0B2E59] dark:text-foreground hover:bg-secondary"
              aria-label="Toggle Menu"
            >
              {mobileNavOpen ? (
                <X className="h-5 w-5" />
              ) : (
                <Menu className="h-5 w-5" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile Nav Drawer */}
        {mobileNavOpen && (
          <div className="lg:hidden border-b border-border bg-white/95 dark:bg-card/95 backdrop-blur-md px-4 py-3 space-y-1.5 shadow-lg">
            {navLinks.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileNavOpen(false)}
                className="block rounded-md px-3 py-2 text-sm font-medium text-foreground hover:bg-secondary"
              >
                {item.label}
              </a>
            ))}
            <div className="pt-2 border-t border-border flex items-center gap-2">
              <InstallPwaButton variant="outline" size="sm" className="flex-1" />
              <Button asChild size="sm" variant="outline" className="flex-1">
                <Link href="/register">Register via OTP</Link>
              </Button>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        {/* ===================================================================== */}
        {/* 2. PRESTIGE SPLIT HERO WITH 3D LAYERED INTERACTIVE SHOWCASE           */}
        {/* ===================================================================== */}
        <section className="relative editorial-grid-bg border-b border-[#0B2E59]/10 overflow-hidden">
          {/* Subtle architectural top-right depth wash (restrained, zero neon) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 right-0 w-[520px] h-[520px] rounded-full bg-[#0B2E59]/[0.04] blur-3xl"
          />

          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-18 lg:py-22 grid lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            {/* Left Editorial Column */}
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2.5 rounded-md border border-[#C68B19]/30 bg-[#C68B19]/[0.08] px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#8E590B] dark:text-amber-300">
                <span className="h-2 w-2 rounded-full bg-[#137A55]" />
                Est. 2015 · University of Rajshahi, Bangladesh
              </div>

              <h1 className="text-3xl sm:text-4xl lg:text-[48px] font-bold tracking-tight leading-[1.12] text-[#0B2E59] dark:text-foreground">
                The Science of Human Movement,{" "}
                <span className="relative inline-block">
                  Athletic Excellence
                  <span className="absolute left-0 right-0 bottom-1 h-[3px] bg-[#C68B19]/70 rounded-full" />
                </span>{" "}
                &amp; Public Health
              </h1>

              <p className="text-[15px] sm:text-[17px] text-[#43474F] dark:text-muted-foreground leading-relaxed max-w-2xl">
                The{" "}
                <strong className="text-foreground font-semibold">
                  Department of Physical Education and Sports Science (PESS)
                </strong>{" "}
                at the University of Rajshahi trains the next generation of
                sports scientists, exercise physiologists, biomechanists,
                university educators, and high-performance coaches through
                rigorous <strong className="text-foreground">B.Sc. (Hons)</strong>{" "}
                and <strong className="text-foreground">M.Sc.</strong> programs.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Button
                  asChild
                  size="lg"
                  className="bg-[#0B2E59] hover:bg-[#0D4785] text-white rounded-md px-6 h-11 text-sm font-semibold shadow-sm"
                >
                  <a href="#about">
                    Explore Sports Science
                    <ArrowRight className="h-4 w-4" />
                  </a>
                </Button>
                <Button
                  asChild
                  size="lg"
                  variant="outline"
                  className="border-[#0B2E59]/25 text-[#0B2E59] dark:text-foreground hover:bg-[#0B2E59]/5 rounded-md px-5 h-11 text-sm font-semibold"
                >
                  <Link href="/login">
                    Open DeptSync RU App
                    <ArrowUpRight className="h-4 w-4" />
                  </Link>
                </Button>
              </div>

              {/* Architectural Hairline Stat Strip */}
              <div className="pt-5 border-t border-[#0B2E59]/12 grid grid-cols-2 sm:grid-cols-4 gap-4 sm:gap-0 sm:divide-x sm:divide-[#0B2E59]/12">
                <div className="sm:pr-5">
                  <p className="text-xl sm:text-2xl font-bold text-[#0B2E59] dark:text-foreground tabular-nums">
                    2015
                  </p>
                  <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider mt-0.5">
                    Established
                  </p>
                </div>
                <div className="sm:px-5">
                  <p className="text-xl sm:text-2xl font-bold text-[#0B2E59] dark:text-foreground tabular-nums">
                    8 + 23
                  </p>
                  <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider mt-0.5">
                    Faculty &amp; Instructors
                  </p>
                </div>
                <div className="sm:px-5">
                  <p className="text-xl sm:text-2xl font-bold text-[#0B2E59] dark:text-foreground">
                    B.Sc. &amp; M.Sc.
                  </p>
                  <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider mt-0.5">
                    Honors &amp; Master&apos;s
                  </p>
                </div>
                <div className="sm:pl-5">
                  <p className="text-xl sm:text-2xl font-bold text-[#137A55] dark:text-emerald-400">
                    41+
                  </p>
                  <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider mt-0.5">
                    Active Courses &amp; Labs
                  </p>
                </div>
              </div>
            </div>

            {/* Right Interactive 3D Layered Academic Showcase */}
            <div className="lg:col-span-5 relative">
              {/* Subtle floating background layer */}
              <div
                aria-hidden="true"
                className="hidden sm:block absolute -inset-3 rounded-2xl border border-[#0B2E59]/10 bg-white/40 dark:bg-card/30 -rotate-2 transition-transform"
              />

              <Tilt3DCard maxTilt={7} className="rounded-xl">
                <div className="editorial-card rounded-xl overflow-hidden bg-white dark:bg-card">
                  {/* Top Crest Navy Bar */}
                  <div className="bg-gradient-to-br from-[#0B2E59] via-[#0D3C75] to-[#082242] text-white px-6 py-6 relative overflow-hidden">
                    <div
                      aria-hidden="true"
                      className="absolute -right-8 -top-8 h-32 w-32 rounded-full bg-white/[0.06]"
                    />
                    <div
                      aria-hidden="true"
                      className="absolute right-12 -bottom-10 h-24 w-24 rounded-full bg-[#C68B19]/15"
                    />
                    <div className="relative flex items-center gap-4">
                      <div className="h-16 w-16 rounded-xl bg-white p-1.5 shadow-md shrink-0 flex items-center justify-center animate-float-slow">
                        <img
                          src="/logo.png"
                          alt="PESS RU Crest"
                          className="h-13 w-13 object-contain"
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#FDBB49]">
                          University of Rajshahi
                        </p>
                        <h2 className="text-base sm:text-lg font-bold leading-snug mt-0.5">
                          Physical Education &amp; Sports Science
                        </h2>
                        <p className="text-[11px] text-white/75 mt-0.5">
                          Applied Physiology · Biomechanics · Rehabilitation
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Interactive Sports Science Telemetry Preview */}
                  <div className="p-5 sm:p-6 space-y-5">
                    {/* Animated Kinematic / Cardiorespiratory Waveform */}
                    <div className="rounded-lg border border-[#0B2E59]/10 bg-[#F7F9FC] dark:bg-secondary/40 p-3.5 space-y-2.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-semibold text-[#0B2E59] dark:text-foreground inline-flex items-center gap-1.5">
                          <Activity className="h-3.5 w-3.5 text-[#137A55]" />
                          Human Performance Lab Metrics
                        </span>
                        <span className="font-mono text-[10px] text-[#137A55] font-semibold">
                          LIVE MODEL
                        </span>
                      </div>

                      <svg
                        viewBox="0 0 320 56"
                        className="w-full h-12 overflow-visible"
                        aria-hidden="true"
                      >
                        <path
                          d="M0 36 Q 28 36, 44 26 T 82 32 T 118 10 T 156 38 T 196 18 T 236 30 T 278 14 T 320 26"
                          fill="none"
                          stroke="#0D4785"
                          strokeOpacity="0.16"
                          strokeWidth="2"
                        />
                        <path
                          d="M0 36 Q 28 36, 44 26 T 82 32 T 118 10 T 156 38 T 196 18 T 236 30 T 278 14 T 320 26"
                          fill="none"
                          stroke="#137A55"
                          strokeWidth="2.4"
                          strokeLinecap="round"
                          className="animate-pulse-wave"
                        />
                      </svg>

                      <div className="grid grid-cols-3 gap-2 pt-1">
                        <div className="rounded-md bg-white dark:bg-card border border-[#0B2E59]/8 p-2">
                          <p className="text-[10px] text-muted-foreground">
                            VO₂ Max Lab
                          </p>
                          <p className="text-sm font-bold text-[#0B2E59] dark:text-foreground tabular-nums">
                            58.4 <span className="text-[10px] font-normal">mL</span>
                          </p>
                        </div>
                        <div className="rounded-md bg-white dark:bg-card border border-[#0B2E59]/8 p-2">
                          <p className="text-[10px] text-muted-foreground">
                            Gait Symmetry
                          </p>
                          <p className="text-sm font-bold text-[#137A55] tabular-nums">
                            97.2%
                          </p>
                        </div>
                        <div className="rounded-md bg-white dark:bg-card border border-[#0B2E59]/8 p-2">
                          <p className="text-[10px] text-muted-foreground">
                            Peak Force
                          </p>
                          <p className="text-sm font-bold text-[#9A6B10] dark:text-amber-300 tabular-nums">
                            2.4× BW
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Floating DeptSync RU Live Portal Preview Strip */}
                    <div className="rounded-lg border border-[#0B2E59]/12 bg-white dark:bg-secondary/30 p-3.5 flex items-center justify-between gap-3 animate-float-delayed">
                      <div className="min-w-0">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-[#137A55]">
                          DeptSync RU Web App · Active
                        </p>
                        <p className="text-xs font-semibold text-foreground truncate mt-0.5">
                          Official Sun–Thu Routine, CR Call/WhatsApp &amp; AI Khata
                        </p>
                      </div>
                      <Link
                        href="/login"
                        className="shrink-0 inline-flex items-center gap-1 rounded-md bg-[#0B2E59] hover:bg-[#0D4785] text-white px-3 py-1.5 text-[11px] font-semibold transition"
                      >
                        Portal
                        <ChevronRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </div>
                </div>
              </Tilt3DCard>
            </div>
          </div>
        </section>

        {/* ===================================================================== */}
        {/* 3. WHAT IS SPORTS SCIENCE? (MYTHS VS REALITY + 6-PILLAR 3D BENTO)     */}
        {/* ===================================================================== */}
        <section
          id="about"
          className="py-16 sm:py-20 border-b border-[#0B2E59]/10"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
            <ScrollReveal>
              <div className="grid lg:grid-cols-12 gap-8 items-end">
                <div className="lg:col-span-7 space-y-3">
                  <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#9A6B10] dark:text-amber-400">
                    Understanding the Discipline
                  </p>
                  <h2 className="text-2xl sm:text-3xl lg:text-[36px] font-bold text-[#0B2E59] dark:text-foreground leading-tight">
                    What is Physical Education &amp; Sports Science — and What
                    Does It Actually Do?
                  </h2>
                  <p className="text-sm sm:text-base text-[#43474F] dark:text-muted-foreground leading-relaxed">
                    Many people assume Physical Education is just playing
                    outdoor games. In reality, modern{" "}
                    <strong className="text-foreground">Sports Science</strong>{" "}
                    is a rigorous interdisciplinary{" "}
                    <strong className="text-foreground">
                      B.Sc. (Hons) &amp; M.Sc. scientific discipline
                    </strong>{" "}
                    combining Human Anatomy, Physiology, Physics/Biomechanics,
                    Biochemistry/Nutrition, Psychology, Rehabilitation Medicine,
                    and Applied Statistics.
                  </p>
                </div>

                {/* Myth vs Scientific Reality Editorial Callout */}
                <div className="lg:col-span-5">
                  <div className="editorial-card rounded-lg p-5 border-l-4 border-l-[#C68B19] space-y-3">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#9A6B10] dark:text-amber-400">
                      Myth vs Scientific Reality
                    </p>
                    <div className="space-y-2 text-xs leading-relaxed">
                      <p className="text-muted-foreground">
                        <strong className="text-rose-600 dark:text-rose-400">
                          Myth:
                        </strong>{" "}
                        &ldquo;It is only physical exercise or coaching on a
                        playground.&rdquo;
                      </p>
                      <p className="text-foreground">
                        <strong className="text-[#137A55] dark:text-emerald-400">
                          Reality at RU PESS:
                        </strong>{" "}
                        Students conduct lab physiology testing, 3D motion
                        biomechanics, cardiac &amp; injury rehabilitation,
                        athlete nutrition planning, SPSS/R statistical research,
                        and elite coaching science.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </ScrollReveal>

            {/* 6-Pillar Interactive 3D Bento Grid */}
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {SPORTS_SCIENCE_PILLARS.map((pillar, idx) => (
                <ScrollReveal key={pillar.code} delayMs={idx * 65}>
                  <Tilt3DCard maxTilt={5} className="h-full rounded-lg">
                    <div className="editorial-card rounded-lg p-6 h-full flex flex-col justify-between space-y-4 border-t-2 border-t-[#0B2E59]">
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-xs font-bold text-[#C68B19]">
                            PILLAR {pillar.code}
                          </span>
                          <span className="h-2 w-2 rounded-full bg-[#137A55]/70" />
                        </div>
                        <h3 className="text-base font-bold text-[#0B2E59] dark:text-foreground leading-snug">
                          {pillar.title}
                        </h3>
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-[#137A55] dark:text-emerald-400">
                          {pillar.subtitle}
                        </p>
                        <p className="text-xs sm:text-[13px] text-[#43474F] dark:text-muted-foreground leading-relaxed">
                          {pillar.description}
                        </p>
                      </div>
                      <div className="pt-3 border-t border-[#0B2E59]/8 text-[11px] font-medium text-muted-foreground">
                        <span className="font-semibold text-[#0B2E59] dark:text-primary">
                          RU Courses:
                        </span>{" "}
                        {pillar.courses}
                      </div>
                    </div>
                  </Tilt3DCard>
                </ScrollReveal>
              ))}
            </div>
          </div>
        </section>

        {/* ===================================================================== */}
        {/* 4. FUTURE SCOPE & CAREERS: BANGLADESH VS GLOBAL                       */}
        {/* ===================================================================== */}
        <section
          id="careers"
          className="py-16 sm:py-20 bg-white dark:bg-card/40 border-b border-[#0B2E59]/10"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <ScrollReveal>
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div className="space-y-2 max-w-2xl">
                  <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#137A55]">
                    After Graduation · Career Horizons
                  </p>
                  <h2 className="text-2xl sm:text-3xl lg:text-[36px] font-bold text-[#0B2E59] dark:text-foreground leading-tight">
                    Future of Sports Science: Bangladesh &amp; The World
                  </h2>
                  <p className="text-sm sm:text-base text-[#43474F] dark:text-muted-foreground">
                    From becoming university faculty members and BKSP/BCB sports
                    scientists in Bangladesh to pursuing funded Ph.D. &amp;
                    Olympic performance roles globally — PESS opens one of the
                    fastest-growing multidisciplinary careers.
                  </p>
                </div>

                {/* Filter Toggle */}
                <div className="inline-flex rounded-md border border-[#0B2E59]/15 bg-[#F7F9FC] dark:bg-secondary/50 p-1 shrink-0 self-start">
                  {[
                    { key: "compare", label: "Side-by-Side" },
                    { key: "bangladesh", label: "Bangladesh" },
                    { key: "global", label: "Global" },
                  ].map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() =>
                        setCareerTab(
                          opt.key as "compare" | "bangladesh" | "global"
                        )
                      }
                      className={`px-3 py-1.5 rounded text-xs font-semibold transition ${
                        careerTab === opt.key
                          ? "bg-[#0B2E59] text-white"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </ScrollReveal>

            <div
              className={`grid gap-6 ${
                careerTab === "compare" ? "lg:grid-cols-2" : "grid-cols-1"
              }`}
            >
              {/* Bangladesh Pathways Card */}
              {(careerTab === "compare" || careerTab === "bangladesh") && (
                <ScrollReveal>
                  <Tilt3DCard maxTilt={4} className="h-full rounded-xl">
                    <div className="editorial-card rounded-xl p-6 sm:p-7 h-full border-t-4 border-t-[#C68B19] space-y-5">
                      <div className="flex items-start justify-between gap-3 pb-4 border-b border-[#0B2E59]/10">
                        <div>
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-[#C68B19]/12 text-[#8E590B] dark:text-amber-300 text-[11px] font-bold uppercase tracking-wider">
                            <Building2 className="h-3.5 w-3.5" />
                            National Career Pathways
                          </span>
                          <h3 className="text-xl font-bold text-[#0B2E59] dark:text-foreground mt-2">
                            Future in Bangladesh
                          </h3>
                        </div>
                        <Trophy className="h-6 w-6 text-[#C68B19] shrink-0" />
                      </div>

                      <div className="space-y-3.5">
                        {BANGLADESH_CAREERS.map((c, idx) => (
                          <div key={idx} className="flex items-start gap-3">
                            <CheckCircle2 className="h-4 w-4 text-[#C68B19] shrink-0 mt-1" />
                            <div>
                              <p className="text-sm font-semibold text-foreground">
                                {c.role}
                              </p>
                              <p className="text-xs text-muted-foreground leading-relaxed mt-0.5">
                                {c.detail}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </Tilt3DCard>
                </ScrollReveal>
              )}

              {/* Global Pathways Card */}
              {(careerTab === "compare" || careerTab === "global") && (
                <ScrollReveal delayMs={100}>
                  <Tilt3DCard maxTilt={4} className="h-full rounded-xl">
                    <div className="editorial-card rounded-xl p-6 sm:p-7 h-full border-t-4 border-t-[#137A55] space-y-5">
                      <div className="flex items-start justify-between gap-3 pb-4 border-b border-[#0B2E59]/10">
                        <div>
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-[#137A55]/10 text-[#137A55] dark:text-emerald-300 text-[11px] font-bold uppercase tracking-wider">
                            <Globe2 className="h-3.5 w-3.5" />
                            International Opportunities
                          </span>
                          <h3 className="text-xl font-bold text-[#0B2E59] dark:text-foreground mt-2">
                            Global Future &amp; Higher Studies
                          </h3>
                        </div>
                        <Globe2 className="h-6 w-6 text-[#137A55] shrink-0" />
                      </div>

                      <div className="space-y-3.5">
                        {GLOBAL_CAREERS.map((c, idx) => (
                          <div key={idx} className="flex items-start gap-3">
                            <CheckCircle2 className="h-4 w-4 text-[#137A55] shrink-0 mt-1" />
                            <div>
                              <p className="text-sm font-semibold text-foreground">
                                {c.role}
                              </p>
                              <p className="text-xs text-muted-foreground leading-relaxed mt-0.5">
                                {c.detail}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </Tilt3DCard>
                </ScrollReveal>
              )}
            </div>
          </div>
        </section>

        {/* ===================================================================== */}
        {/* 5. ACADEMIC PROGRAMS & RU FACILITIES                                  */}
        {/* ===================================================================== */}
        <section
          id="programs"
          className="py-16 sm:py-20 border-b border-[#0B2E59]/10"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <ScrollReveal>
              <div className="max-w-2xl space-y-2">
                <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#9A6B10] dark:text-amber-400">
                  Curriculum &amp; Degrees
                </p>
                <h2 className="text-2xl sm:text-3xl font-bold text-[#0B2E59] dark:text-foreground">
                  Academic Programs &amp; Campus Facilities
                </h2>
              </div>
            </ScrollReveal>

            <div className="grid lg:grid-cols-12 gap-6">
              <ScrollReveal className="lg:col-span-6">
                <div className="editorial-card rounded-xl p-6 sm:p-7 h-full space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="px-2.5 py-1 rounded bg-[#0B2E59]/10 text-[#0B2E59] dark:text-primary text-[11px] font-bold uppercase">
                      Undergraduate · 4 Years (8 Semesters)
                    </span>
                    <GraduationCap className="h-5 w-5 text-[#0B2E59] dark:text-primary" />
                  </div>
                  <h3 className="text-xl font-bold text-foreground">
                    B.Sc. (Honours) in Physical Education &amp; Sports Science
                  </h3>
                  <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                    Comprehensive scientific and practical training spanning
                    Anatomy, Physics of Movement, Nutrition, Exercise
                    Physiology, Sports Psychology, Kinesiology, Biomechanics,
                    Statistics, Officiating, and Athletics/Team Sports Labs.
                  </p>
                  <div className="grid grid-cols-2 gap-2.5 pt-2 text-xs">
                    {[
                      { yr: "1st Year", topics: "HAP · FoP · Nutrition · Health Ed" },
                      { yr: "2nd Year", topics: "Exercise Phys · TVE · Psych · CIA" },
                      { yr: "3rd Year", topics: "Sports Nutr · Kin · Stat · Doping" },
                      { yr: "4th Year", topics: "Biomechanics · TME · MT · ASSDP" },
                    ].map((row) => (
                      <div
                        key={row.yr}
                        className="rounded-lg bg-[#F7F9FC] dark:bg-secondary/40 border border-[#0B2E59]/8 p-2.5"
                      >
                        <p className="font-bold text-[#0B2E59] dark:text-primary">
                          {row.yr}
                        </p>
                        <p className="text-[11px] text-muted-foreground mt-0.5">
                          {row.topics}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </ScrollReveal>

              <ScrollReveal delayMs={90} className="lg:col-span-6">
                <div className="editorial-card rounded-xl p-6 sm:p-7 h-full space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="px-2.5 py-1 rounded bg-[#137A55]/10 text-[#137A55] dark:text-emerald-300 text-[11px] font-bold uppercase">
                      Postgraduate · Thesis &amp; Advanced Labs
                    </span>
                    <Microscope className="h-5 w-5 text-[#137A55]" />
                  </div>
                  <h3 className="text-xl font-bold text-foreground">
                    M.Sc. in Physical Education &amp; Sports Science
                  </h3>
                  <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                    Research-intensive postgraduate specialization preparing
                    scholars for university teaching, clinical sports labs,
                    international Ph.D. programs, and national high-performance
                    roles.
                  </p>
                  <div className="grid sm:grid-cols-2 gap-2 pt-2 text-xs">
                    {[
                      "501: Advanced Sports Biomechanics",
                      "502: Advanced Exercise Physiology",
                      "503: Advanced Sports Psychology",
                      "504: Athletic Care & Rehabilitation",
                      "505: Exercise Immunology",
                      "506 & 507: Journalism & Sports Tech",
                    ].map((c) => (
                      <div
                        key={c}
                        className="flex items-center gap-2 rounded-lg bg-[#F7F9FC] dark:bg-secondary/40 border border-[#0B2E59]/8 px-3 py-2 font-medium text-foreground"
                      >
                        <FlaskConical className="h-3.5 w-3.5 text-[#137A55] shrink-0" />
                        <span className="truncate">{c}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </ScrollReveal>
            </div>
          </div>
        </section>

        {/* ===================================================================== */}
        {/* 6. OUR FACULTY & QUALIFICATIONS (ALL 8 DEPARTMENTAL + EXTENDED)       */}
        {/* ===================================================================== */}
        <section
          id="faculty"
          className="py-16 sm:py-20 bg-white dark:bg-card/40 border-b border-[#0B2E59]/10"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <ScrollReveal>
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div className="space-y-2 max-w-2xl">
                  <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#9A6B10] dark:text-amber-400">
                    Academic Leadership
                  </p>
                  <h2 className="text-2xl sm:text-3xl lg:text-[36px] font-bold text-[#0B2E59] dark:text-foreground">
                    Departmental Faculty &amp; Qualifications
                  </h2>
                  <p className="text-sm sm:text-base text-[#43474F] dark:text-muted-foreground">
                    Guided by 8 dedicated departmental teachers alongside 17
                    distinguished part-time professors and 6 physical
                    instructors at the University of Rajshahi.
                  </p>
                </div>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowExtendedFaculty((v) => !v)}
                  className="border-[#0B2E59]/20 text-[#0B2E59] dark:text-foreground self-start"
                >
                  <Users className="h-4 w-4" />
                  {showExtendedFaculty
                    ? "Hide Part-Time & Instructors"
                    : "View 17 Part-Time & 6 Instructors"}
                </Button>
              </div>
            </ScrollReveal>

            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {PUBLIC_FACULTY.map((member, idx) => (
                <ScrollReveal key={member.code} delayMs={idx * 50}>
                  <Tilt3DCard maxTilt={5} className="h-full rounded-lg">
                    <div
                      className={`editorial-card rounded-lg p-5 h-full flex flex-col justify-between space-y-4 ${
                        member.isChairman
                          ? "border-t-4 border-t-[#C68B19]"
                          : "border-t-2 border-t-[#0B2E59]"
                      }`}
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div
                            className={`h-12 w-12 rounded-lg flex items-center justify-center font-bold text-sm tracking-wide shadow-xs ${
                              member.isChairman
                                ? "bg-[#0B2E59] text-[#FDBB49]"
                                : "bg-[#0B2E59]/10 text-[#0B2E59] dark:bg-primary/20 dark:text-primary"
                            }`}
                          >
                            {member.code}
                          </div>
                          {member.isChairman && (
                            <span className="px-2 py-0.5 rounded bg-[#C68B19]/15 text-[#8E590B] dark:text-amber-300 text-[10px] font-bold uppercase">
                              Chairman
                            </span>
                          )}
                        </div>

                        <div>
                          <h3 className="text-[15px] font-bold text-foreground leading-snug">
                            {member.name}
                          </h3>
                          <p className="text-xs font-medium text-[#0D4785] dark:text-primary mt-0.5">
                            {member.designation}
                          </p>
                        </div>

                        <div className="space-y-1.5 text-xs">
                          <p className="text-muted-foreground flex items-start gap-1.5 leading-snug">
                            <Award className="h-3.5 w-3.5 text-[#C68B19] shrink-0 mt-0.5" />
                            <span>{member.qualification}</span>
                          </p>
                          <p className="text-[#43474F] dark:text-muted-foreground leading-relaxed">
                            <strong className="text-foreground">Focus:</strong>{" "}
                            {member.specialization}
                          </p>
                        </div>
                      </div>

                      <div className="pt-3 border-t border-[#0B2E59]/8">
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
                          Key Courses
                        </p>
                        <div className="flex flex-wrap gap-1">
                          {member.coursesTaught.slice(0, 3).map((course) => (
                            <span
                              key={course}
                              className="inline-block rounded bg-[#F7F9FC] dark:bg-secondary/60 border border-[#0B2E59]/10 px-1.5 py-0.5 text-[10px] font-medium text-foreground truncate max-w-full"
                            >
                              {course.split(":")[0]}
                            </span>
                          ))}
                          {member.coursesTaught.length > 3 && (
                            <span className="inline-block rounded bg-secondary px-1.5 py-0.5 text-[10px] text-muted-foreground">
                              +{member.coursesTaught.length - 3}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </Tilt3DCard>
                </ScrollReveal>
              ))}
            </div>

            {showExtendedFaculty && (
              <div className="grid md:grid-cols-2 gap-5 pt-2">
                <div className="editorial-card rounded-lg p-5 space-y-3">
                  <h3 className="text-sm font-bold text-[#0B2E59] dark:text-foreground">
                    Part-Time Teachers ({PART_TIME_AND_INSTRUCTORS.partTime.length})
                  </h3>
                  <div className="flex flex-wrap gap-1.5">
                    {PART_TIME_AND_INSTRUCTORS.partTime.map((name) => (
                      <span
                        key={name}
                        className="rounded bg-[#F7F9FC] dark:bg-secondary/50 border border-border px-2.5 py-1 text-xs text-foreground"
                      >
                        {name}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="editorial-card rounded-lg p-5 space-y-3">
                  <h3 className="text-sm font-bold text-[#137A55] dark:text-emerald-400">
                    Physical Instructors ({PART_TIME_AND_INSTRUCTORS.instructors.length})
                  </h3>
                  <div className="flex flex-wrap gap-1.5">
                    {PART_TIME_AND_INSTRUCTORS.instructors.map((name) => (
                      <span
                        key={name}
                        className="rounded bg-[#E6F6EE]/60 dark:bg-emerald-950/40 border border-[#137A55]/20 px-2.5 py-1 text-xs text-foreground"
                      >
                        {name}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* ===================================================================== */}
        {/* 7. PUBLIC RESEARCH PAPERS & THESIS ARCHIVE (SEARCHABLE & FILTERABLE)  */}
        {/* ===================================================================== */}
        <section
          id="research"
          className="py-16 sm:py-20 border-b border-[#0B2E59]/10"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <ScrollReveal>
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
                <div className="space-y-2 max-w-2xl">
                  <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#137A55]">
                    Open Academic Archive
                  </p>
                  <h2 className="text-2xl sm:text-3xl lg:text-[36px] font-bold text-[#0B2E59] dark:text-foreground">
                    Public Research Papers &amp; M.Sc. Thesis Showcase
                  </h2>
                  <p className="text-sm sm:text-base text-[#43474F] dark:text-muted-foreground">
                    Explore peer-reviewed studies and M.Sc. research conducted by
                    PESS RU faculty and postgraduate scholars across human
                    performance, biomechanics, nutrition, and rehabilitation.
                  </p>
                </div>

                <div className="relative w-full lg:w-72">
                  <Search className="h-4 w-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                  <Input
                    value={paperSearch}
                    onChange={(e) => setPaperSearch(e.target.value)}
                    placeholder="Search title, author, keyword..."
                    className="pl-9 h-10 bg-white dark:bg-card text-xs"
                  />
                </div>
              </div>
            </ScrollReveal>

            {/* Discipline Filter Tabs */}
            <div className="flex flex-wrap gap-2">
              {DISCIPLINES.map((disc) => (
                <button
                  key={disc}
                  type="button"
                  onClick={() => setDisciplineFilter(disc)}
                  className={`px-3.5 py-1.5 rounded-md text-xs font-semibold border transition ${
                    disciplineFilter === disc
                      ? "bg-[#0B2E59] text-white border-[#0B2E59]"
                      : "bg-white dark:bg-card text-muted-foreground border-[#0B2E59]/15 hover:text-foreground"
                  }`}
                >
                  {disc}
                </button>
              ))}
            </div>

            {/* Editorial Hairline Publication Rows */}
            <div className="editorial-card rounded-xl overflow-hidden divide-y divide-[#0B2E59]/10">
              {filteredPapers.length === 0 ? (
                <div className="p-10 text-center text-sm text-muted-foreground">
                  No research papers match your search filter.
                </div>
              ) : (
                filteredPapers.map((paper) => (
                  <div
                    key={paper.id}
                    className="p-5 sm:p-6 hover:bg-[#F7F9FC] dark:hover:bg-secondary/30 transition flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="space-y-2 max-w-4xl">
                      <div className="flex flex-wrap items-center gap-2 text-[11px]">
                        <span className="px-2 py-0.5 rounded bg-[#137A55]/10 text-[#137A55] dark:text-emerald-300 font-bold">
                          {paper.discipline}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-[#C68B19]/12 text-[#8E590B] dark:text-amber-300 font-semibold">
                          {paper.type}
                        </span>
                        <span className="font-mono font-bold text-muted-foreground tabular-nums">
                          {paper.year}
                        </span>
                      </div>

                      <h3 className="text-base sm:text-[17px] font-bold text-[#0B2E59] dark:text-foreground leading-snug">
                        {paper.title}
                      </h3>

                      <p className="text-xs text-muted-foreground">
                        <strong className="text-foreground">Authors:</strong>{" "}
                        {paper.authors} ·{" "}
                        <span className="italic">{paper.venue}</span>
                      </p>

                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {paper.keywords.map((kw) => (
                          <span
                            key={kw}
                            className="text-[10px] font-medium px-2 py-0.5 rounded bg-secondary text-muted-foreground"
                          >
                            #{kw}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="shrink-0">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setActivePaper(paper)}
                        className="border-[#0B2E59]/25 text-[#0B2E59] dark:text-foreground hover:bg-[#0B2E59] hover:text-white"
                      >
                        <BookOpen className="h-3.5 w-3.5" />
                        Read Abstract
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>

        {/* ===================================================================== */}
        {/* 8. DEPTSYNC RU DIGITAL WEB APP GATEWAY                                */}
        {/* ===================================================================== */}
        <section className="py-16 sm:py-20 bg-white dark:bg-card/40">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <ScrollReveal>
              <div className="rounded-2xl bg-gradient-to-br from-[#0B2E59] via-[#0D3E7A] to-[#082242] text-white p-8 sm:p-12 relative overflow-hidden shadow-xl">
                <div
                  aria-hidden="true"
                  className="absolute -right-12 -top-12 h-56 w-56 rounded-full bg-white/[0.06]"
                />
                <div
                  aria-hidden="true"
                  className="absolute right-24 -bottom-16 h-40 w-40 rounded-full bg-[#C68B19]/15"
                />

                <div className="relative grid lg:grid-cols-12 gap-8 items-center">
                  <div className="lg:col-span-7 space-y-4">
                    <span className="inline-flex items-center gap-2 rounded bg-white/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#FDBB49]">
                      <Sparkles className="h-3.5 w-3.5" />
                      Internal Academic PWA · DeptSync RU
                    </span>
                    <h2 className="text-2xl sm:text-3xl font-bold leading-tight">
                      Already a PESS Faculty Member, Chairman, or Batch CR?
                    </h2>
                    <p className="text-sm text-white/80 leading-relaxed max-w-xl">
                      Sign in to the dedicated DeptSync RU web app for
                      teacher-wise routines, 1-click CR Call/WhatsApp/SMS, AI
                      routine-to-schedule automation, camera paper khata
                      attendance scanning, and official Collegiate PDF/Excel
                      exports.
                    </p>
                    <div className="flex flex-wrap gap-3 pt-2">
                      <Button
                        asChild
                        size="lg"
                        className="bg-white text-[#0B2E59] hover:bg-slate-100 font-bold rounded-md"
                      >
                        <Link href="/login">
                          Sign In to DeptSync RU
                          <ArrowRight className="h-4 w-4" />
                        </Link>
                      </Button>
                      <Button
                        asChild
                        size="lg"
                        variant="outline"
                        className="border-white/30 bg-white/10 text-white hover:bg-white/20 rounded-md"
                      >
                        <Link href="/register">Register via Mobile OTP</Link>
                      </Button>
                      <InstallPwaButton
                        size="lg"
                        variant="outline"
                        className="border-white/30 bg-white/10 text-white hover:bg-white/20 rounded-md"
                      />
                    </div>
                  </div>

                  <div className="lg:col-span-5 grid grid-cols-2 gap-3 text-xs">
                    {[
                      {
                        icon: CalendarClock,
                        title: "Faculty-Wise Routine",
                        sub: "1-tap view per professor",
                      },
                      {
                        icon: Camera,
                        title: "Khata AI Scanner",
                        sub: "Auto Collegiate >=75%",
                      },
                      {
                        icon: Sparkles,
                        title: "AI Routine Importer",
                        sub: "Auto daily tasks & slots",
                      },
                      {
                        icon: Shield,
                        title: "CR Call / WhatsApp / SMS",
                        sub: "Direct batch alerts",
                      },
                    ].map((f) => {
                      const Icon = f.icon;
                      return (
                        <div
                          key={f.title}
                          className="rounded-xl border border-white/15 bg-white/[0.08] backdrop-blur-xs p-3.5 space-y-1.5"
                        >
                          <Icon className="h-4 w-4 text-[#FDBB49]" />
                          <p className="font-bold text-white">{f.title}</p>
                          <p className="text-[11px] text-white/70">{f.sub}</p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </ScrollReveal>
          </div>
        </section>
      </main>

      {/* ===================================================================== */}
      {/* 9. PRESTIGIOUS DARK NAVY INSTITUTIONAL FOOTER                         */}
      {/* ===================================================================== */}
      <footer className="bg-[#0B2E59] text-white border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid md:grid-cols-12 gap-8">
          <div className="md:col-span-5 space-y-3">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-white p-1 flex items-center justify-center shrink-0">
                <img
                  src="/logo.png"
                  alt="PESS RU Logo"
                  className="h-8 w-8 object-contain"
                />
              </div>
              <div>
                <p className="font-bold text-base leading-tight">
                  Dept. of Physical Education &amp; Sports Science
                </p>
                <p className="text-xs text-white/70">
                  University of Rajshahi · Since 2015
                </p>
              </div>
            </div>
            <p className="text-xs text-white/75 leading-relaxed max-w-sm">
              Advancing scientific human movement education, athletic
              performance research, and public health leadership across
              Bangladesh and worldwide.
            </p>
            <p className="text-xs text-white/80 flex items-center gap-1.5 pt-1">
              <MapPin className="h-3.5 w-3.5 text-[#FDBB49] shrink-0" />
              Motihar, Rajshahi-6205, Bangladesh
            </p>
          </div>

          <div className="md:col-span-3 space-y-2.5 text-xs">
            <p className="font-bold uppercase tracking-wider text-[#FDBB49] text-[11px]">
              Explore Department
            </p>
            <ul className="space-y-1.5 text-white/80">
              {navLinks.map((l) => (
                <li key={l.href}>
                  <a href={l.href} className="hover:text-white transition">
                    {l.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div className="md:col-span-4 space-y-2.5 text-xs">
            <p className="font-bold uppercase tracking-wider text-[#FDBB49] text-[11px]">
              DeptSync RU Academic Platform
            </p>
            <ul className="space-y-1.5 text-white/80">
              <li>
                <Link href="/login" className="hover:text-white transition">
                  Chairman &amp; Faculty Portal Login
                </Link>
              </li>
              <li>
                <Link href="/register" className="hover:text-white transition">
                  New Faculty / Batch CR OTP Registration
                </Link>
              </li>
              <li>
                <Link
                  href="/dashboard/teachers"
                  className="hover:text-white transition"
                >
                  Faculty-Wise Routine Directory
                </Link>
              </li>
              <li>
                <Link
                  href="/dashboard/import"
                  className="hover:text-white transition"
                >
                  AI Routine &amp; Schedule Importer
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-white/10 py-4 px-4 text-center text-[11px] text-white/60">
          © {new Date().getFullYear()} Department of Physical Education &amp;
          Sports Science (PESS), University of Rajshahi · Powered by DeptSync RU
        </div>
      </footer>

      {/* Public Research Abstract Reader Dialog */}
      <Dialog
        open={Boolean(activePaper)}
        onOpenChange={(o) => {
          if (!o) setActivePaper(null);
        }}
      >
        <DialogContent className="max-w-2xl">
          {activePaper && (
            <>
              <DialogHeader>
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <Badge variant="success">{activePaper.discipline}</Badge>
                  <Badge variant="warning">{activePaper.type}</Badge>
                  <Badge variant="outline">{activePaper.year}</Badge>
                </div>
                <DialogTitle className="text-lg leading-snug text-[#0B2E59] dark:text-foreground">
                  {activePaper.title}
                </DialogTitle>
                <DialogDescription className="text-xs pt-1">
                  <strong className="text-foreground">Authors:</strong>{" "}
                  {activePaper.authors} · <em>{activePaper.venue}</em>
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4 pt-2 text-sm">
                <div className="space-y-1.5">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Abstract
                  </h4>
                  <p className="text-xs sm:text-sm text-foreground/90 leading-relaxed">
                    {activePaper.abstract}
                  </p>
                </div>

                <div className="rounded-lg bg-[#F7F9FC] dark:bg-secondary/40 border border-border p-4 space-y-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#137A55] flex items-center gap-1.5">
                    <HeartPulse className="h-3.5 w-3.5" />
                    Key Findings &amp; Impact
                  </h4>
                  <ul className="space-y-1.5 text-xs text-foreground/90">
                    {activePaper.keyFindings.map((kf, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#137A55] shrink-0 mt-0.5" />
                        <span>{kf}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {activePaper.keywords.map((kw) => (
                    <span
                      key={kw}
                      className="text-[11px] font-medium px-2 py-0.5 rounded bg-secondary text-muted-foreground"
                    >
                      #{kw}
                    </span>
                  ))}
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
