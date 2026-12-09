// src/app/(auth)/signup/page.tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { CircleCheck, Lock, Mail, User } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { PASSWORD_MIN_LENGTH } from "@/lib/password";
import AuthAlert from "@/components/auth/AuthAlert";
import AuthField from "@/components/auth/AuthField";
import AuthHeader from "@/components/auth/AuthHeader";
import AuthShell from "@/components/auth/AuthShell";
import AuthSubmitButton from "@/components/auth/AuthSubmitButton";
import GoogleAuthButton from "@/components/auth/GoogleAuthButton";
import PasswordStrengthMeter from "@/components/auth/PasswordStrengthMeter";
import PasswordToggle from "@/components/auth/PasswordToggle";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type SignupFieldErrors = {
  name?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
};

export default function CustomerSignupPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<SignupFieldErrors>({});
  const router = useRouter();
  const { refreshUser } = useAuth();

  const passwordsMatch =
    confirmPassword.length > 0 && password === confirmPassword;

  const validate = () => {
    const nextErrors: SignupFieldErrors = {};
    const trimmedName = name.trim();
    const trimmedEmail = email.trim();

    if (!trimmedName) {
      nextErrors.name = "Enter your full name.";
    }

    if (!trimmedEmail) {
      nextErrors.email = "Enter your email address.";
    } else if (!EMAIL_PATTERN.test(trimmedEmail)) {
      nextErrors.email = "Enter a valid email address.";
    }

    if (!password) {
      nextErrors.password = "Create a password.";
    } else if (password.length < PASSWORD_MIN_LENGTH) {
      nextErrors.password = `Use at least ${PASSWORD_MIN_LENGTH} characters.`;
    }

    if (!confirmPassword) {
      nextErrors.confirmPassword = "Re-enter your password.";
    } else if (password !== confirmPassword) {
      nextErrors.confirmPassword = "Passwords do not match.";
    }

    setFieldErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSignup = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (loading) return;

    setError("");
    if (!validate()) return;

    setLoading(true);

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), email: email.trim(), password }),
      });

      const data = await res.json();
      if (res.ok) {
        await refreshUser();
        const next =
          typeof window !== "undefined"
            ? new URLSearchParams(window.location.search).get("next")
            : null;
        const safeNext =
          next && next.startsWith("/") && !next.startsWith("//") ? next : "/account";
        router.push(safeNext);
      } else {
        setError(data.error || "Registration failed");
      }
    } catch {
      setError("We couldn't reach the server. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  };

  const confirmError =
    confirmPassword.length > 0
      ? password === confirmPassword
        ? undefined
        : "Passwords do not match."
      : fieldErrors.confirmPassword;

  return (
    <AuthShell>
      <div className="space-y-4 sm:space-y-5">
        <AuthHeader
          eyebrow="Join Lumos"
          title="Create your account"
          description="Save your favourites, track orders and enjoy a faster checkout."
        />

        {error && (
          <AuthAlert message={error} onDismiss={() => setError("")} />
        )}

        <div className="space-y-3.5 sm:space-y-4">
          <GoogleAuthButton label="Sign up with Google" disabled={loading} />

          <div className="relative flex items-center gap-4" aria-hidden="true">
            <div className="h-px flex-1 bg-neutral-200" />
            <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-neutral-400">
              OR
            </span>
            <div className="h-px flex-1 bg-neutral-200" />
          </div>

          <form onSubmit={handleSignup} noValidate className="space-y-3.5 sm:space-y-4">
            <AuthField
              label="Full name"
              icon={User}
              name="name"
              type="text"
              autoComplete="name"
              placeholder="John Doe"
              value={name}
              disabled={loading}
              error={fieldErrors.name}
              onChange={(e) => {
                setName(e.target.value);
                if (fieldErrors.name) {
                  setFieldErrors((current) => ({ ...current, name: undefined }));
                }
              }}
            />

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
              error={fieldErrors.email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (fieldErrors.email) {
                  setFieldErrors((current) => ({ ...current, email: undefined }));
                }
              }}
            />

            <div>
              <AuthField
                label="Password"
                icon={Lock}
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                placeholder={`At least ${PASSWORD_MIN_LENGTH} characters`}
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
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (fieldErrors.password) {
                    setFieldErrors((current) => ({ ...current, password: undefined }));
                  }
                }}
              />
              <PasswordStrengthMeter password={password} />
            </div>

            <div>
              <AuthField
                label="Confirm password"
                icon={Lock}
                name="confirmPassword"
                type={showConfirmPassword ? "text" : "password"}
                autoComplete="new-password"
                placeholder="Re-enter your password"
                value={confirmPassword}
                disabled={loading}
                error={confirmError}
                trailing={
                  <PasswordToggle
                    visible={showConfirmPassword}
                    onToggle={() => setShowConfirmPassword((visible) => !visible)}
                    label="password confirmation"
                  />
                }
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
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
                label="Create account"
                loadingLabel="Creating account…"
                disabled={confirmPassword.length > 0 && password !== confirmPassword}
              />
            </div>

            <p className="text-center text-[10.5px] leading-5 text-neutral-400">
              By creating an account, you agree to our{" "}
              <Link
                href="/terms-of-service"
                className="font-semibold text-neutral-600 underline decoration-neutral-300 underline-offset-2 transition hover:text-neutral-950"
              >
                Terms of Service
              </Link>{" "}
              and{" "}
              <Link
                href="/privacy-policy"
                className="font-semibold text-neutral-600 underline decoration-neutral-300 underline-offset-2 transition hover:text-neutral-950"
              >
                Privacy Policy
              </Link>
              .
            </p>
          </form>
        </div>

        <div className="border-t border-neutral-100 pt-4 sm:pt-5">
          <p className="text-center text-xs text-neutral-500">
            Already have an account?{" "}
            <Link
              href="/login"
              className="font-bold text-neutral-950 underline decoration-neutral-300 underline-offset-4 transition hover:decoration-neutral-950"
            >
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </AuthShell>
  );
}
