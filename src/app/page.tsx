"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  BookOpen,
  Briefcase,
  CheckCircle2,
  ChevronDown,
  FileText,
  FlaskConical,
  Globe2,
  GraduationCap,
  HeartPulse,
  Mail,
  MapPin,
  Menu,
  Microscope,
  Play,
  Search,
  Shield,
  Sparkles,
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
import { ScrollReveal } from "@/components/ui/motion-primitives";
import {
  BANGLADESH_CAREERS,
  GLOBAL_CAREERS,
  PART_TIME_AND_INSTRUCTORS,
  PESS_ADMISSION_GUIDE,
  PUBLIC_FACULTY,
  PUBLIC_RESEARCH_PAPERS,
  SPORTS_SCIENCE_PILLARS,
  type PublicFacultyMember,
  type PublicResearchPaper,
} from "@/data/pess-public-data";
import {
  PESS_VIDEO_CATEGORIES,
  PESS_VIDEOS,
  type PessVideoItem,
} from "@/data/pess-videos";

const DISCIPLINES = [
  "All",
  "Biomechanics",
  "Exercise Physiology",
  "Sports Nutrition",
  "Athletic Care & Rehab",
  "Sports Psychology",
] as const;

const DEPT_GALLERY_PHOTOS = [
  {
    src: "/images/dept/dept-faculty-group.jpg",
    title: "Department of Physical Education & Sports Science",
    subtitle: "University of Rajshahi — Academic Wing",
  },
  {
    src: "/images/dept/dept-classroom-group.jpg",
    title: "Classroom & Academic Session",
    subtitle: "Department of Physical Education & Sports Science, RU",
  },
  {
    src: "/images/dept/dept-corridor-en.jpg",
    title: "Academic Wing & Computer Lab II",
    subtitle: "Established 2015 — Faculty Chambers & Sports Science Labs",
  },
  {
    src: "/images/dept/dept-corridor-bn.jpg",
    title: "শারীরিক শিক্ষা ও ক্রীড়া বিজ্ঞান বিভাগ",
    subtitle: "Departmental Corridor & Traditional Campus Alpana",
  },
  {
    src: "/images/dept/dept-balcony-corridor.jpg",
    title: "Departmental Balcony & Garden",
    subtitle: "Green Academic Wing overlooking University of Rajshahi",
  },
  {
    src: "/images/dept/dept-campus-courtyard.jpg",
    title: "Rajshahi University Campus View",
    subtitle: "Academic Courtyard seen from the PESS Department",
  },
] as const;

const PILLAR_ICONS = [HeartPulse, Activity, FlaskConical, Shield, Sparkles, Microscope];

function FourDotDiamond({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return (
    <span className={`inline-grid grid-cols-2 gap-[2px] shrink-0 ${className}`} aria-hidden="true">
      <span className="h-[4px] w-[4px] rounded-full bg-current" />
      <span className="h-[4px] w-[4px] rounded-full bg-current" />
      <span className="h-[4px] w-[4px] rounded-full bg-current" />
      <span className="h-[4px] w-[4px] rounded-full bg-current" />
    </span>
  );
}

export default function PessRajshahiPublicWebsite() {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [careerTab, setCareerTab] = useState<"bangladesh" | "global">("bangladesh");
  const [expandedPillar, setExpandedPillar] = useState<string | null>(null);
  const [showAllFaculty, setShowAllFaculty] = useState(false);
  const [disciplineFilter, setDisciplineFilter] =
    useState<(typeof DISCIPLINES)[number]>("All");
  const [paperSearch, setPaperSearch] = useState("");
  const [activePaper, setActivePaper] = useState<PublicResearchPaper | null>(null);
  const [activeFaculty, setActiveFaculty] = useState<PublicFacultyMember | null>(null);
  const [tourOpen, setTourOpen] = useState(false);
  const [activePhoto, setActivePhoto] = useState<(typeof DEPT_GALLERY_PHOTOS)[number] | null>(null);
  const [videoCategory, setVideoCategory] =
    useState<(typeof PESS_VIDEO_CATEGORIES)[number]>("সবগুলো");
  const [activeVideo, setActiveVideo] = useState<PessVideoItem | null>(null);
  const [liveNotices, setLiveNotices] = useState<
    Array<{
      id: string;
      title: string;
      body: string;
      category: string;
      createdAt: string;
      author?: { name: string };
    }>
  >([]);

  useEffect(() => {
    fetch("/api/notices?public=1")
      .then((r) => r.json())
      .then((d) => {
        if (d?.ok && Array.isArray(d.notices)) {
          setLiveNotices(d.notices);
        }
      })
      .catch(() => {});
  }, []);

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

  const visibleFaculty = showAllFaculty ? PUBLIC_FACULTY : PUBLIC_FACULTY.slice(0, 6);
  const totalFacultyCount =
    PUBLIC_FACULTY.length +
    PART_TIME_AND_INSTRUCTORS.partTime.length +
    PART_TIME_AND_INSTRUCTORS.instructors.length;

  const navLinks = [
    { href: "#sports-science", label: "Sports Science" },
    { href: "#future", label: "Future & Scope" },
    { href: "#programs", label: "Programs" },
    { href: "#faculty", label: "Faculty" },
    { href: "#research", label: "Research" },
    { href: "#videos", label: "FAQ Videos" },
  ];

  const scrollToTop = () => {
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F4EE] text-[#062A4C] overflow-x-hidden">
      {/* ===================================================================== */}
      {/* 1. CLEAN INSTITUTIONAL HEADER                                         */}
      {/* ===================================================================== */}
      <header className="sticky top-0 z-40 h-[70px] bg-[#003B6F]/95 backdrop-blur-md border-b border-white/10 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-full flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-3 min-w-0 group">
            <div className="h-10 w-10 rounded-full bg-white p-1.5 shadow-sm flex items-center justify-center shrink-0">
              <img
                src="/logo.png"
                alt="PESS · University of Rajshahi"
                className="h-7 w-7 object-contain"
              />
            </div>
            <div className="min-w-0">
              <span className="font-serif font-bold text-[15px] sm:text-[17px] tracking-wide text-white block leading-tight truncate">
                UNIVERSITY OF RAJSHAHI
              </span>
              <span className="text-[10px] uppercase tracking-[0.14em] text-blue-200 hidden sm:block leading-tight mt-0.5">
                Dept. of Physical Education &amp; Sports Science
              </span>
            </div>
          </Link>

          <nav className="hidden lg:flex items-center gap-7 text-[13.5px] font-medium text-blue-100/90">
            {navLinks.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="hover:text-[#F4C327] transition-colors whitespace-nowrap"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <InstallPwaButton
              variant="outline"
              size="sm"
              className="hidden sm:inline-flex border-white/25 bg-white/10 text-white hover:bg-white/20 rounded-full h-9 px-3.5 text-xs"
            />
            <Link href="/login">
              <Button
                size="sm"
                className="rounded-full bg-[#F4C327] hover:bg-[#e5b51f] text-[#002244] font-semibold h-9 px-4 sm:px-5 text-xs sm:text-[13px] shadow-md gap-2"
              >
                <FourDotDiamond className="h-3 w-3" />
                <span>DeptSync Portal</span>
              </Button>
            </Link>
            <button
              type="button"
              onClick={() => setMobileNavOpen((v) => !v)}
              className="lg:hidden h-9 w-9 rounded-full border border-white/20 flex items-center justify-center text-white hover:bg-white/10"
              aria-label="Toggle menu"
            >
              {mobileNavOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {mobileNavOpen && (
          <div className="lg:hidden bg-[#002D52] border-b border-white/10 px-4 py-4 space-y-2 shadow-xl">
            {navLinks.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileNavOpen(false)}
                className="block py-2 px-3 rounded-lg text-sm font-medium text-white/90 hover:bg-white/10 hover:text-[#F4C327]"
              >
                {item.label}
              </a>
            ))}
            <div className="pt-2 flex gap-2">
              <Link href="/dashboard/teachers" className="flex-1">
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full rounded-full border-white/25 bg-white/10 text-white text-xs"
                >
                  Teacher Routines
                </Button>
              </Link>
              <Link href="/register" className="flex-1">
                <Button
                  size="sm"
                  className="w-full rounded-full bg-[#F4C327] text-[#002244] font-semibold text-xs"
                >
                  Register
                </Button>
              </Link>
            </div>
          </div>
        )}
      </header>

      {/* ===================================================================== */}
      {/* 2. CLEAN CINEMATIC DRIFTING-CLOUD RAJSHAHI UNIVERSITY HERO            */}
      {/* ===================================================================== */}
      <section className="relative bg-[#003B6F] text-white overflow-hidden min-h-[560px] sm:min-h-[670px] flex flex-col justify-between">
        {/* Static Rajshahi University Administration Building Hero (No Zoom Pan) */}
        <img
          src="/images/ru-campus-hero.jpg"
          alt="University of Rajshahi Administration Building & Dr. Shamsuzzoha Memorial"
          className="absolute inset-0 w-full h-full object-cover object-center"
        />

        {/* Deep Blue Sky Blend at Top + Bottom Edge Vignette */}
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-56 bg-gradient-to-b from-[#003B6F]/90 via-[#003B6F]/45 to-transparent"
        />
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-64 sm:h-72 bg-gradient-to-t from-[#001428]/95 via-[#001D38]/65 to-transparent"
        />

        {/* Layered Drifting Clouds Flying Across the Sky (Left -> Right) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[52%] overflow-hidden"
        >
          {/* Cloud Layer 1 (High & Slow) */}
          <div className="animate-cloud-slow absolute top-3 left-0 w-[340px] sm:w-[460px] h-24">
            <div className="absolute left-6 top-6 w-44 h-14 rounded-full bg-white/30 blur-xl" />
            <div className="absolute left-20 top-1 w-36 h-16 rounded-full bg-white/40 blur-lg" />
            <div className="absolute left-40 top-5 w-48 h-14 rounded-full bg-white/25 blur-xl" />
          </div>

          {/* Cloud Layer 2 (Mid Sky) */}
          <div className="animate-cloud-medium absolute top-16 sm:top-20 left-0 w-[380px] sm:w-[520px] h-28">
            <div className="absolute left-4 top-8 w-52 h-16 rounded-full bg-white/35 blur-xl" />
            <div className="absolute left-24 top-2 w-44 h-20 rounded-full bg-white/45 blur-lg" />
            <div className="absolute left-48 top-7 w-56 h-16 rounded-full bg-white/30 blur-xl" />
          </div>

          {/* Cloud Layer 3 (Soft Wispy Foreground Cloud) */}
          <div className="animate-cloud-fast absolute top-28 sm:top-36 left-0 w-[300px] sm:w-[420px] h-20">
            <div className="absolute left-2 top-5 w-40 h-12 rounded-full bg-white/25 blur-xl" />
            <div className="absolute left-24 top-1 w-48 h-14 rounded-full bg-white/35 blur-lg" />
          </div>

          {/* Drifting Sunlight Shimmer */}
          <div className="animate-sky-shimmer absolute -top-20 left-0 w-[140%] h-64 bg-gradient-to-r from-transparent via-white/20 to-transparent blur-3xl" />
        </div>

        {/* Giant Crisp RAJSHAHI UNIVERSITY + Department Title in the Upper Sky */}
        <div
          aria-hidden="true"
          className="pointer-events-none select-none relative z-10 pt-6 sm:pt-10 px-4 text-center overflow-hidden"
        >
          <p className="font-serif font-extrabold tracking-[0.04em] text-[8.8vw] sm:text-[6.2vw] leading-none text-white/95 uppercase drop-shadow-[0_4px_20px_rgba(0,20,45,0.45)]">
            RAJSHAHI UNIVERSITY
          </p>
          <p className="mt-1.5 text-[10px] sm:text-sm md:text-base font-semibold tracking-[0.2em] text-white/95 uppercase drop-shadow-[0_2px_10px_rgba(0,20,45,0.55)]">
            Department of Physical Education &amp; Sports Science
          </p>
        </div>

        {/* Bottom-Anchored Lockup Matching Reference */}
        <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-9 sm:pb-12 pt-44 sm:pt-56">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="max-w-2xl space-y-1.5">
              <p className="text-sm sm:text-base font-semibold text-blue-100/95 drop-shadow">
                রাজশাহী বিশ্ববিদ্যালয়
              </p>
              <h1 className="font-serif text-2xl sm:text-4xl font-extrabold tracking-tight leading-tight text-white drop-shadow-md">
                UNIVERSITY OF RAJSHAHI
              </h1>
              <p className="text-xs sm:text-sm font-bold tracking-wide text-white/95 uppercase drop-shadow">
                Department of Physical Education &amp; Sports Science
              </p>
              <p className="text-sm sm:text-base font-semibold text-[#F4C327] drop-shadow">
                শারীরিক শিক্ষা ও ক্রীড়া বিজ্ঞান বিভাগ
              </p>
              <p className="text-[11px] sm:text-xs text-blue-100/85 pt-0.5">
                The Seat of Academic Excellence · Est. 1953 · Dept. of PESS (Est. 2015)
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-3">
                <Link href="/login">
                  <Button
                    size="lg"
                    className="rounded-full bg-[#F4C327] hover:bg-[#e5b51f] text-[#002244] font-semibold px-6 h-10 shadow-lg gap-2 text-xs sm:text-sm"
                  >
                    <FourDotDiamond className="h-3 w-3" />
                    <span>Open DeptSync RU</span>
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
                <a href="#admission">
                  <Button
                    size="lg"
                    variant="outline"
                    className="rounded-full border-white/35 bg-[#002648]/60 backdrop-blur-sm text-white hover:bg-white/15 px-5 h-10 text-xs sm:text-sm"
                  >
                    Admission &amp; Practical Guide
                  </Button>
                </a>
                <a href="#videos">
                  <Button
                    size="lg"
                    variant="outline"
                    className="rounded-full border-[#F4C327]/70 bg-[#002648]/70 backdrop-blur-sm text-[#F4C327] hover:bg-[#F4C327] hover:text-[#002244] px-5 h-10 text-xs sm:text-sm gap-1.5 font-semibold"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    <span>Have Questions? Watch Videos</span>
                  </Button>
                </a>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setTourOpen(true)}
              className="self-start md:self-end inline-flex flex-col items-center gap-1.5 text-white hover:text-[#F4C327] transition-colors shrink-0"
            >
              <span className="h-12 w-12 rounded-full border-2 border-white/80 bg-[#002648]/50 backdrop-blur-md flex items-center justify-center shadow-lg hover:scale-105 transition-transform">
                <Play className="h-4 w-4 fill-current ml-0.5" />
              </span>
              <span className="text-xs font-medium tracking-wide drop-shadow">
                Campus Tour | ক্যাম্পাস ট্যুর
              </span>
            </button>
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* 3. WHAT IS SPORTS SCIENCE? (Simple 3-Column White Cards)              */}
      {/* ===================================================================== */}
      <section id="sports-science" className="relative py-16 sm:py-20 bg-[#F6F4EE] overflow-hidden">
        <img
          src="/images/dept/dept-corridor-en.jpg"
          alt=""
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-cover opacity-[0.09] pointer-events-none select-none"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-b from-[#F6F4EE]/92 via-[#F6F4EE]/82 to-[#F6F4EE]/95 pointer-events-none"
        />
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <ScrollReveal>
            <div className="text-center max-w-2xl mx-auto mb-12">
              <p className="text-xs font-semibold uppercase tracking-widest text-[#C68B19] mb-2">
                Academic Core
              </p>
              <h2 className="text-2xl sm:text-4xl font-bold text-[#062A4C]">
                What Is Physical Education &amp; Sports Science?
              </h2>
              <p className="mt-3 text-sm sm:text-base text-[#555D66]">
                A multidisciplinary science combining human physiology, biomechanics,
                nutrition, injury rehabilitation, and performance analytics.
              </p>
            </div>
          </ScrollReveal>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {SPORTS_SCIENCE_PILLARS.map((pillar, idx) => {
              const Icon = PILLAR_ICONS[idx % PILLAR_ICONS.length];
              const isOpen = expandedPillar === pillar.code;
              return (
                <div
                  key={pillar.code}
                  className="relative bg-white rounded-2xl border border-[#003B6F]/10 p-6 pb-9 shadow-sm hover:shadow-md transition-shadow flex flex-col"
                >
                  <div className="flex items-center justify-between mb-4">
                    <div className="h-11 w-11 rounded-xl bg-[#003B6F]/8 text-[#003B6F] flex items-center justify-center">
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="font-serif text-xs font-bold text-[#003B6F]/60">
                      {pillar.code}
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-[#062A4C] mb-1">
                    {pillar.title}
                  </h3>
                  <p className="text-xs font-medium text-[#C68B19] mb-2.5">
                    {pillar.subtitle}
                  </p>
                  <p className="text-sm text-[#555D66] leading-relaxed flex-1">
                    {pillar.description}
                  </p>
                  {isOpen && (
                    <div className="mt-3 pt-3 border-t border-slate-100 text-xs font-medium text-[#003B6F]">
                      Courses: {pillar.courses}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => setExpandedPillar(isOpen ? null : pillar.code)}
                    aria-label={`View courses for ${pillar.title}`}
                    className="absolute -bottom-4 left-1/2 -translate-x-1/2 h-8 w-8 rounded-full bg-[#F4C327] hover:bg-[#e5b51f] text-[#002244] shadow flex items-center justify-center"
                  >
                    <ChevronDown
                      className={`h-4 w-4 transition-transform ${isOpen ? "rotate-180" : ""}`}
                    />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* 4. FUTURE SCOPE: BANGLADESH & GLOBAL (Atmospheric Navy Block)         */}
      {/* ===================================================================== */}
      <section id="future" className="relative py-14 bg-[#003B6F] text-white overflow-hidden">
        <img
          src="/images/dept/dept-campus-courtyard.jpg"
          alt=""
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-cover opacity-25 pointer-events-none select-none"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-br from-[#002244]/82 via-[#003B6F]/76 to-[#002D52]/86 pointer-events-none"
        />
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-[#F4C327] mb-1.5">
                Career &amp; Research Pathways
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold">
                Future of Sports Science in Bangladesh &amp; Worldwide
              </h2>
            </div>

            <div className="inline-flex bg-[#002D52] p-1 rounded-full border border-white/15 self-start">
              <button
                type="button"
                onClick={() => setCareerTab("bangladesh")}
                className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-semibold transition-all ${
                  careerTab === "bangladesh"
                    ? "bg-[#F4C327] text-[#002244]"
                    : "text-blue-100 hover:text-white"
                }`}
              >
                <Briefcase className="h-3.5 w-3.5" />
                <span>In Bangladesh</span>
              </button>
              <button
                type="button"
                onClick={() => setCareerTab("global")}
                className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-semibold transition-all ${
                  careerTab === "global"
                    ? "bg-[#F4C327] text-[#002244]"
                    : "text-blue-100 hover:text-white"
                }`}
              >
                <Globe2 className="h-3.5 w-3.5" />
                <span>Global Scope</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {(careerTab === "bangladesh" ? BANGLADESH_CAREERS : GLOBAL_CAREERS).map(
              (item) => (
                <div
                  key={item.role}
                  className="rounded-2xl bg-[#002D52] border border-white/12 p-5"
                >
                  <h3 className="text-sm sm:text-base font-bold text-[#F4C327] mb-1.5">
                    {item.role}
                  </h3>
                  <p className="text-xs sm:text-sm text-blue-100/85 leading-relaxed">
                    {item.detail}
                  </p>
                </div>
              )
            )}
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* 5. PROGRAMS & NOTICES (Simple 3-Column Row)                           */}
      {/* ===================================================================== */}
      <section id="programs" className="py-16 bg-[#F6F4EE]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="rounded-2xl bg-white border border-[#003B6F]/10 p-6 shadow-sm flex flex-col justify-between">
            <div>
              <Badge className="bg-[#003B6F] text-white mb-3">
                4-Year B.Sc. (Hons)
              </Badge>
              <h3 className="text-xl font-bold text-[#062A4C]">
                Undergraduate Degree
              </h3>
              <p className="text-sm text-[#555D66] mt-2 leading-relaxed">
                8-semester Honours program covering Anatomy, Exercise Physiology,
                Sports Nutrition, Biomechanics, Statistics, and Field Coaching
                (1Y2S–4Y1S).
              </p>
            </div>
            <Link
              href="/dashboard/routine"
              className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-[#003B6F] hover:text-[#C68B19]"
            >
              <span>View Class Routine</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="rounded-2xl bg-white border border-[#003B6F]/10 p-6 shadow-sm flex flex-col justify-between">
            <div>
              <Badge className="bg-[#F4C327] text-[#002244] mb-3">
                1-Year M.Sc. (Thesis)
              </Badge>
              <h3 className="text-xl font-bold text-[#062A4C]">
                Postgraduate Research
              </h3>
              <p className="text-sm text-[#555D66] mt-2 leading-relaxed">
                Advanced Biomechanics, Exercise Immunology, Athletic Care &amp;
                Rehabilitation, and supervised M.Sc. thesis research for academic
                &amp; global Ph.D. careers.
              </p>
            </div>
            <Link
              href="/dashboard/teachers"
              className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-[#003B6F] hover:text-[#C68B19]"
            >
              <span>Faculty Supervisors</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {/* Simple Notice Board (Live from Teacher Panel + Official Highlights) */}
          <div className="rounded-2xl bg-white border border-[#003B6F]/10 p-6 shadow-sm flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 mb-3">
                <h3 className="font-serif text-lg font-bold text-[#062A4C]">
                  Department Notice
                </h3>
                <span className="h-2.5 w-2.5 rounded-full bg-[#F4C327]" />
              </div>
              {liveNotices.length > 0 ? (
                <ul className="space-y-2.5 text-xs">
                  {liveNotices.slice(0, 4).map((n) => (
                    <li key={n.id} className="border-b border-slate-100 last:border-0 pb-2 last:pb-0">
                      <span className="font-semibold text-[#003B6F] block">
                        [{n.category}] {n.title}
                      </span>
                      <span className="text-[#555D66] line-clamp-2">{n.body}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <ul className="space-y-3 text-xs">
                  <li>
                    <span className="font-semibold text-[#003B6F]">20 Dec 2026:</span>{" "}
                    Official B.Sc. &amp; M.Sc. Routine (94 weekly slots) active in DeptSync RU.
                  </li>
                  <li>
                    <span className="font-semibold text-[#003B6F]">Incourse &amp; Labs:</span>{" "}
                    Sun–Thu Morning (7–10 AM), Day (10 AM–1 PM) &amp; Afternoon (2–4 PM).
                  </li>
                  <li>
                    <span className="font-semibold text-[#003B6F]">Chairman:</span>{" "}
                    Prof. Dr. M. Matiar Rahman (MR), Dept. of PESS, RU.
                  </li>
                </ul>
              )}
            </div>
            <Link
              href="/login"
              className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-[#003B6F] hover:text-[#C68B19]"
            >
              <span>Teacher Notice Panel</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* 5B. HOW TO JOIN PESS — ADMISSION & PRACTICAL EXAM GUIDE               */}
      {/* ===================================================================== */}
      <section id="admission" className="py-16 bg-white border-t border-[#003B6F]/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl mb-10">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#C68B19] mb-1.5">
              Admission Pathway · ভর্তি নির্দেশিকা
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#062A4C]">
              How to Get Admitted to PESS, University of Rajshahi
            </h2>
            <p className="mt-2 text-sm text-[#555D66]">
              রাজশাহী বিশ্ববিদ্যালয়ের <strong className="text-[#062A4C]">A ইউনিট</strong> ও{" "}
              <strong className="text-[#062A4C]">C ইউনিট</strong> ভর্তি পরীক্ষার OMR উত্তরপত্রে{" "}
              <strong className="text-[#003B6F]">“শারীরিক শিক্ষা ও ক্রীড়া বিজ্ঞান”</strong>{" "}
              অপশনটির বৃত্ত ভরাট করে MCQ পরীক্ষায় উত্তীর্ণ হলেই বাধ্যতামূলক ব্যবহারিক পরীক্ষায় অংশগ্রহণের সুযোগ পাওয়া যায়।
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mb-8">
            {PESS_ADMISSION_GUIDE.steps.map((st) => (
              <div
                key={st.step}
                className="rounded-2xl bg-[#F6F4EE] border border-[#003B6F]/10 p-5"
              >
                <span className="inline-block text-[11px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#003B6F] text-[#F4C327] mb-2.5">
                  {st.step}
                </span>
                <h3 className="text-base font-bold text-[#062A4C]">{st.title}</h3>
                <p className="text-xs font-semibold text-[#C68B19] mt-0.5">{st.bnTitle}</p>
                <p className="text-xs sm:text-sm text-[#555D66] mt-2 leading-relaxed">
                  {st.detail}
                </p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 rounded-2xl bg-[#003B6F] text-white p-6">
              <p className="text-xs font-semibold uppercase tracking-widest text-[#F4C327] mb-1">
                Mandatory Practical Test
              </p>
              <h3 className="text-xl font-bold mb-4">
                4 Practical Exam Events (ব্যবহারিক পরীক্ষার ৪টি ইভেন্ট)
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {PESS_ADMISSION_GUIDE.practicalEvents.map((ev) => (
                  <div
                    key={ev.num}
                    className="rounded-xl bg-[#002D52] border border-white/12 p-4"
                  >
                    <span className="text-[11px] font-extrabold text-[#F4C327]">
                      EVENT {ev.num}
                    </span>
                    <h4 className="text-sm font-bold mt-0.5">{ev.name}</h4>
                    <p className="text-xs text-blue-100/85 mt-1.5 leading-relaxed">
                      {ev.scoring}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5 rounded-2xl bg-[#F6F4EE] border border-[#003B6F]/10 p-6">
              <p className="text-xs font-semibold uppercase tracking-widest text-[#C68B19] mb-1">
                Candidate Checklist
              </p>
              <h3 className="text-lg font-bold text-[#062A4C] mb-3">
                Key Practical Exam Instructions
              </h3>
              <ul className="space-y-2.5 text-xs sm:text-sm text-[#555D66]">
                {PESS_ADMISSION_GUIDE.instructions.map((ins, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 text-[#003B6F] shrink-0 mt-0.5" />
                    <span>{ins}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* 6. FACULTY DIRECTORY (Clean Cards + Qualifications)                   */}
      {/* ===================================================================== */}
      <section id="faculty" className="relative py-16 bg-white border-y border-[#003B6F]/10 overflow-hidden">
        <img
          src="/images/dept/dept-faculty-group.jpg"
          alt=""
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-cover opacity-[0.07] pointer-events-none select-none"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-b from-white/92 via-white/85 to-white/95 pointer-events-none"
        />
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-[#C68B19] mb-1">
                Academic Leadership
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#062A4C]">
                Departmental Faculty &amp; Coaches
              </h2>
            </div>

            <Button
              variant="outline"
              onClick={() => setShowAllFaculty((v) => !v)}
              className="rounded-full border-[#003B6F]/20 text-[#003B6F] hover:bg-[#003B6F] hover:text-white text-xs font-semibold h-9 px-4"
            >
              {showAllFaculty
                ? "Show Core Faculty"
                : `View All (${totalFacultyCount}) Faculty & Coaches`}
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {visibleFaculty.map((member) => (
              <div
                key={member.code + member.name}
                className="rounded-2xl bg-[#F6F4EE]/70 border border-[#003B6F]/10 p-5 hover:bg-white hover:shadow-md transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-3 mb-3">
                    {member.photoUrl ? (
                      <img
                        src={member.photoUrl}
                        alt={member.name}
                        className="h-14 w-14 rounded-full object-cover border-2 border-[#003B6F]/20 shadow-sm shrink-0"
                      />
                    ) : (
                      <div className="h-14 w-14 rounded-full bg-[#003B6F] text-white flex items-center justify-center font-serif font-bold text-sm shrink-0">
                        {member.code}
                      </div>
                    )}
                    <Badge variant="outline" className="text-[10px] bg-white">
                      {member.isChairman ? "Chairman" : "Dept. Faculty"}
                    </Badge>
                  </div>
                  <h3 className="font-serif text-base font-bold text-[#062A4C]">
                    {member.name}
                  </h3>
                  <p className="text-xs font-semibold text-[#C68B19] mt-0.5">
                    {member.designation}
                  </p>
                  <p className="text-xs text-[#555D66] mt-1.5 leading-relaxed">
                    {member.qualification}
                  </p>
                  {member.email && (
                    <p className="text-[11px] text-[#003B6F] mt-1 font-medium">
                      {member.email}
                    </p>
                  )}
                </div>
                <div className="mt-3 pt-2.5 border-t border-[#003B6F]/10 flex items-center justify-between gap-2">
                  <p className="text-[11px] font-medium text-[#003B6F] line-clamp-1">
                    {member.specialization}
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveFaculty(member)}
                    className="shrink-0 text-[11px] font-bold text-[#003B6F] hover:text-[#C68B19] underline"
                  >
                    View CV
                  </button>
                </div>
              </div>
            ))}
          </div>

          {showAllFaculty && (
            <div className="mt-6 grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="rounded-2xl bg-[#F6F4EE] border border-[#003B6F]/10 p-5">
                <h3 className="font-serif text-base font-bold text-[#062A4C] mb-2.5">
                  Part-Time Faculty ({PART_TIME_AND_INSTRUCTORS.partTime.length})
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {PART_TIME_AND_INSTRUCTORS.partTime.map((name) => (
                    <span
                      key={name}
                      className="text-xs px-2.5 py-1 rounded-full bg-white border border-[#003B6F]/10"
                    >
                      {name}
                    </span>
                  ))}
                </div>
              </div>
              <div className="rounded-2xl bg-[#F6F4EE] border border-[#003B6F]/10 p-5">
                <h3 className="font-serif text-base font-bold text-[#062A4C] mb-2.5">
                  Physical Instructors ({PART_TIME_AND_INSTRUCTORS.instructors.length})
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {PART_TIME_AND_INSTRUCTORS.instructors.map((name) => (
                    <span
                      key={name}
                      className="text-xs px-2.5 py-1 rounded-full bg-white border border-[#003B6F]/10"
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
      {/* 7. RESEARCH PAPERS & THESES (Clean Searchable List)                   */}
      {/* ===================================================================== */}
      {/* 6B. DEPARTMENT & CAMPUS GALLERY                                       */}
      {/* ===================================================================== */}
      <section id="gallery" className="py-14 bg-white border-b border-[#003B6F]/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-[#C68B19] mb-1">
                Campus &amp; Department Life
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#062A4C]">
                Inside the Department of PESS, University of Rajshahi
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-[#555D66] max-w-md">
              Real glimpses of our faculty, Computer Lab II, academic corridor, and green campus courtyard. Click any photo to view full size.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            {/* Featured Large Group Photo */}
            <button
              type="button"
              onClick={() => setActivePhoto(DEPT_GALLERY_PHOTOS[0])}
              className="md:col-span-6 group relative rounded-2xl overflow-hidden border border-[#003B6F]/10 shadow-sm text-left h-64 sm:h-80 md:h-[360px]"
            >
              <img
                src={DEPT_GALLERY_PHOTOS[0].src}
                alt={DEPT_GALLERY_PHOTOS[0].title}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#001D38]/85 via-[#001D38]/20 to-transparent" />
              <div className="absolute bottom-0 left-0 right-0 p-5 text-white">
                <span className="inline-block text-[10px] font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#F4C327] text-[#002244] mb-2">
                  Featured
                </span>
                <h3 className="text-base sm:text-lg font-bold">
                  {DEPT_GALLERY_PHOTOS[0].title}
                </h3>
                <p className="text-xs text-blue-100/90 mt-0.5">
                  {DEPT_GALLERY_PHOTOS[0].subtitle}
                </p>
              </div>
            </button>

            {/* 5 Supporting Photos */}
            <div className="md:col-span-6 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-2 gap-4">
              {DEPT_GALLERY_PHOTOS.slice(1).map((photo) => (
                <button
                  key={photo.src}
                  type="button"
                  onClick={() => setActivePhoto(photo)}
                  className="group relative rounded-2xl overflow-hidden border border-[#003B6F]/10 shadow-sm text-left h-40 sm:h-44 md:h-[172px]"
                >
                  <img
                    src={photo.src}
                    alt={photo.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#001D38]/85 via-[#001D38]/15 to-transparent" />
                  <div className="absolute bottom-0 left-0 right-0 p-3 text-white">
                    <h3 className="text-xs sm:text-sm font-bold leading-snug line-clamp-1">
                      {photo.title}
                    </h3>
                    <p className="text-[11px] text-blue-100/80 line-clamp-1">
                      {photo.subtitle}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* 7. RESEARCH PAPERS & THESES (Clean Searchable List)                   */}
      {/* ===================================================================== */}
      <section id="research" className="relative py-16 bg-[#F6F4EE] overflow-hidden">
        <img
          src="/images/dept/dept-corridor-bn.jpg"
          alt=""
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-cover opacity-[0.09] pointer-events-none select-none"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-b from-[#F6F4EE]/92 via-[#F6F4EE]/82 to-[#F6F4EE]/95 pointer-events-none"
        />
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-[#C68B19] mb-1">
                Research Archive
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#062A4C]">
                Published Papers &amp; M.Sc. Theses
              </h2>
            </div>

            <div className="relative w-full sm:w-72">
              <Search className="h-4 w-4 text-[#555D66] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <Input
                value={paperSearch}
                onChange={(e) => setPaperSearch(e.target.value)}
                placeholder="Search papers or authors..."
                className="pl-9 rounded-full bg-white border-[#003B6F]/15 h-9 text-sm"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2 mb-6">
            {DISCIPLINES.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDisciplineFilter(d)}
                className={`px-3.5 py-1 rounded-full text-xs font-semibold transition-all ${
                  disciplineFilter === d
                    ? "bg-[#003B6F] text-white"
                    : "bg-white text-[#555D66] border border-[#003B6F]/10"
                }`}
              >
                {d}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredPapers.map((paper) => (
              <div
                key={paper.id}
                onClick={() => setActivePaper(paper)}
                className="cursor-pointer rounded-2xl bg-white border border-[#003B6F]/10 p-5 shadow-sm hover:shadow-md transition-all flex gap-4 items-start"
              >
                <div className="h-12 w-12 rounded-xl bg-[#003B6F] text-[#F4C327] flex flex-col items-center justify-center shrink-0">
                  <FileText className="h-4 w-4" />
                  <span className="text-[10px] font-bold">{paper.year}</span>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-semibold text-[#C68B19]">
                    {paper.discipline} · {paper.type}
                  </p>
                  <h3 className="text-sm sm:text-base font-bold text-[#062A4C] mt-0.5 leading-snug">
                    {paper.title}
                  </h3>
                  <p className="text-xs text-[#555D66] mt-1">{paper.authors}</p>
                  <span className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[#003B6F]">
                    Read Abstract <ArrowUpRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* 7B. PESS VIDEO SERIES (24 EXPLANATORY VIDEOS — ZERO-BLOAT INDEX)      */}
      {/* ===================================================================== */}
      <section id="videos" className="py-16 bg-white border-t border-[#003B6F]/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-[#C68B19] mb-1">
                PESS Video Series (16:9 HD · 24 Episodes)
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#062A4C]">
                স্পোর্টস সায়েন্স, ক্যারিয়ার ও ভর্তি গাইড ভিডিও সিরিজ
              </h2>
              <p className="text-xs sm:text-sm text-[#555D66] mt-1">
                শিক্ষার্থী ও অভিভাবকদের সব প্রশ্নের উত্তর—২৪টি সংক্ষিপ্ত ভিডিও ও পূর্ণ বাংলা ব্যাখ্যাসহ।
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 mb-6">
            {PESS_VIDEO_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setVideoCategory(cat)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all ${
                  videoCategory === cat
                    ? "bg-[#003B6F] text-white"
                    : "bg-[#F6F4EE] text-[#555D66] border border-[#003B6F]/10 hover:bg-[#003B6F]/5"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {PESS_VIDEOS.filter(
              (v) => videoCategory === "সবগুলো" || v.category === videoCategory
            ).map((vid) => (
              <button
                key={vid.id}
                type="button"
                onClick={() => setActiveVideo(vid)}
                className="text-left group rounded-2xl bg-[#F6F4EE]/70 hover:bg-white border border-[#003B6F]/10 overflow-hidden shadow-sm hover:shadow-md transition-all flex flex-col justify-between"
              >
                <div>
                  {vid.youtubeId && (
                    <div className="relative aspect-video w-full bg-[#001D38] overflow-hidden">
                      <img
                        src={`https://i.ytimg.com/vi/${vid.youtubeId}/hqdefault.jpg`}
                        alt={vid.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                      <div className="absolute inset-0 bg-black/25 group-hover:bg-black/15 transition-colors flex items-center justify-center">
                        <span className="h-12 w-12 rounded-full bg-[#F4C327] text-[#002244] flex items-center justify-center shadow-lg">
                          <Play className="h-5 w-5 fill-current ml-0.5" />
                        </span>
                      </div>
                    </div>
                  )}
                  <div className="p-5">
                    <div className="flex items-center justify-between gap-2 mb-2.5">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#003B6F] text-[#F4C327]">
                        <Play className="h-3 w-3 fill-current" />
                        Episode {String(vid.id).padStart(2, "0")}
                      </span>
                      <span className="text-[11px] font-mono text-[#555D66]">
                        {Math.round(vid.durationSec)}s
                      </span>
                    </div>
                    <p className="text-[11px] font-semibold text-[#C68B19]">{vid.category}</p>
                    <h3 className="text-sm sm:text-base font-bold text-[#062A4C] mt-1 leading-snug group-hover:text-[#003B6F]">
                      {vid.title}
                    </h3>
                    <p className="text-xs text-[#555D66] mt-2 line-clamp-2 leading-relaxed">
                      {vid.script}
                    </p>
                  </div>
                </div>
                <div className="px-5 pb-4">
                  <span className="w-full inline-flex items-center gap-1 text-xs font-bold text-[#003B6F] pt-2.5 border-t border-[#003B6F]/10">
                    {vid.youtubeId || vid.videoUrl ? "Play Full Video Here" : "Watch / Read Script"}{" "}
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* 8. SIMPLE DEEP NAVY FOOTER                                            */}
      {/* ===================================================================== */}
      <footer className="bg-[#002D52] text-white relative mt-auto">
        <button
          type="button"
          onClick={scrollToTop}
          aria-label="Scroll to top"
          className="absolute -top-5 right-6 sm:right-10 h-10 w-10 rounded-full bg-[#F4C327] hover:bg-[#e5b51f] text-[#002244] shadow-lg flex items-center justify-center"
        >
          <ArrowUp className="h-4 w-4" />
        </button>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-full bg-white p-1.5 flex items-center justify-center shrink-0">
              <img
                src="/logo.png"
                alt="PESS RU Logo"
                className="h-7 w-7 object-contain"
              />
            </div>
            <div>
              <p className="font-serif font-bold text-sm sm:text-base">
                Dept. of Physical Education &amp; Sports Science, University of Rajshahi
              </p>
              <p className="text-xs text-blue-200/80 flex items-center gap-3 mt-0.5">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3 w-3 text-[#F4C327]" /> Rajshahi-6205
                </span>
                <span className="inline-flex items-center gap-1">
                  <Mail className="h-3 w-3 text-[#F4C327]" /> pess.office@ru.ac.bd
                </span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs text-blue-100/85">
            <Link href="/login" className="hover:text-[#F4C327]">
              Faculty &amp; CR Login
            </Link>
            <Link href="/dashboard/teachers" className="hover:text-[#F4C327]">
              Teacher Routines
            </Link>
            <Link href="/dashboard/routine" className="hover:text-[#F4C327]">
              Master Routine
            </Link>
            <Link href="/presentation" className="hover:text-[#F4C327] font-semibold text-[#F4C327]">
              Presentation Slides
            </Link>
            <Link href="/register" className="hover:text-[#F4C327]">
              Register
            </Link>
          </div>
        </div>
      </footer>

      {/* RESEARCH ABSTRACT MODAL */}
      <Dialog open={Boolean(activePaper)} onOpenChange={(o) => !o && setActivePaper(null)}>
        <DialogContent className="max-w-2xl">
          {activePaper && (
            <>
              <DialogHeader>
                <div className="flex items-center gap-2 mb-1">
                  <Badge className="bg-[#003B6F] text-white">
                    {activePaper.discipline}
                  </Badge>
                  <Badge variant="outline">{activePaper.type}</Badge>
                  <span className="text-xs text-muted-foreground">{activePaper.year}</span>
                </div>
                <DialogTitle className="text-lg leading-snug text-[#062A4C]">
                  {activePaper.title}
                </DialogTitle>
                <DialogDescription className="text-xs pt-1">
                  {activePaper.authors} · {activePaper.venue}
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 text-sm">
                <div>
                  <h4 className="font-bold text-[#062A4C] mb-1">Abstract</h4>
                  <p className="text-[#555D66] leading-relaxed">{activePaper.abstract}</p>
                </div>
                <div>
                  <h4 className="font-bold text-[#062A4C] mb-1.5">Key Findings</h4>
                  <ul className="space-y-1.5">
                    {activePaper.keyFindings.map((kf) => (
                      <li key={kf} className="flex items-start gap-2 text-xs sm:text-sm text-[#555D66]">
                        <CheckCircle2 className="h-4 w-4 text-[#137A55] shrink-0 mt-0.5" />
                        <span>{kf}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* VIDEO SERIES PLAYER & SCRIPT MODAL */}
      <Dialog open={!!activeVideo} onOpenChange={(o) => !o && setActiveVideo(null)}>
        <DialogContent className="max-w-2xl">
          {activeVideo && (
            <>
              <DialogHeader>
                <div className="flex items-center gap-2 text-xs text-[#C68B19] font-semibold">
                  <span>Episode {String(activeVideo.id).padStart(2, "0")}</span>
                  <span>·</span>
                  <span>{activeVideo.category}</span>
                  <span>·</span>
                  <span>{Math.round(activeVideo.durationSec)}s (16:9 HD)</span>
                </div>
                <DialogTitle className="font-serif text-lg sm:text-xl text-[#062A4C]">
                  {activeVideo.title}
                </DialogTitle>
              </DialogHeader>

              <div className="mt-2 space-y-4">
                {activeVideo.youtubeId ? (
                  <div className="aspect-video w-full overflow-hidden rounded-xl bg-black">
                    <iframe
                      className="w-full h-full"
                      src={`https://www.youtube-nocookie.com/embed/${activeVideo.youtubeId}?autoplay=1&rel=0&modestbranding=1&playsinline=1`}
                      title={activeVideo.title}
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                      allowFullScreen
                    />
                  </div>
                ) : activeVideo.videoUrl ? (
                  <div className="aspect-video w-full overflow-hidden rounded-xl bg-black">
                    <video
                      src={activeVideo.videoUrl}
                      controls
                      autoPlay
                      playsInline
                      className="w-full h-full"
                    />
                  </div>
                ) : (
                  <div className="rounded-xl bg-[#002D52] text-white p-5 flex items-center justify-between gap-4">
                    <div>
                      <p className="text-xs font-bold text-[#F4C327] uppercase tracking-wider">
                        Zero-Storage Cloud Video Slot
                      </p>
                      <p className="text-xs text-blue-100/90 mt-1">
                        File: <code className="font-mono">{activeVideo.filename}</code> ({activeVideo.sizeMb} MB) — Upload to YouTube (unlisted/public) and add its <code className="font-mono">youtubeId</code> in <code className="font-mono">pess-videos.ts</code> to stream with 0 MB server storage.
                      </p>
                    </div>
                  </div>
                )}

                <div className="rounded-xl bg-[#F6F4EE] border border-[#003B6F]/10 p-4">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#003B6F] mb-1.5">
                    সম্পূর্ণ বাংলা স্ক্রিপ্ট ও ব্যাখ্যা
                  </p>
                  <p className="text-xs sm:text-sm text-[#062A4C] leading-relaxed">
                    {activeVideo.script}
                  </p>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* FACULTY CV & PROFILE MODAL */}
      <Dialog open={!!activeFaculty} onOpenChange={(o) => !o && setActiveFaculty(null)}>
        <DialogContent className="max-w-xl">
          {activeFaculty && (
            <>
              <DialogHeader>
                <div className="flex items-center gap-3.5">
                  {activeFaculty.photoUrl && (
                    <img
                      src={activeFaculty.photoUrl}
                      alt={activeFaculty.name}
                      className="h-16 w-16 rounded-full object-cover border-2 border-[#003B6F]/20"
                    />
                  )}
                  <div>
                    <DialogTitle className="font-serif text-lg text-[#062A4C]">
                      {activeFaculty.name}
                    </DialogTitle>
                    <DialogDescription>
                      {activeFaculty.designation} · Dept. of PESS, RU
                    </DialogDescription>
                  </div>
                </div>
              </DialogHeader>
              <div className="space-y-3 text-sm text-[#555D66] mt-2">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#003B6F]">
                    Academic Qualifications
                  </p>
                  <p className="text-xs sm:text-sm text-[#062A4C] mt-0.5">
                    {activeFaculty.qualification}
                  </p>
                </div>
                {activeFaculty.experience && (
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#003B6F]">
                      Position &amp; Experience
                    </p>
                    <p className="text-xs sm:text-sm mt-0.5">{activeFaculty.experience}</p>
                  </div>
                )}
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#003B6F]">
                    Specialization
                  </p>
                  <p className="text-xs sm:text-sm mt-0.5">{activeFaculty.specialization}</p>
                </div>
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#003B6F]">
                    Courses Taught
                  </p>
                  <div className="flex flex-wrap gap-1.5 mt-1">
                    {activeFaculty.coursesTaught.map((c) => (
                      <Badge key={c} variant="outline" className="text-[11px]">
                        {c}
                      </Badge>
                    ))}
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t text-xs">
                  <span>
                    {activeFaculty.email && (
                      <a
                        href={`mailto:${activeFaculty.email}`}
                        className="font-semibold text-[#003B6F] hover:underline"
                      >
                        {activeFaculty.email}
                      </a>
                    )}
                    {activeFaculty.officePhone && ` · ${activeFaculty.officePhone}`}
                  </span>
                  {activeFaculty.profileUrl && (
                    <a
                      href={activeFaculty.profileUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-bold text-[#003B6F] hover:text-[#C68B19]"
                    >
                      RU Official Profile <ArrowUpRight className="h-3.5 w-3.5" />
                    </a>
                  )}
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* DEPARTMENT GALLERY LIGHTBOX */}
      <Dialog open={!!activePhoto} onOpenChange={(o) => !o && setActivePhoto(null)}>
        <DialogContent className="max-w-3xl p-4 sm:p-6">
          {activePhoto && (
            <>
              <DialogHeader>
                <DialogTitle className="font-serif text-lg sm:text-xl text-[#062A4C]">
                  {activePhoto.title}
                </DialogTitle>
                <DialogDescription>{activePhoto.subtitle}</DialogDescription>
              </DialogHeader>
              <div className="mt-2 overflow-hidden rounded-xl border border-slate-200 bg-slate-950">
                <img
                  src={activePhoto.src}
                  alt={activePhoto.title}
                  className="w-full max-h-[70vh] object-contain mx-auto"
                />
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* CAMPUS TOUR MODAL */}
      <Dialog open={tourOpen} onOpenChange={setTourOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-serif text-xl text-[#062A4C]">
              University of Rajshahi · Dept. of PESS
            </DialogTitle>
            <DialogDescription>
              Campus, Sports Science Lab &amp; Athletic Facilities
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 text-sm text-[#555D66]">
            <img
              src="/images/ru-campus-hero.jpg"
              alt="University of Rajshahi Administration Building"
              className="w-full h-44 object-cover rounded-xl"
            />
            <p>
              Academic lectures run Sunday–Thursday across Rooms 303, 304, 406, 413,
              the Sports Science Laboratory, and the RU Central Stadium &amp; Gymnasium.
            </p>
            <div className="flex justify-end gap-2 pt-1">
              <a href="#videos" onClick={() => setTourOpen(false)}>
                <Button
                  variant="outline"
                  className="rounded-full text-xs border-[#003B6F]/30 text-[#003B6F] gap-1.5"
                >
                  <Play className="h-3 w-3 fill-current" />
                  Watch FAQ Videos
                </Button>
              </a>
              <Link href="/login">
                <Button className="rounded-full bg-[#F4C327] hover:bg-[#e5b51f] text-[#002244] font-semibold text-xs">
                  Open DeptSync RU Portal
                </Button>
              </Link>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
