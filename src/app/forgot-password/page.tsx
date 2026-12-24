"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  KeyRound,
  Loader2,
  MessageSquareCode,
  Phone,
  ShieldCheck,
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
import { useToast } from "@/components/providers/app-providers";
import { bengaliToEnglishDigits } from "@/lib/phone";

export default function ForgotPasswordPage() {
  const router = useRouter();
  const { toast } = useToast();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [devOtpHint, setDevOtpHint] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const [verificationToken, setVerificationToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setInterval(() => setCooldown((c) => (c > 0 ? c - 1 : 0)), 1000);
    return () => clearInterval(t);
  }, [cooldown]);

  async function sendResetOtp(e?: React.FormEvent) {
    if (e) e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/auth/send-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, purpose: "RESET" }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        if (data.retryAfterSeconds) setCooldown(data.retryAfterSeconds);
        toast({
          title: "Cannot Send Reset OTP",
          description: data.error || "Check mobile number",
          variant: "error",
        });
        return;
      }
      setPhone(data.phone);
      setDevOtpHint(data.devOtp || null);
      setCooldown(data.resendCooldownSeconds || 60);
      setStep(2);
      toast({
        title: "Reset OTP Dispatched",
        description: data.devOtp
          ? `Mock SMS Mode OTP: ${data.devOtp}`
          : "Check your phone for the 6-digit reset OTP.",
        variant: "success",
      });
    } catch {
      toast({
        title: "Network Error",
        description: "Unable to send recovery OTP right now.",
        variant: "error",
      });
    } finally {
      setLoading(false);
    }
  }

  async function verifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/auth/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, otp: otp.trim(), purpose: "RESET" }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        toast({
          title: "Invalid OTP",
          description: data.error || "Try again",
          variant: "error",
        });
        return;
      }
      setVerificationToken(data.verificationToken);
      setStep(3);
    } catch {
      toast({
        title: "Network Error",
        description: "Unable to verify OTP right now.",
        variant: "error",
      });
    } finally {
      setLoading(false);
    }
  }

  async function saveNewPassword(e: React.FormEvent) {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      toast({
        title: "Passwords Do Not Match",
        description: "Please ensure both password fields match.",
        variant: "error",
      });
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, verificationToken, newPassword }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        toast({
          title: "Reset Failed",
          description: data.error || "Could not reset password",
          variant: "error",
        });
        return;
      }
      toast({
        title: "Password Updated!",
        description: "You are now signed in with your new password.",
        variant: "success",
      });
      router.push(data.user.role === "CR" ? "/dashboard/cr" : "/dashboard");
      router.refresh();
    } catch {
      toast({
        title: "Network Error",
        description: "Unable to reset password right now.",
        variant: "error",
      });
    } finally {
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
          <h1 className="text-2xl font-extrabold">Reset Password via OTP</h1>
          <p className="text-xs text-muted-foreground">
            DeptSync RU • BulkSMSBD OTP Recovery
          </p>
        </div>

        <Card className="shadow-lg">
          <CardHeader>
            <CardTitle>
              {step === 1
                ? "Enter Registered Mobile Number"
                : step === 2
                ? "Verify 6-Digit SMS OTP"
                : "Set New Password"}
            </CardTitle>
            <CardDescription>
              {step === 1
                ? "We will send a 6-digit password recovery code via SMS."
                : step === 2
                ? `Recovery OTP sent to ${phone}`
                : "Choose a strong new password for your account."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {step === 1 && (
              <form onSubmit={sendResetOtp} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-sm font-semibold flex items-center gap-1.5">
                    <Phone className="h-3.5 w-3.5" /> BD Mobile Number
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
                  Send Recovery OTP
                </Button>
              </form>
            )}

            {step === 2 && (
              <form onSubmit={verifyOtp} className="space-y-4">
                {devOtpHint && (
                  <div className="rounded-lg border border-cyan-400 bg-cyan-50/80 dark:bg-cyan-950/50 p-3 flex items-center justify-between text-xs">
                    <span>
                      Mock SMS OTP: <strong className="font-mono">{devOtpHint}</strong>
                    </span>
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
                    onClick={() => sendResetOtp()}
                    className="font-semibold text-primary disabled:opacity-50"
                  >
                    {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend OTP"}
                  </button>
                </div>
              </form>
            )}

            {step === 3 && (
              <form onSubmit={saveNewPassword} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-sm font-semibold flex items-center gap-1.5">
                    <KeyRound className="h-3.5 w-3.5" /> New Password
                  </label>
                  <Input
                    type="password"
                    placeholder="Minimum 6 characters"
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-semibold">Confirm New Password</label>
                  <Input
                    type="password"
                    placeholder="Re-enter new password"
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                  />
                </div>
                <Button type="submit" className="w-full" size="lg" disabled={loading}>
                  {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                  Save Password &amp; Sign In
                </Button>
              </form>
            )}

            <div className="mt-4 pt-4 border-t text-center text-sm">
              <Link href="/login" className="font-bold text-primary hover:underline">
                &larr; Back to Sign In
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
