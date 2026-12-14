// src/app/(auth)/forgot-password/page.tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Mail, ShieldCheck } from "lucide-react";
import AuthAlert from "@/components/auth/AuthAlert";
import AuthField from "@/components/auth/AuthField";
import AuthHeader from "@/components/auth/AuthHeader";
import AuthShell from "@/components/auth/AuthShell";
import AuthSubmitButton from "@/components/auth/AuthSubmitButton";
import { RESET_EMAIL_STORAGE_KEY } from "@/lib/resetFlow";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [fieldError, setFieldError] = useState<string | undefined>();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const validate = () => {
    const trimmed = email.trim();
    if (!trimmed) {
      setFieldError("Enter your email address.");
      return false;
    }
    if (!EMAIL_PATTERN.test(trimmed)) {
      setFieldError("Enter a valid email address.");
      return false;
    }
    setFieldError(undefined);
    return true;
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (loading) return;

    setError("");
    if (!validate()) return;

    const trimmed = email.trim().toLowerCase();
    setLoading(true);

    try {
      const response = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: trimmed }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        setError(
          data.error ||
            "We couldn't send the verification code. Please try again in a moment."
        );
        return;
      }

      window.sessionStorage.setItem(RESET_EMAIL_STORAGE_KEY, trimmed);
      router.push("/forgot-password/verify");
    } catch {
      setError("We couldn't reach the server. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell>
      <div className="space-y-5 sm:space-y-6">
        <AuthHeader
          eyebrow="Account recovery"
          title="Forgot your password?"
          description="Enter the email address linked to your Lumos Store account and we'll send a 6-digit verification code."
        />

        {error && <AuthAlert message={error} onDismiss={() => setError("")} />}

        <form onSubmit={handleSubmit} noValidate className="space-y-4 sm:space-y-5">
          <AuthField
            label="Email address"
            icon={Mail}
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="you@example.com"
            value={email}
            disabled={loading}
            error={fieldError}
            onChange={(event) => {
              setEmail(event.target.value);
              if (fieldError) setFieldError(undefined);
            }}
          />

          <div className="pt-1">
            <AuthSubmitButton
              loading={loading}
              label="Send verification code"
              loadingLabel="Sending code…"
            />
          </div>
        </form>

        <div className="space-y-4 border-t border-neutral-100 pt-4 sm:space-y-5 sm:pt-5">
          <Link
            href="/login"
            className="group flex items-center justify-center gap-1.5 text-xs font-bold text-neutral-950"
          >
            <ArrowLeft
              className="h-3.5 w-3.5 transition-transform duration-200 group-hover:-translate-x-0.5"
              aria-hidden="true"
            />
            Back to sign in
          </Link>
          <p className="flex items-center justify-center gap-1.5 text-[10px] font-medium text-neutral-400">
            <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.8} aria-hidden="true" />
            Codes expire after 5 minutes
          </p>
        </div>
      </div>
    </AuthShell>
  );
}
