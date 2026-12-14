// src/app/(auth)/forgot-password/verify/page.tsx
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, MailCheck, RefreshCw, ShieldCheck } from "lucide-react";
import AuthAlert from "@/components/auth/AuthAlert";
import AuthHeader from "@/components/auth/AuthHeader";
import AuthShell from "@/components/auth/AuthShell";
import AuthSubmitButton from "@/components/auth/AuthSubmitButton";
import OtpInput from "@/components/auth/OtpInput";
import {
  RESET_EMAIL_STORAGE_KEY,
  RESET_TOKEN_STORAGE_KEY,
} from "@/lib/resetFlow";

const RESEND_COOLDOWN_SECONDS = 60;

function formatCountdown(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return `${minutes}:${remainder.toString().padStart(2, "0")}`;
}

export default function VerifyResetOtpPage() {
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [countdown, setCountdown] = useState(RESEND_COOLDOWN_SECONDS);
  const router = useRouter();

  useEffect(() => {
    const storedEmail = window.sessionStorage.getItem(RESET_EMAIL_STORAGE_KEY);
    if (!storedEmail) {
      router.replace("/forgot-password");
      return;
    }
    const timer = window.setTimeout(() => setEmail(storedEmail), 0);
    return () => window.clearTimeout(timer);
  }, [router]);

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = window.setTimeout(
      () => setCountdown((current) => Math.max(0, current - 1)),
      1000
    );
    return () => window.clearTimeout(timer);
  }, [countdown]);

  const handleVerify = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (loading) return;

    setError("");
    setNotice("");

    if (otp.length !== 6) {
      setError("Enter the complete 6-digit verification code.");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch("/api/auth/verify-reset-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, otp }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        setError(
          data.error || "We couldn't verify that code. Please check it and try again."
        );
        return;
      }

      if (typeof data.resetToken !== "string" || !data.resetToken) {
        setError("We couldn't start the password reset. Please request a new code.");
        return;
      }

      window.sessionStorage.setItem(RESET_TOKEN_STORAGE_KEY, data.resetToken);
      router.push("/forgot-password/reset");
    } catch {
      setError("We couldn't reach the server. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (resending || countdown > 0 || !email) return;

    setError("");
    setNotice("");
    setResending(true);

    try {
      const response = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        setError(
          data.error || "We couldn't send a new code. Please try again shortly."
        );
        if (typeof data.retryAfterSeconds === "number") {
          setCountdown(Math.max(1, Math.round(data.retryAfterSeconds)));
        }
        return;
      }

      setOtp("");
      setCountdown(
        typeof data.resendAfterSeconds === "number"
          ? Math.max(1, Math.round(data.resendAfterSeconds))
          : RESEND_COOLDOWN_SECONDS
      );
      setNotice("A new verification code has been sent to your email.");
    } catch {
      setError("We couldn't reach the server. Check your connection and try again.");
    } finally {
      setResending(false);
    }
  };

  return (
    <AuthShell>
      <div className="space-y-5 sm:space-y-6">
        <AuthHeader
          eyebrow="Verify your email"
          title="Enter your verification code"
          description={
            email
              ? `We sent a 6-digit code to ${email}. It expires in 5 minutes.`
              : "We sent a 6-digit code to your email address. It expires in 5 minutes."
          }
        />

        {error && <AuthAlert message={error} onDismiss={() => setError("")} />}
        {notice && (
          <AuthAlert
            variant="success"
            message={notice}
            onDismiss={() => setNotice("")}
          />
        )}

        <form onSubmit={handleVerify} noValidate className="space-y-5 sm:space-y-6">
          <div>
            <div className="mb-2 flex items-center justify-between gap-3">
              <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-neutral-500">
                Verification code
              </span>
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-neutral-400">
                <MailCheck className="h-3.5 w-3.5" strokeWidth={1.8} aria-hidden="true" />
                6 digits
              </span>
            </div>
            <OtpInput
              value={otp}
              onChange={setOtp}
              disabled={loading}
              invalid={Boolean(error)}
            />
          </div>

          <AuthSubmitButton
            loading={loading}
            label="Verify code"
            loadingLabel="Verifying…"
            disabled={otp.length !== 6}
          />

          <div className="flex flex-col items-center gap-2 text-center">
            {countdown > 0 ? (
              <p className="text-[11px] font-semibold text-neutral-400">
                Resend code in{" "}
                <span className="tabular-nums text-neutral-700">
                  {formatCountdown(countdown)}
                </span>
              </p>
            ) : (
              <button
                type="button"
                onClick={handleResend}
                disabled={resending}
                className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-neutral-950 underline decoration-neutral-300 underline-offset-4 transition hover:decoration-neutral-950 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${resending ? "animate-spin" : ""}`}
                  strokeWidth={2}
                  aria-hidden="true"
                />
                {resending ? "Sending…" : "Resend code"}
              </button>
            )}
          </div>
        </form>

        <div className="space-y-4 border-t border-neutral-100 pt-4 sm:space-y-5 sm:pt-5">
          <Link
            href="/forgot-password"
            className="group flex items-center justify-center gap-1.5 text-xs font-bold text-neutral-950"
          >
            <ArrowLeft
              className="h-3.5 w-3.5 transition-transform duration-200 group-hover:-translate-x-0.5"
              aria-hidden="true"
            />
            Use a different email
          </Link>
          <p className="flex items-center justify-center gap-1.5 text-[10px] font-medium text-neutral-400">
            <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.8} aria-hidden="true" />
            Never share this code with anyone
          </p>
        </div>
      </div>
    </AuthShell>
  );
}
