"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { KeyRound, Loader2, LogIn, Phone, Shield, UserCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { InstallPwaButton } from "@/components/pwa/install-pwa-button";
import { useLanguage, useToast } from "@/components/providers/app-providers";

const DEMO_ACCOUNTS = [
  {
    role: "ADMIN",
    label: "Chairman / Admin (MR)",
    name: "Dr. Md. Matiar Rahman",
    phone: "01700000000",
    password: "Password123!",
  },
  {
    role: "TEACHER",
    label: "Habib Sir (HBH)",
    name: "Mr. Haydar Bin Habib",
    phone: "01711000003",
    password: "Password123!",
  },
  {
    role: "TEACHER",
    label: "Teacher (RKR)",
    name: "Mrs. Rajoana Karim Rimi",
    phone: "01711000001",
    password: "Password123!",
  },
  {
    role: "TEACHER",
    label: "Teacher (JH)",
    name: "Mr. G M Jakir Hossain",
    phone: "01711000002",
    password: "Password123!",
  },
  {
    role: "TEACHER",
    label: "Teacher (MAR)",
    name: "Mrs. Mahpara Akther Rifat",
    phone: "01711000004",
    password: "Password123!",
  },
  {
    role: "TEACHER",
    label: "Teacher (RI)",
    name: "Mr. Md. Raihan Islam",
    phone: "01711000005",
    password: "Password123!",
  },
  {
    role: "TEACHER",
    label: "Teacher (MAA)",
    name: "Mr. Md. Al Azim",
    phone: "01711000006",
    password: "Password123!",
  },
  {
    role: "TEACHER",
    label: "Teacher (FRO)",
    name: "Mrs. Farzana Rahman Omi",
    phone: "01711000007",
    password: "Password123!",
  },
  {
    role: "TEACHER",
    label: "Guest Teacher (Psychology)",
    name: "Dr. Nasrin Sultana (Guest)",
    phone: "01711000009",
    password: "Password123!",
  },
  {
    role: "CR",
    label: "CR — 1st Year (1Y2S)",
    name: "Md. Rakibul Islam",
    phone: "01722000001",
    password: "Password123!",
  },
  {
    role: "CR",
    label: "CR — 2nd Year (2Y1S)",
    name: "Sadia Afrin",
    phone: "01722000002",
    password: "Password123!",
  },
  {
    role: "CR",
    label: "CR — 3rd Year (3Y1S)",
    name: "Nusrat Jahan Mim",
    phone: "01722000003",
    password: "Password123!",
  },
  {
    role: "CR",
    label: "CR — 4th Year (4Y1S)",
    name: "Mehedi Hasan",
    phone: "01722000004",
    password: "Password123!",
  },
  {
    role: "CR",
    label: "CR — Master's (MSc)",
    name: "Ariful Islam",
    phone: "01722000005",
    password: "Password123!",
  },
  {
    role: "STUDENT",
    label: "Student — 1st Year (1Y2S)",
    name: "Imran Hossain",
    phone: "01733000001",
    password: "Password123!",
  },
  {
    role: "STUDENT",
    label: "Student — 2nd Year (2Y1S)",
    name: "Mim Akter",
    phone: "01733000002",
    password: "Password123!",
  },
  {
    role: "STUDENT",
    label: "Student — 3rd Year (3Y1S)",
    name: "Tanvir Ahmed",
    phone: "01733000003",
    password: "Password123!",
  },
  {
    role: "STUDENT",
    label: "Student — 4th Year (4Y1S)",
    name: "Farhana Akter",
    phone: "01733000004",
    password: "Password123!",
  },
  {
    role: "STUDENT",
    label: "Student — Master's (MSc)",
    name: "Shakib Al Mamun",
    phone: "01733000005",
    password: "Password123!",
  },
];

export default function LoginPage() {
  const router = useRouter();
  const { toast } = useToast();
  const { t } = useLanguage();

  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleLogin(e: React.FormEvent, overridePhone?: string, overridePass?: string) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: overridePhone ?? phone,
          password: overridePass ?? password,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        toast({
          title: "Sign In Failed",
          description: data.error || "Check your phone number and password",
          variant: "error",
        });
        setLoading(false);
        return;
      }

      toast({
        title: `Welcome, ${data.user.name}!`,
        description: "Redirecting to your DeptSync RU workspace...",
        variant: "success",
      });

      const target =
        data.user.role === "CR"
          ? "/dashboard/cr"
          : data.user.role === "STUDENT"
          ? "/dashboard/student"
          : "/dashboard";
      router.push(target);
      router.refresh();
    } catch {
      toast({
        title: "Network Error",
        description: "Could not reach server. Please try again.",
        variant: "error",
      });
      setLoading(false);
    }
  }

  return (
    <div className="relative min-h-screen flex flex-col justify-center items-center px-4 py-8 bg-[#061D35] overflow-hidden">
      <img
        src="/images/dept/dept-corridor-en.jpg"
        alt=""
        aria-hidden="true"
        className="absolute inset-0 w-full h-full object-cover opacity-20 pointer-events-none select-none"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-b from-[#061D35]/80 via-[#08294A]/75 to-background/95 pointer-events-none"
      />
      <div className="relative z-10 w-full max-w-md space-y-5">
        <div className="flex flex-col items-center text-center space-y-2">
          <Link href="/" className="inline-flex items-center gap-3 rounded-2xl bg-white/95 p-2 shadow-md">
            <img
              src="/logo.png"
              alt="RU PESS Crest"
              className="h-14 w-14 object-contain"
            />
          </Link>
          <h1 className="text-2xl font-extrabold tracking-tight text-white drop-shadow-sm">
            DeptSync RU
          </h1>
          <p className="text-xs sm:text-sm text-blue-100/90">
            Department of Physical Education &amp; Sports Science • University of Rajshahi
          </p>
          <InstallPwaButton variant="outline" size="sm" />
        </div>

        <Card className="shadow-lg border-primary/15">
          <CardHeader className="pb-4">
            <CardTitle>{t("Sign In to Portal", "পোর্টালে লগইন করুন")}</CardTitle>
            <CardDescription>
              {t(
                "Enter your registered BD mobile number (01XXXXXXXXX) and password.",
                "আপনার নিবন্ধিত মোবাইল নম্বর (01XXXXXXXXX) ও পাসওয়ার্ড দিন।"
              )}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleLogin} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-sm font-semibold flex items-center gap-1.5">
                  <Phone className="h-3.5 w-3.5 text-muted-foreground" />
                  {t("Mobile Number (BD)", "মোবাইল নম্বর")}
                </label>
                <Input
                  type="tel"
                  placeholder="01711000001 or +8801711000001"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  required
                  autoComplete="tel"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-semibold flex items-center gap-1.5">
                    <KeyRound className="h-3.5 w-3.5 text-muted-foreground" />
                    {t("Password", "পাসওয়ার্ড")}
                  </label>
                  <Link
                    href="/forgot-password"
                    className="text-xs font-semibold text-cyan-700 dark:text-cyan-400 hover:underline"
                  >
                    {t("Forgot Password?", "পাসওয়ার্ড ভুলে গেছেন?")}
                  </Link>
                </div>
                <Input
                  type="password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  autoComplete="current-password"
                />
              </div>

              <Button type="submit" className="w-full" size="lg" disabled={loading}>
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <LogIn className="h-4 w-4" />
                )}
                {t("Sign In", "লগইন করুন")}
              </Button>
            </form>

            <div className="mt-4 pt-4 border-t text-center text-sm">
              <span className="text-muted-foreground">
                {t("New Faculty Member or Batch CR?", "নতুন শিক্ষক বা CR?")}{" "}
              </span>
              <Link
                href="/register"
                className="font-bold text-primary hover:underline"
              >
                {t("Register via SMS OTP", "OTP দিয়ে রেজিস্ট্রেশন করুন")}
              </Link>
            </div>
          </CardContent>
        </Card>

        {/* Pre-seeded RU Demo Accounts Quick Fill */}
        <Card className="bg-white/95 backdrop-blur-md border-white/25 shadow-lg">
          <CardContent className="p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-wider text-[#062A4C] flex items-center gap-1.5">
                <Shield className="h-3.5 w-3.5 text-cyan-700" />
                1-Click Demo Login (RU Pre-Seeded Accounts)
              </p>
              <Badge variant="outline" className="text-[10px]">
                Password123!
              </Badge>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.phone}
                  type="button"
                  disabled={loading}
                  onClick={(e) => {
                    setPhone(acc.phone);
                    setPassword(acc.password);
                    handleLogin(e, acc.phone, acc.password);
                  }}
                  className="text-left rounded-lg border bg-card p-2.5 hover:border-primary hover:shadow-xs transition text-xs"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-bold text-foreground truncate">
                      {acc.label}
                    </span>
                    <UserCheck className="h-3.5 w-3.5 text-cyan-700 shrink-0" />
                  </div>
                  <p className="text-[11px] text-muted-foreground truncate mt-0.5">
                    {acc.name}
                  </p>
                  <p className="text-[11px] font-mono text-primary mt-0.5">
                    {acc.phone}
                  </p>
                </button>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
