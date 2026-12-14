// src/app/(auth)/forgot-password/reset/page.tsx
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, CircleCheck, Lock, ShieldCheck } from "lucide-react";
import AuthAlert from "@/components/auth/AuthAlert";
import AuthField from "@/components/auth/AuthField";
import AuthHeader from "@/components/auth/AuthHeader";
import AuthShell from "@/components/auth/AuthShell";
import AuthSubmitButton from "@/components/auth/AuthSubmitButton";
import PasswordStrengthMeter from "@/components/auth/PasswordStrengthMeter";
import PasswordToggle from "@/components/auth/PasswordToggle";
import {
  RESET_PASSWORD_MIN_LENGTH,
  validateNewPassword,
} from "@/lib/password";
import {
  clearResetSession,
  RESET_EMAIL_STORAGE_KEY,
  RESET_TOKEN_STORAGE_KEY,
} from "@/lib/resetFlow";

type ResetFieldErrors = {
  password?: string;
  confirmPassword?: string;
};

export default function ResetPasswordPage() {
  const [email, setEmail] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<ResetFieldErrors>({});
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  useEffect(() => {
    const storedEmail = window.sessionStorage.getItem(RESET_EMAIL_STORAGE_KEY);
    const storedToken = window.sessionStorage.getItem(RESET_TOKEN_STORAGE_KEY);

    if (!storedEmail || !storedToken) {
      router.replace("/forgot-password");
      return;
    }

    const timer = window.setTimeout(() => {
      setEmail(storedEmail);
      setResetToken(storedToken);
    }, 0);

    return () => window.clearTimeout(timer);
  }, [router]);

  const passwordsMatch =
    confirmPassword.length > 0 && password === confirmPassword;

  const validate = () => {
    const nextErrors: ResetFieldErrors = {};
    const passwordError = validateNewPassword(password);

    if (!password) {
      nextErrors.password = "Create a new password.";
    } else if (passwordError) {
      nextErrors.password = passwordError;
    }

    if (!confirmPassword) {
      nextErrors.confirmPassword = "Re-enter your new password.";
    } else if (password !== confirmPassword) {
      nextErrors.confirmPassword = "Passwords do not match.";
    }

    setFieldErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (loading) return;

    setError("");
    if (!validate()) return;

    setLoading(true);
    try {
      const response = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, resetToken, password }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        setError(
          data.error ||
            "We couldn't reset your password. Please request a new code."
        );
        return;
      }

      clearResetSession();
      router.push("/login?reset=success");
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
          eyebrow="Almost there"
          title="Create a new password"
          description={
            email
              ? `Choose a strong password for ${email}. You'll use it the next time you sign in.`
              : "Choose a strong password for your Lumos Store account."
          }
        />

        {error && <AuthAlert message={error} onDismiss={() => setError("")} />}

        <form onSubmit={handleSubmit} noValidate className="space-y-3.5 sm:space-y-4">
          <div>
            <AuthField
              label="New password"
              icon={Lock}
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              placeholder={`At least ${RESET_PASSWORD_MIN_LENGTH} characters`}
              value={password}
              disabled={loading}
              error={fieldErrors.password}
              trailing={
                <PasswordToggle
                  visible={showPassword}
                  onToggle={() => setShowPassword((visible) => !visible)}
                  label="password"
                />
              }
              onChange={(event) => {
                setPassword(event.target.value);
                if (fieldErrors.password) {
                  setFieldErrors((current) => ({ ...current, password: undefined }));
                }
              }}
            />
            <PasswordStrengthMeter
              password={password}
              minLength={RESET_PASSWORD_MIN_LENGTH}
            />
          </div>

          <div>
            <AuthField
              label="Confirm new password"
              icon={Lock}
              name="confirmPassword"
              type={showConfirmPassword ? "text" : "password"}
              autoComplete="new-password"
              placeholder="Re-enter your new password"
              value={confirmPassword}
              disabled={loading}
              error={
                confirmPassword.length > 0
                  ? passwordsMatch
                    ? undefined
                    : "Passwords do not match."
                  : fieldErrors.confirmPassword
              }
              trailing={
                <PasswordToggle
                  visible={showConfirmPassword}
                  onToggle={() => setShowConfirmPassword((visible) => !visible)}
                  label="password confirmation"
                />
              }
              onChange={(event) => {
                setConfirmPassword(event.target.value);
                if (fieldErrors.confirmPassword) {
                  setFieldErrors((current) => ({
                    ...current,
                    confirmPassword: undefined,
                  }));
                }
              }}
            />
            {passwordsMatch && (
              <p
                role="status"
                aria-live="polite"
                className="mt-2 flex items-center gap-1.5 text-[11px] font-semibold text-neutral-900"
              >
                <CircleCheck className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                Passwords match
              </p>
            )}
          </div>

          <div className="pt-1">
            <AuthSubmitButton
              loading={loading}
              label="Reset password"
              loadingLabel="Updating password…"
              disabled={confirmPassword.length > 0 && password !== confirmPassword}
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
            Your password is encrypted before it is stored
          </p>
        </div>
      </div>
    </AuthShell>
  );
}
