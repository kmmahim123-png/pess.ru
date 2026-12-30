"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  FlaskConical,
  Globe,
  GraduationCap,
  Layers,
  Lock,
  Maximize2,
  Minimize2,
  Printer,
  ShieldCheck,
  Sparkles,
  Users,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";

interface SlideData {
  id: number;
  tag: string;
  title: string;
  subtitle: string;
  accent: string;
  bullets: Array<{ heading: string; detail: string }>;
  highlight?: string;
  metrics?: Array<{ value: string; label: string }>;
}

const SLIDES: SlideData[] = [
  {
    id: 1,
    tag: "UNIVERSITY OF RAJSHAHI · EST. 2015",
    title: "DeptSync RU & Official PESS Digital Platform",
    subtitle:
      "শারীরিক শিক্ষা ও ক্রীড়া বিজ্ঞান বিভাগের (PESS) পূর্ণাঙ্গ পাবলিক ওয়েবসাইট ও স্মার্ট একাডেমিক ম্যানেজমেন্ট PWA অ্যাপ",
    accent: "from-[#062A4C] via-[#0D4785] to-[#082E59]",
    bullets: [
      {
        heading: "Public Portal (লক্ষ লক্ষ ভিজিটরের জন্য)",
        detail:
          "ভর্তি গাইড, ৪টি প্র্যাকটিক্যাল ইভেন্ট, ২৪টি ভিডিও সিরিজ, শিক্ষকদের সিভি ও দেশ-বিদেশের ক্যারিয়ার তথ্য।",
      },
      {
        heading: "DeptSync RU App (শিক্ষক, CR ও স্টুডেন্ট)",
        detail:
          "লাইভ রুটিন, টু-ওয়ে অ্যাপ্রুভাল, AI হাজিরা খাতা স্ক্যানার, স্লাইড হাব ও ডিজিটাল থিসিস সার্ভে।",
      },
      {
        heading: "লাইভ ওয়েবসাইট ও অ্যাপ",
        detail: "https://pess-ru.vercel.app — Android, iPhone ও PC-তে ১-ক্লিকে ইনস্টলযোগ্য।",
      },
    ],
    metrics: [
      { value: "4", label: "Dedicated Role Apps" },
      { value: "24", label: "HD PESS Video Series" },
      { value: "100%", label: "Zero-Leak Privacy" },
      { value: "৳0/mo", label: "Cloud Operating Cost" },
    ],
  },
  {
    id: 2,
    tag: "01 · PROBLEM STATEMENT",
    title: "ডিপার্টমেন্টের দৈনন্দিন ৫টি বড় চ্যালেঞ্জ",
    subtitle: "কাগজের রুটিন, হোয়াটসঅ্যাপ গ্রুপ এবং ম্যানুয়াল খাতার ঝামেলা",
    accent: "from-[#1E293B] via-[#0F172A] to-[#062A4C]",
    bullets: [
      {
        heading: "রুটিন ও রুম ডাবল-বুকিং বিভ্রান্তি",
        detail:
          "ক্লাস বাতিল বা সময় পরিবর্তন হলে সব স্টুডেন্ট সময়মতো জানতে পারে না; ফ্রি রুম খুঁজতে সময় নষ্ট হয়।",
      },
      {
        heading: "একই কোর্সে ২ জন টিচার ও বাইরের ডিপার্টমেন্টের গেস্ট স্যার",
        detail:
          "যৌথ কোর্স ও ভিজিটিং শিক্ষকদের ক্লাস সমন্বয় করা এবং CR-এর সাথে যোগাযোগ রাখা জটিল।",
      },
      {
        heading: "কাগজের হাজিরা খাতা ও থিসিস সার্ভে শিট",
        detail:
          "মাস শেষে পার্সেন্টেজ হিসাব করতে ঘণ্টার পর ঘণ্টা লাগে; থিসিস সার্ভের কাগজ হাতে এন্ট্রি করতে হয়।",
      },
      {
        heading: "সাবজেক্ট সম্পর্কে ভুল ধারণা",
        detail:
          "ভর্তিচ্ছু শিক্ষার্থী ও অভিভাবকরা স্পোর্টস সায়েন্সের বিজ্ঞানভিত্তিক ক্যারিয়ার ও প্র্যাকটিক্যাল পরীক্ষা সম্পর্কে জানে না।",
      },
    ],
  },
  {
    id: 3,
    tag: "02 · PUBLIC DEPARTMENT WEBSITE",
    title: "রাজশাহী বিশ্ববিদ্যালয় PESS-এর আধুনিক পাবলিক ওয়েবসাইট",
    subtitle: "দেশ-বিদেশের শিক্ষার্থী, অভিভাবক ও গবেষকদের জন্য পূর্ণাঙ্গ তথ্যভাণ্ডার",
    accent: "from-[#062A4C] via-[#0A3D6B] to-[#0D4785]",
    bullets: [
      {
        heading: "ভর্তি ও ৪টি প্র্যাকটিক্যাল এক্সাম গাইড",
        detail:
          "রাবি A ও C ইউনিটের OMR বৃত্ত ভরাট থেকে শুরু করে ১০০মি, ২০০/৪০০মি, লং জাম্প ও শট পুটের পূর্ণ নিয়ম।",
      },
      {
        heading: "২৪ পর্বের HD ভিডিও সিরিজ (ওয়েবসাইটের ভেতরেই প্লে)",
        detail:
          "সার্ভার স্টোরেজ 0 MB খরচ করে Privacy YouTube Embed-এ সব প্রশ্নের উত্তর ও বাংলা স্ক্রিপ্ট।",
      },
      {
        heading: "অফিশিয়াল ফ্যাকাল্টি ডিরেক্টরি ও সিভি",
        detail:
          "ডিপার্টমেন্টের সকল শিক্ষকের ছবি, পদবি, শিক্ষাগত যোগ্যতা, অভিজ্ঞতা ও লাইভ ডিপার্টমেন্টাল নোটিশ বোর্ড।",
      },
      {
        heading: "বাংলাদেশ ও বিশ্বে ক্যারিয়ার রোডম্যাপ",
        detail:
          "BKSP, BCB, BFF, BCS থেকে শুরু করে UK NHS, Australia, USA-তে Clinical Exercise Physiologist ও স্কলারশিপ গাইড।",
      },
    ],
  },
  {
    id: 4,
    tag: "03 · SEPARATE ROLE-BASED APPS",
    title: "৪টি আলাদা, ক্লিন ও সহজ রোল-ভিত্তিক পোর্টাল",
    subtitle: "প্রত্যেকে শুধু নিজের প্রয়োজনীয় অপশনই দেখবে — কোনো বাড়তি ঝামেলা নেই",
    accent: "from-[#0D4785] via-[#0B3D75] to-[#07264A]",
    bullets: [
      {
        heading: "Internal Faculty Portal (নিজ ডিপার্টমেন্টের শিক্ষক)",
        detail:
          "আজকের ক্লাস টাইমলাইন, CR প্রস্তাব অনুমোদন, হাজিরা/খাতা AI, ইনকোর্স নম্বর, স্লাইড, ডিউটি ও থিসিস ক্যালেন্ডার।",
      },
      {
        heading: "Guest / External Teacher Portal (বাইরের ডিপার্টমেন্টের স্যার)",
        detail:
          "একদম হালকা ইন্টারফেস — শুধু নিজের ক্লাস রুটিন, রুম অ্যাপ্রুভাল, হাজিরা, স্লাইড ও CR চ্যাট।",
      },
      {
        heading: "Class Representative (CR) Portal",
        detail:
          "ফ্রি রুম খুঁজে স্যারকে প্রস্তাব পাঠানো, স্যারের নোটিশ অ্যাপ্রুভ করা, থিসিস সার্ভে গেটকিপিং ও রুম ইস্যু রিপোর্ট।",
      },
      {
        heading: "Student Portal (ব্যাচ-ভিত্তিক আইসোলেটেড)",
        detail:
          "যেমন 1Y2S-এর স্টুডেন্ট শুধু 1Y2S-এর কনফার্মড রুটিন, নিজের হাজিরা/নম্বর, PDF স্লাইড ও সার্ভে দেখবে।",
      },
    ],
  },
  {
    id: 5,
    tag: "04 · TWO-WAY APPROVAL ENGINE",
    title: "টু-ওয়ে অ্যাপ্রুভাল সিস্টেম (Teacher ⇄ CR → Live)",
    subtitle: "ভুল বা অসম্পূর্ণ কোনো রুটিন নোটিশ কখনোই স্টুডেন্টদের কাছে যাবে না",
    accent: "from-[#064E3B] via-[#047857] to-[#062A4C]",
    bullets: [
      {
        heading: "ফ্লো A — CR রুম ম্যানেজ করলে",
        detail:
          "CR 'Find Free Rooms' দিয়ে কনফ্লিক্ট-ফ্রি রুম বেছে প্রস্তাব পাঠায় → কোর্স টিচার(রা) অ্যাপ্রুভ করেন → শুধু ওই ব্যাচের স্টুডেন্টদের কাছে লাইভ হয়।",
      },
      {
        heading: "ফ্লো B — স্যার/ম্যাম ক্লাস পরিবর্তন করলে",
        detail:
          "টিচার Cancel/Reschedule/Extra সাবমিট করেন → ব্যাচ CR কনফার্ম করেন → স্বয়ংক্রিয়ভাবে ওই ব্যাচের সব স্টুডেন্ট নোটিফিকেশন পায়।",
      },
      {
        heading: "অটো ডাবল-বুকিং প্রতিরোধ",
        detail:
          "সিস্টেম স্বয়ংক্রিয়ভাবে রুম, ব্যাচ এবং টিচারের সময় যাচাই করে — একই সময়ে দুই ক্লাস বসতে দেয় না।",
      },
    ],
    highlight:
      "১ম বর্ষের আপডেট শুধু ১ম বর্ষেই যাবে; অন্য কোনো ব্যাচের স্টুডেন্ট বা টিচার বিরক্ত হবে না।",
  },
  {
    id: 6,
    tag: "05 · CO-TEACHING & GUEST FACULTY",
    title: "১ কোর্সে একাধিক টিচার ও বাইরের ডিপার্টমেন্টের শিক্ষক সমাধান",
    subtitle: "বাস্তব বিশ্ববিদ্যালয়ের একাডেমিক কাঠামো অনুযায়ী ডেটাবেস ডিজাইন",
    accent: "from-[#1E3A8A] via-[#0D4785] to-[#0F172A]",
    bullets: [
      {
        heading: "CourseTeacher জয়েন আর্কিটেকচার",
        detail:
          "একই কোর্সে Lead Teacher ছাড়াও ২য় বা ৩য় Co-Teacher (Part A / Part B / Lab লেবেলসহ) যুক্ত করা যায়।",
      },
      {
        heading: "সকল টিচারের সমান অ্যাক্সেস ও অ্যালার্ট",
        detail:
          "CR কোনো প্রস্তাব পাঠালে সংশ্লিষ্ট সকল টিচারের কাছেই অ্যালার্ট যায়; সবাই হাজিরা, স্লাইড ও সিলেবাস পরিচালনা করতে পারেন।",
      },
      {
        heading: "অ্যাডমিন প্যানেলে ১-ক্লিক কন্ট্রোল",
        detail:
          "চেয়ারম্যান বা অফিস থেকে ৫ সেকেন্ডে Guest Teacher (হোম ডিপার্টমেন্টসহ) ও Co-Teacher অ্যাসাইন করা যায়।",
      },
    ],
  },
  {
    id: 7,
    tag: "06 · AI AUTOMATION & RU ATTENDANCE",
    title: "AI রুটিন পার্সার, খাতা স্ক্যানার ও রাবি অ্যাটেনডেন্স ক্যালকুলেটর",
    subtitle: "প্রবীণ শিক্ষকদের সময় বাঁচাতে স্মার্ট AI অটোমেশন",
    accent: "from-[#312E81] via-[#0D4785] to-[#062A4C]",
    bullets: [
      {
        heading: "৩০ সেকেন্ডে ডিজিটাল হাজিরা + AI খাতা স্ক্যানার",
        detail:
          "অ্যাপে ১-ট্যাপে অনুপস্থিত মার্ক করা যায়, অথবা কাগজের হাজিরা খাতার ছবি তুললে Gemini AI স্বয়ংক্রিয়ভাবে উপস্থিতি চার্টে বসিয়ে দেয়।",
      },
      {
        heading: "স্বয়ংক্রিয় RU Collegiate / Non-Collegiate হিসাব",
        detail:
          "≥৭৫% Collegiate (সবুজ), ৬০–৭৪% Non-Collegiate (হলুদ), <৬০% Dis-Collegiate (লাল) ও অ্যাটেনডেন্স নম্বর অটো-ক্যালকুলেশন।",
      },
      {
        heading: "১-ক্লিকে অফিশিয়াল PDF ও Excel (.xlsx) এক্সপোর্ট",
        detail:
          "রাজশাহী বিশ্ববিদ্যালয়ের ডিপার্টমেন্টাল হেডার ও স্বাক্ষর লাইনসহ প্রিন্ট-রেডি শিট ডাউনলোড।",
      },
      {
        heading: "AI রুটিন ইমপোর্টার",
        detail:
          "PDF বা টেক্সট রুটিন দিলেই AI প্রতিটি টিচার ও ব্যাচের সাপ্তাহিক ক্লাস আলাদা করে লাইভ রুটিনে বসিয়ে দেয়।",
      },
    ],
  },
  {
    id: 8,
    tag: "07 · DIGITAL THESIS & EXPERIMENT HUB",
    title: "থিসিস পেপার ও এক্সপেরিমেন্ট ডেটা কালেকশন সিস্টেম",
    subtitle: "কাগজের সার্ভে শিট বাদ দিয়ে ডিজিটাল CR-অ্যাপ্রুভড ডেটা কালেকশন",
    accent: "from-[#0F766E] via-[#0D4785] to-[#062A4C]",
    bullets: [
      {
        heading: "ক্লিক-টু-অ্যান্সার (MCQ ১–৪) ও লিখিত প্রশ্ন",
        detail:
          "সিনিয়র বা গবেষক নিজের পছন্দমতো অপশন বা লিখিত প্রশ্ন তৈরি করে নির্দিষ্ট ব্যাচের (যেমন 1Y2S) CR-কে রিকোয়েস্ট পাঠাবেন।",
      },
      {
        heading: "CR অ্যাপ্রুভাল গেট",
        detail:
          "CR যাচাই করে অ্যাপ্রুভ করলেই কেবল ওই ব্যাচের সকল স্টুডেন্টের কাছে সার্ভেটি যাবে — স্প্যাম হওয়ার সুযোগ নেই।",
      },
      {
        heading: "Researcher + CR উভয়ের জন্য ডাউনলোড অ্যাক্সেস",
        detail:
          "সব উত্তর একসাথে টেবিলে দেখা যায় এবং বাংলা-সাপোর্টেড UTF-8 CSV (Excel / SPSS রেডি) ১-ক্লিকে ডাউনলোড করা যায়।",
      },
    ],
  },
  {
    id: 9,
    tag: "08 · SLIDE HUB & INSTANT COMMUNICATION",
    title: "স্লাইড হাব, অফলাইন PWA ও তাৎক্ষণিক যোগাযোগ",
    subtitle: "পড়াশোনার উপকরণ ও জরুরি বার্তা সব এক জায়গায়",
    accent: "from-[#062A4C] via-[#1E40AF] to-[#082E59]",
    bullets: [
      {
        heading: "অটো-PDF কনভার্সন ও Year-over-Year Reuse",
        detail:
          "PPTX/DOCX আপলোড করলে PDF হয়ে যায়; পরের বছর নতুন ব্যাচের জন্য ১-ক্লিকে পুরোনো স্লাইড রিইউজ করা যায়।",
      },
      {
        heading: "ক্লাসের পাশেই CR কল, WhatsApp ও জরুরি SMS",
        detail:
          "প্রতিটি ক্লাসের সাথে সেই ব্যাচের CR-এর ডাইরেক্ট কল ও WhatsApp বাটন; CR বদলালে অটোমেটিক নতুন নম্বর আপডেট হয়।",
      },
      {
        heading: "Web Push (Sound + Vibration) ও Offline সাপোর্ট",
        detail:
          "ট্যাব বন্ধ থাকলেও জরুরি ক্লাস ক্যানসেল নোটিফিকেশন শব্দ ও ভাইব্রেশনসহ মোবাইলে পৌঁছায়।",
      },
    ],
  },
  {
    id: 10,
    tag: "09 · ZERO-LEAK SECURITY ARCHITECTURE",
    title: "ব্যাংক-মানের সিকিউরিটি ও তথ্য গোপনীয়তা (Zero-Leak)",
    subtitle: "স্যারদের ও স্টুডেন্টদের ব্যক্তিগত তথ্যের সর্বোচ্চ সুরক্ষা",
    accent: "from-[#7F1D1D] via-[#1E293B] to-[#062A4C]",
    bullets: [
      {
        heading: "সর্বোচ্চ পাসওয়ার্ড ও সেশন নিরাপত্তা",
        detail:
          "Web Crypto PBKDF2-SHA256 হ্যাশিং + HttpOnly/Secure/SameSite JWT কুকি — কোনো টোকেন বা পাসওয়ার্ড কেউ পড়তে পারে না।",
      },
      {
        heading: "Strict Role & Batch Data Isolation",
        detail:
          "স্টুডেন্ট শুধু নিজের রোল ও নিজের ব্যাচের তথ্য দেখে; টিচার শুধু নিজের অ্যাসাইনড কোর্স; অ্যাডমিন ছাড়া কেউ অন্যের ডেটা পায় না।",
      },
      {
        heading: "Brute-Force Rate Limiting, CSP & HSTS",
        detail:
          "লগইন, SMS ও AI এন্ডপয়েন্টে রেট-লিমিট, Content-Security-Policy, HSTS ও Zod সার্ভার-সাইড ভ্যালিডেশন চালু রয়েছে।",
      },
    ],
  },
  {
    id: 11,
    tag: "10 · HIGH-TRAFFIC SCALABILITY",
    title: "লক্ষ লক্ষ ভিজিটর ও হাজার হাজার ইউজারের জন্য স্কেলেবল আর্কিটেকচার",
    subtitle: "Vercel Global Edge CDN + Supabase PostgreSQL + Rust-Powered SWC",
    accent: "from-[#062A4C] via-[#0D4785] to-[#134E4A]",
    bullets: [
      {
        heading: "পাবলিক ওয়েবসাইটে লক্ষ ভিজিটর — মাত্র ২৫ms রেসপন্স",
        detail:
          "Vercel Global Edge CDN + `s-maxage=60, stale-while-revalidate=300` ক্যাশিংয়ের ফলে ১ লক্ষ ভিজিটরেও ডেটাবেস লোড প্রায় শূন্য।",
      },
      {
        heading: "হাজার হাজার সক্রিয় অ্যাপ ইউজার",
        detail:
          "Supabase Transaction Pooler (:6543), ইনডেক্সড PostgreSQL কুয়েরি ও Visibility-Aware পোলিংয়ের ফলে ৮০%+ কম ডেটাবেস খরচ।",
      },
      {
        heading: "কেন Next.js + Rust SWC (এবং কেন আলাদা Rust রি-রাইট নয়)?",
        detail:
          "Next.js-এর কম্পাইলার (SWC) ও এজ রাউটিং ইতিমধ্যেই Rust-এ তৈরি; ফুল-স্ট্যাক Next.js রাখায় জিরো-কস্ট অটো-ডিপ্লয় ও দ্রুত ফিচার আপডেট নিশ্চিত থাকে।",
      },
    ],
  },
  {
    id: 12,
    tag: "11 · LIVE DEMO & ROLLOUT PLAN",
    title: "ডিপার্টমেন্টে চালুর ৩ ধাপের সহজ রোডম্যাপ",
    subtitle: "আজই ব্যবহার শুরু করার জন্য সম্পূর্ণ প্রস্তুত",
    accent: "from-[#062A4C] via-[#0D4785] to-[#082E59]",
    bullets: [
      {
        heading: "ধাপ ১ (১ম সপ্তাহ) — ফ্যাকাল্টি ও CR অনবোর্ডিং",
        detail:
          "৮ জন স্থায়ী শিক্ষক, গেস্ট টিচার ও ৫ ব্যাচের CR অ্যাকাউন্ট সক্রিয় করে মোবাইলে PWA ইনস্টল।",
      },
      {
        heading: "ধাপ ২ (২য় সপ্তাহ) — লাইভ রুটিন ও টু-ওয়ে অ্যাপ্রুভাল",
        detail:
          "সেমিস্টারের ক্লাস রুটিন ও স্লাইড হাব চালু এবং CR-টিচার রুম অ্যাপ্রুভাল ফ্লো শুরু।",
      },
      {
        heading: "ধাপ ৩ (৩য় সপ্তাহ থেকে) — স্টুডেন্ট পোর্টাল ও থিসিস সার্ভে",
        detail:
          "সকল ব্যাচের স্টুডেন্টদের রোল-ভিত্তিক লগইন, ডিজিটাল হাজিরা ও থিসিস ডেটা কালেকশন চালু।",
      },
    ],
    highlight: "ধন্যবাদ! সরাসরি লাইভ ওয়েবসাইট ও ডেমো পোর্টাল দেখতে নিচের বাটনে ক্লিক করুন।",
  },
];

const SLIDE_ICONS = [
  GraduationCap,
  Zap,
  Globe,
  Layers,
  CheckCircle2,
  Users,
  Sparkles,
  FlaskConical,
  BookOpen,
  ShieldCheck,
  Award,
  ClipboardCheck,
];

export default function PresentationPage() {
  const [index, setIndex] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const slide = SLIDES[index];
  const Icon = SLIDE_ICONS[index] || GraduationCap;

  const goNext = useCallback(() => {
    setIndex((i) => Math.min(SLIDES.length - 1, i + 1));
  }, []);

  const goPrev = useCallback(() => {
    setIndex((i) => Math.max(0, i - 1));
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (typeof document === "undefined") return;
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }, []);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" || e.key === " " || e.key === "PageDown") {
        e.preventDefault();
        goNext();
      } else if (e.key === "ArrowLeft" || e.key === "PageUp") {
        e.preventDefault();
        goPrev();
      } else if (e.key === "Home") {
        setIndex(0);
      } else if (e.key === "End") {
        setIndex(SLIDES.length - 1);
      } else if (e.key.toLowerCase() === "f") {
        toggleFullscreen();
      }
    };
    document.addEventListener("fullscreenchange", onFsChange);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("fullscreenchange", onFsChange);
      window.removeEventListener("keydown", onKey);
    };
  }, [goNext, goPrev, toggleFullscreen]);

  return (
    <div className="min-h-screen bg-[#041A30] text-white flex flex-col selection:bg-[#F4C327] selection:text-[#062A4C]">
      {/* Interactive Top Toolbar (hidden when printing) */}
      <header className="print:hidden sticky top-0 z-30 h-14 px-4 sm:px-6 border-b border-white/10 bg-[#041A30]/90 backdrop-blur-md flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <Link
            href="/"
            className="h-8 w-8 rounded-full bg-white p-1 flex items-center justify-center shrink-0"
          >
            <img src="/logo.png" alt="RU PESS" className="h-6 w-6 object-contain" />
          </Link>
          <div className="min-w-0">
            <p className="text-xs sm:text-sm font-bold truncate">
              DeptSync RU · Executive Presentation
            </p>
            <p className="text-[10px] text-white/60 hidden sm:block">
              Use ← / → keys or Spacebar · Press F for Fullscreen
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="text-xs font-mono text-[#F4C327] font-bold px-2">
            {index + 1} / {SLIDES.length}
          </span>
          <Button
            size="sm"
            variant="outline"
            onClick={() => window.print()}
            className="h-8 text-xs bg-white/10 border-white/20 text-white hover:bg-white/20 hover:text-white"
          >
            <Printer className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Print / PDF</span>
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={toggleFullscreen}
            className="h-8 text-xs bg-white/10 border-white/20 text-white hover:bg-white/20 hover:text-white"
          >
            {isFullscreen ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
            <span className="hidden sm:inline">
              {isFullscreen ? "Exit" : "Fullscreen"}
            </span>
          </Button>
          <Button
            asChild
            size="sm"
            className="h-8 text-xs bg-[#F4C327] text-[#062A4C] hover:bg-[#e5b520] font-bold"
          >
            <Link href="/login">
              Live Demo <ExternalLink className="h-3 w-3" />
            </Link>
          </Button>
        </div>
      </header>

      {/* ACTIVE INTERACTIVE SLIDE (Screen Mode) */}
      <main className="print:hidden flex-1 flex flex-col items-center justify-center p-4 sm:p-8">
        <div
          className={`w-full max-w-5xl rounded-3xl bg-gradient-to-br ${slide.accent} border border-white/15 shadow-2xl p-6 sm:p-10 lg:p-12 relative overflow-hidden`}
        >
          {/* Decorative academic glow */}
          <div className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-[#F4C327]/10 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-sky-400/10 blur-3xl" />

          <div className="relative z-10 space-y-6">
            <div className="flex items-center justify-between gap-4">
              <span className="inline-flex items-center gap-2 text-[11px] sm:text-xs font-bold uppercase tracking-widest text-[#F4C327] bg-white/10 px-3 py-1 rounded-full border border-[#F4C327]/30">
                <Icon className="h-3.5 w-3.5" />
                {slide.tag}
              </span>
              <span className="text-xs font-mono text-white/50">
                Slide {String(slide.id).padStart(2, "0")}
              </span>
            </div>

            <div className="space-y-2">
              <h1 className="text-2xl sm:text-4xl lg:text-[42px] font-extrabold tracking-tight leading-tight text-white">
                {slide.title}
              </h1>
              <p className="text-sm sm:text-lg text-white/80 leading-relaxed max-w-3xl">
                {slide.subtitle}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4 pt-2">
              {slide.bullets.map((b, i) => (
                <div
                  key={i}
                  className="rounded-2xl bg-white/[0.08] backdrop-blur-sm border border-white/12 p-4 sm:p-5 space-y-1.5"
                >
                  <h3 className="text-sm sm:text-base font-bold text-[#F4C327] flex items-center gap-2">
                    <span className="h-5 w-5 rounded-full bg-[#F4C327]/20 text-[#F4C327] text-xs flex items-center justify-center shrink-0">
                      {i + 1}
                    </span>
                    {b.heading}
                  </h3>
                  <p className="text-xs sm:text-sm text-white/85 leading-relaxed">
                    {b.detail}
                  </p>
                </div>
              ))}
            </div>

            {slide.metrics && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                {slide.metrics.map((m, i) => (
                  <div
                    key={i}
                    className="rounded-2xl bg-black/25 border border-white/10 p-3.5 text-center"
                  >
                    <p className="text-2xl sm:text-3xl font-extrabold text-[#F4C327]">
                      {m.value}
                    </p>
                    <p className="text-[11px] text-white/75 mt-0.5">{m.label}</p>
                  </div>
                ))}
              </div>
            )}

            {slide.highlight && (
              <div className="rounded-2xl bg-[#F4C327]/15 border border-[#F4C327]/40 px-4 py-3 text-xs sm:text-sm font-semibold text-[#FDE68A] flex items-center gap-2.5">
                <Lock className="h-4 w-4 shrink-0 text-[#F4C327]" />
                <span>{slide.highlight}</span>
              </div>
            )}

            {slide.id === SLIDES.length && (
              <div className="flex flex-wrap gap-3 pt-2">
                <Button
                  asChild
                  className="bg-[#F4C327] text-[#062A4C] hover:bg-[#e5b520] font-bold"
                >
                  <Link href="/">Open Public PESS Website →</Link>
                </Button>
                <Button
                  asChild
                  variant="outline"
                  className="bg-white/10 border-white/25 text-white hover:bg-white/20 hover:text-white"
                >
                  <Link href="/login">Open DeptSync RU Login →</Link>
                </Button>
              </div>
            )}
          </div>
        </div>

        {/* Bottom Navigation Bar */}
        <div className="w-full max-w-5xl mt-5 flex flex-wrap items-center justify-between gap-3">
          <Button
            variant="outline"
            onClick={goPrev}
            disabled={index === 0}
            className="bg-white/10 border-white/20 text-white hover:bg-white/20 hover:text-white disabled:opacity-35"
          >
            <ArrowLeft className="h-4 w-4" />
            Previous
          </Button>

          <div className="flex items-center gap-1.5 flex-wrap justify-center">
            {SLIDES.map((s, i) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setIndex(i)}
                aria-label={`Go to slide ${i + 1}`}
                className={`h-2.5 rounded-full transition-all ${
                  i === index
                    ? "w-7 bg-[#F4C327]"
                    : "w-2.5 bg-white/25 hover:bg-white/50"
                }`}
              />
            ))}
          </div>

          <Button
            onClick={goNext}
            disabled={index === SLIDES.length - 1}
            className="bg-[#F4C327] text-[#062A4C] hover:bg-[#e5b520] font-bold disabled:opacity-35"
          >
            Next
            <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      </main>

      {/* PRINT / SAVE-AS-PDF VIEW: Renders all 12 slides cleanly one per page */}
      <div className="hidden print:block bg-white text-[#062A4C]">
        {SLIDES.map((s) => (
          <section
            key={s.id}
            className="p-8 border-b break-after-page min-h-[95vh] flex flex-col justify-between"
          >
            <div className="space-y-4">
              <p className="text-xs font-bold uppercase tracking-widest text-[#C68B19]">
                {s.tag} · Slide {s.id}/{SLIDES.length}
              </p>
              <h1 className="text-3xl font-extrabold text-[#062A4C]">{s.title}</h1>
              <p className="text-base text-slate-600">{s.subtitle}</p>
              <div className="grid grid-cols-2 gap-4 pt-4">
                {s.bullets.map((b, i) => (
                  <div key={i} className="rounded-xl border border-slate-200 p-4">
                    <h3 className="font-bold text-sm text-[#0D4785]">
                      {i + 1}. {b.heading}
                    </h3>
                    <p className="text-xs text-slate-700 mt-1 leading-relaxed">
                      {b.detail}
                    </p>
                  </div>
                ))}
              </div>
              {s.highlight && (
                <p className="rounded-xl bg-amber-50 border border-amber-300 p-3 text-xs font-semibold text-amber-900">
                  {s.highlight}
                </p>
              )}
            </div>
            <p className="text-[11px] text-slate-400 pt-6">
              DeptSync RU · Department of Physical Education &amp; Sports Science, University of Rajshahi · https://pess-ru.vercel.app
            </p>
          </section>
        ))}
      </div>
    </div>
  );
}
