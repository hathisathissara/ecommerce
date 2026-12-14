// src/app/(auth)/login/page.tsx
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Lock, Mail, ShieldCheck } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import AuthAlert from "@/components/auth/AuthAlert";
import AuthField from "@/components/auth/AuthField";
import AuthHeader from "@/components/auth/AuthHeader";
import AuthShell from "@/components/auth/AuthShell";
import AuthSubmitButton from "@/components/auth/AuthSubmitButton";
import GoogleAuthButton from "@/components/auth/GoogleAuthButton";
import PasswordToggle from "@/components/auth/PasswordToggle";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const GOOGLE_ERROR_MESSAGES: Record<string, string> = {
  GoogleAuthNotConfigured:
    "Google Sign-In isn't configured for this store yet. Please sign in with your email and password.",
  GoogleAuthFailed:
    "Google Sign-In was cancelled or didn't complete. Please try again.",
  TokenExchangeFailed:
    "We couldn't verify your Google account. Please try again.",
  NoEmailFound:
    "Your Google account didn't share an email address. Please use email and password instead.",
  ServerError:
    "Something went wrong while signing you in with Google. Please try again.",
};

type LoginFieldErrors = {
  email?: string;
  password?: string;
};

export default function CustomerLoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [fieldErrors, setFieldErrors] = useState<LoginFieldErrors>({});
  const router = useRouter();
  const { refreshUser } = useAuth();

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const resetStatus = params.get("reset");
    const authError = params.get("error");

    if (!resetStatus && !authError) return;

    const timer = window.setTimeout(() => {
      if (resetStatus === "success") {
        setNotice("Your password has been reset. Sign in with your new password.");
      }

      if (authError) {
        setError(
          GOOGLE_ERROR_MESSAGES[authError] ||
            "We couldn't complete sign-in. Please try again."
        );
      }
    }, 0);

    return () => window.clearTimeout(timer);
  }, []);

  const validate = () => {
    const nextErrors: LoginFieldErrors = {};
    const trimmedEmail = email.trim();

    if (!trimmedEmail) {
      nextErrors.email = "Enter your email address.";
    } else if (!EMAIL_PATTERN.test(trimmedEmail)) {
      nextErrors.email = "Enter a valid email address.";
    }

    if (!password) {
      nextErrors.password = "Enter your password.";
    }

    setFieldErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleLogin = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (loading) return;

    setError("");
    if (!validate()) return;

    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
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
        setError(data.error || "Invalid credentials");
      }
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
          eyebrow="Welcome back"
          title="Sign in to your account"
          description="Access your orders, wishlist and saved details in one considered place."
        />

        {notice && (
          <AuthAlert
            variant="success"
            message={notice}
            onDismiss={() => setNotice("")}
          />
        )}

        {error && (
          <AuthAlert message={error} onDismiss={() => setError("")} />
        )}

        <div className="space-y-4 sm:space-y-5">
          <GoogleAuthButton label="Continue with Google" disabled={loading} />

          <div className="relative flex items-center gap-4" aria-hidden="true">
            <div className="h-px flex-1 bg-neutral-200" />
            <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-neutral-400">
              OR
            </span>
            <div className="h-px flex-1 bg-neutral-200" />
          </div>

          <form onSubmit={handleLogin} noValidate className="space-y-4 sm:space-y-5">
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

            <AuthField
              label="Password"
              icon={Lock}
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              placeholder="Enter your password"
              value={password}
              disabled={loading}
              error={fieldErrors.password}
              labelAccessory={
                <Link
                  href="/forgot-password"
                  className="text-[10px] font-bold uppercase tracking-[0.14em] text-neutral-400 underline-offset-4 transition hover:text-neutral-950 hover:underline"
                >
                  Forgot password?
                </Link>
              }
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

            <div className="pt-1">
              <AuthSubmitButton
                loading={loading}
                label="Sign in"
                loadingLabel="Signing in…"
              />
            </div>
          </form>
        </div>

        <div className="space-y-4 border-t border-neutral-100 pt-4 sm:space-y-5 sm:pt-5">
          <p className="text-center text-xs text-neutral-500">
            New to Lumos?{" "}
            <Link
              href="/signup"
              className="font-bold text-neutral-950 underline decoration-neutral-300 underline-offset-4 transition hover:decoration-neutral-950"
            >
              Create an account
            </Link>
          </p>
          <p className="flex items-center justify-center gap-1.5 text-[10px] font-medium text-neutral-400">
            <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.8} aria-hidden="true" />
            Secure, encrypted sign-in
          </p>
        </div>
      </div>
    </AuthShell>
  );
}
