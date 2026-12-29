"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  Loader2,
  MessageSquareCode,
  Phone,
  ShieldCheck,
  UserPlus,
} from "lucide-react";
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
import { useToast } from "@/components/providers/app-providers";
import { bengaliToEnglishDigits } from "@/lib/phone";

interface BatchItem {
  id: string;
  name: string;
  session: string;
  yearSemester: string;
}

export default function RegisterPage() {
  const router = useRouter();
  const { toast } = useToast();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [batches, setBatches] = useState<BatchItem[]>([]);
  const [loading, setLoading] = useState(false);

  // Step 1 fields
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState<"TEACHER" | "CR" | "STUDENT">("TEACHER");
  const [batchId, setBatchId] = useState("");

  // Step 2 fields
  const [otp, setOtp] = useState("");
  const [devOtpHint, setDevOtpHint] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const [verificationToken, setVerificationToken] = useState("");

  // Step 3 fields
  const [name, setName] = useState("");
  const [designation, setDesignation] = useState("Assistant Professor");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  useEffect(() => {
    fetch("/api/batches")
      .then((r) => r.json())
      .then((d) => {
        if (d.ok && Array.isArray(d.batches)) {
          setBatches(d.batches);
          if (d.batches[0]) setBatchId(d.batches[0].id);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((c) => (c > 0 ? c - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  useEffect(() => {
    if (role === "TEACHER") {
      setDesignation("Assistant Professor");
    } else {
      setDesignation("Class Representative (Roll: )");
    }
  }, [role]);

  async function handleSendOtp(e?: React.FormEvent) {
    if (e) e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/auth/send-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone,
          purpose: "REGISTER",
          role,
          batchId: role === "CR" ? batchId : null,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        if (data.retryAfterSeconds) setCooldown(data.retryAfterSeconds);
        toast({
          title: "Could Not Send OTP",
          description: data.error || "Please verify your mobile number",
          variant: "error",
        });
        setLoading(false);
        return;
      }

      setPhone(data.phone);
      setCooldown(data.resendCooldownSeconds || 60);
      setDevOtpHint(data.devOtp || null);
      setStep(2);
      toast({
        title: "6-Digit OTP Sent!",
        description:
          data.smsMode === "mock"
            ? `Mock SMS Mode active — OTP: ${data.devOtp}`
            : `SMS sent to ${data.phone}. Valid for 5 minutes.`,
        variant: "success",
      });
    } catch {
      toast({
        title: "Network Error",
        description: "Unable to send OTP right now.",
        variant: "error",
      });
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/auth/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone,
          otp: otp.trim(),
          purpose: "REGISTER",
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        toast({
          title: "OTP Verification Failed",
          description: data.error || "Incorrect or expired OTP",
          variant: "error",
        });
        setLoading(false);
        return;
      }

      setVerificationToken(data.verificationToken);
      setStep(3);
      toast({
        title: "Mobile Verified!",
        description: "Complete your academic profile and password.",
        variant: "success",
      });
    } catch {
      toast({
        title: "Network Error",
        description: "Failed to verify OTP.",
        variant: "error",
      });
    } finally {
      setLoading(false);
    }
  }

  async function handleCompleteProfile(e: React.FormEvent) {
    e.preventDefault();
    if (password !== confirmPassword) {
      toast({
        title: "Passwords Do Not Match",
        description: "Please ensure both password fields match.",
        variant: "error",
      });
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone,
          verificationToken,
          name,
          designation,
          password,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        toast({
          title: "Registration Error",
          description: data.error || "Could not create account",
          variant: "error",
        });
        setLoading(false);
        return;
      }

      toast({
        title: "Account Created!",
        description: `Welcome to DeptSync RU, ${data.user.name}.`,
        variant: "success",
      });
      router.push(
        data.user.role === "CR"
          ? "/dashboard/cr"
          : data.user.role === "STUDENT"
          ? "/dashboard/student"
          : "/dashboard"
      );
      router.refresh();
    } catch {
      toast({
        title: "Network Error",
        description: "Could not complete registration.",
        variant: "error",
      });
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col justify-center items-center px-4 py-8 bg-gradient-to-b from-primary/[0.05] to-background">
      <div className="w-full max-w-md space-y-5">
        <div className="flex flex-col items-center text-center space-y-2">
          <Link href="/">
            <img src="/logo.png" alt="RU PESS" className="h-14 w-14 object-contain" />
          </Link>
          <h1 className="text-2xl font-extrabold">Create DeptSync RU Account</h1>
          <p className="text-xs text-muted-foreground">
            3-Step Mobile OTP Verification • Dept. of PESS, Rajshahi University
          </p>
        </div>

        {/* Step Progress Indicator */}
        <div className="grid grid-cols-3 gap-2 text-xs font-bold">
          {[
            { n: 1, label: "1. Phone & Role" },
            { n: 2, label: "2. Verify OTP" },
            { n: 3, label: "3. Profile" },
          ].map((s) => (
            <div
              key={s.n}
              className={`rounded-lg py-2 px-2.5 text-center border ${
                step === s.n
                  ? "bg-primary text-primary-foreground border-primary"
                  : step > s.n
                  ? "bg-emerald-100 text-emerald-900 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300"
                  : "bg-card text-muted-foreground"
              }`}
            >
              {s.label}
            </div>
          ))}
        </div>

        <Card className="shadow-lg">
          <CardHeader className="pb-4">
            <CardTitle>
              {step === 1
                ? "Step 1: Select Role & Mobile Number"
                : step === 2
                ? "Step 2: Enter 6-Digit SMS OTP"
                : "Step 3: Academic Profile & Password"}
            </CardTitle>
            <CardDescription>
              {step === 1
                ? "We will send a 6-digit verification code to your Bangladesh mobile number."
                : step === 2
                ? `Code sent to ${phone}. Expires in 5 minutes.`
                : "Set your official name, RU designation/roll, and login password."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {step === 1 && (
              <form onSubmit={handleSendOtp} className="space-y-4">
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setRole("TEACHER")}
                    className={`rounded-xl border p-2.5 text-left transition ${
                      role === "TEACHER"
                        ? "border-primary bg-primary/5 ring-2 ring-primary"
                        : "hover:border-primary/40"
                    }`}
                  >
                    <p className="font-bold text-xs sm:text-sm">Teacher</p>
                    <p className="text-[10px] text-muted-foreground mt-0.5">
                      Faculty
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setRole("CR")}
                    className={`rounded-xl border p-2.5 text-left transition ${
                      role === "CR"
                        ? "border-primary bg-primary/5 ring-2 ring-primary"
                        : "hover:border-primary/40"
                    }`}
                  >
                    <p className="font-bold text-xs sm:text-sm">Batch CR</p>
                    <p className="text-[10px] text-muted-foreground mt-0.5">
                      Representative
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setRole("STUDENT")}
                    className={`rounded-xl border p-2.5 text-left transition ${
                      role === "STUDENT"
                        ? "border-primary bg-primary/5 ring-2 ring-primary"
                        : "hover:border-primary/40"
                    }`}
                  >
                    <p className="font-bold text-xs sm:text-sm">Student</p>
                    <p className="text-[10px] text-muted-foreground mt-0.5">
                      B.Sc. / M.Sc.
                    </p>
                  </button>
                </div>

                {(role === "CR" || role === "STUDENT") && (
                  <div className="space-y-1.5">
                    <label className="text-sm font-semibold">
                      Select Your Batch / Session
                    </label>
                    <select
                      value={batchId}
                      onChange={(e) => setBatchId(e.target.value)}
                      className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
                      required
                    >
                      {batches.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name} — {b.yearSemester}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="space-y-1.5">
                  <label className="text-sm font-semibold flex items-center gap-1.5">
                    <Phone className="h-3.5 w-3.5 text-muted-foreground" />
                    BD Mobile Number
                  </label>
                  <Input
                    type="tel"
                    placeholder="017XXXXXXXX"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    required
                  />
                </div>

                <Button type="submit" className="w-full" size="lg" disabled={loading}>
                  {loading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <MessageSquareCode className="h-4 w-4" />
                  )}
                  Send 6-Digit OTP via SMS
                </Button>
              </form>
            )}

            {step === 2 && (
              <form onSubmit={handleVerifyOtp} className="space-y-4">
                {devOtpHint && (
                  <div className="rounded-xl border border-cyan-400 bg-cyan-50/80 dark:bg-cyan-950/50 p-3 flex items-center justify-between gap-2">
                    <div className="text-xs">
                      <p className="font-bold text-cyan-900 dark:text-cyan-200">
                        Mock SMS Dev Mode OTP:{" "}
                        <span className="font-mono text-sm underline">
                          {devOtpHint}
                        </span>
                      </p>
                      <p className="text-cyan-800/80 dark:text-cyan-300/80">
                        Switch SMS_PROVIDER_MODE=live in .env for live BulkSMSBD
                      </p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="teal"
                      onClick={() => setOtp(devOtpHint)}
                    >
                      Auto-Fill
                    </Button>
                  </div>
                )}

                <div className="space-y-1.5">
                  <label className="text-sm font-semibold">Enter 6-Digit OTP</label>
                  <Input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    placeholder="123456"
                    value={otp}
                    onChange={(e) =>
                      setOtp(bengaliToEnglishDigits(e.target.value).replace(/\D/g, ""))
                    }
                    className="text-center text-xl tracking-[0.4em] font-mono font-bold"
                    required
                  />
                </div>

                <Button
                  type="submit"
                  className="w-full"
                  size="lg"
                  disabled={loading || otp.length !== 6}
                >
                  {loading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <ShieldCheck className="h-4 w-4" />
                  )}
                  Verify OTP
                </Button>

                <div className="flex items-center justify-between text-xs pt-1">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" /> Change Number
                  </button>
                  <button
                    type="button"
                    disabled={cooldown > 0 || loading}
                    onClick={() => handleSendOtp()}
                    className="font-semibold text-primary disabled:opacity-50"
                  >
                    {cooldown > 0 ? `Resend OTP in ${cooldown}s` : "Resend OTP"}
                  </button>
                </div>
              </form>
            )}

            {step === 3 && (
              <form onSubmit={handleCompleteProfile} className="space-y-4">
                <div className="flex items-center gap-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 px-3 py-2 text-xs text-emerald-800 dark:text-emerald-300">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>Verified Phone: {phone}</span>
                  <Badge variant="success" className="ml-auto">
                    {role}
                  </Badge>
                </div>

                <div className="space-y-1.5">
                  <label className="text-sm font-semibold">Full Name</label>
                  <Input
                    placeholder={
                      role === "TEACHER"
                        ? "e.g. Dr. Md. Rafiqul Islam"
                        : "e.g. Md. Shakil Hossain"
                    }
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-sm font-semibold">
                    {role === "TEACHER"
                      ? "Academic Designation"
                      : "CR Roll Number / Title"}
                  </label>
                  {role === "TEACHER" ? (
                    <select
                      value={designation}
                      onChange={(e) => setDesignation(e.target.value)}
                      className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
                    >
                      <option value="Professor">Professor</option>
                      <option value="Associate Professor">
                        Associate Professor
                      </option>
                      <option value="Assistant Professor">
                        Assistant Professor
                      </option>
                      <option value="Lecturer">Lecturer</option>
                    </select>
                  ) : (
                    <Input
                      placeholder="e.g. Class Representative (Roll: 2210876105)"
                      value={designation}
                      onChange={(e) => setDesignation(e.target.value)}
                      required
                    />
                  )}
                </div>

                <div className="space-y-1.5">
                  <label className="text-sm font-semibold">
                    Set Password (min 6 chars)
                  </label>
                  <Input
                    type="password"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    minLength={6}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-sm font-semibold">Confirm Password</label>
                  <Input
                    type="password"
                    placeholder="••••••••"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    minLength={6}
                    required
                  />
                </div>

                <Button type="submit" className="w-full" size="lg" disabled={loading}>
                  {loading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <UserPlus className="h-4 w-4" />
                  )}
                  Complete Registration
                </Button>
              </form>
            )}

            <div className="mt-4 pt-4 border-t text-center text-sm">
              <span className="text-muted-foreground">Already have an account? </span>
              <Link href="/login" className="font-bold text-primary hover:underline">
                Sign In
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
