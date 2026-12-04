// src/app/(store)/account/settings/page.tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowRight,
  CircleAlert,
  CircleCheck,
  Lock,
  LogOut,
  Mail,
  ShieldCheck,
  User,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import {
  Alert,
  GlassCard,
  PageHeader,
  PrimaryButton,
  TextField,
} from "@/components/account/DashboardUI";

interface PasswordForm {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

const EMPTY_PASSWORD_FORM: PasswordForm = {
  currentPassword: "",
  newPassword: "",
  confirmPassword: "",
};

export default function AccountSettingsPage() {
  const { user, logout, loading: authLoading } = useAuth();
  const router = useRouter();

  const [form, setForm] = useState<PasswordForm>(EMPTY_PASSWORD_FORM);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState("");
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<keyof PasswordForm, string>>>({});

  const isSocialAccount = user?.provider === "google";
  const initial = (user?.name || "?").slice(0, 1).toUpperCase();

  const updateField = (key: keyof PasswordForm, value: string) => {
    setForm((previous) => ({ ...previous, [key]: value }));
    setFieldErrors((previous) => ({ ...previous, [key]: undefined }));
    setSuccess("");
    setError("");
  };

  const validate = (): boolean => {
    const nextErrors: Partial<Record<keyof PasswordForm, string>> = {};
    if (!form.currentPassword) nextErrors.currentPassword = "Enter your current password.";
    if (form.newPassword.length < 8) {
      nextErrors.newPassword = "New password must be at least 8 characters.";
    }
    if (form.newPassword && form.newPassword === form.currentPassword) {
      nextErrors.newPassword = "Choose a password different from your current one.";
    }
    if (form.confirmPassword !== form.newPassword) {
      nextErrors.confirmPassword = "Passwords do not match.";
    }
    setFieldErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handlePasswordSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSuccess("");
    setError("");
    if (isSocialAccount || !validate()) return;

    setSaving(true);
    try {
      const response = await fetch("/api/auth/password", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword: form.currentPassword,
          newPassword: form.newPassword,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error || "We could not update your password. Please try again.");
        return;
      }
      setForm(EMPTY_PASSWORD_FORM);
      setSuccess("Your password was updated successfully.");
    } catch {
      setError("Something went wrong while updating your password. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    router.replace("/");
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="My Account"
        title="Account Settings"
        description="Manage your account security and sign-in details. Your personal information is managed from your profile."
        actions={
          <Link
            href="/account/profile"
            className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-black/10 bg-white/70 px-4 py-2.5 text-xs font-bold text-gray-900 backdrop-blur-xl transition hover:border-black/30 hover:bg-white"
          >
            <User className="h-3.5 w-3.5" aria-hidden="true" />
            Personal information
          </Link>
        }
      />

      {success && (
        <Alert variant="success" onDismiss={() => setSuccess("")}>
          {success}
        </Alert>
      )}
      {error && (
        <Alert variant="error" onDismiss={() => setError("")}>
          {error}
        </Alert>
      )}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-5">
          <GlassCard className="overflow-hidden">
            <div className="flex flex-col gap-4 border-b border-black/5 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
              <div className="flex min-w-0 items-center gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-black text-sm font-black text-white">
                  {initial}
                </div>
                <div className="min-w-0">
                  <h2 className="truncate text-sm font-black text-gray-950">{user?.name}</h2>
                  <p className="truncate text-[11px] text-gray-400">{user?.email}</p>
                </div>
              </div>
              <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-black/10 bg-gray-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-gray-600">
                <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                {isSocialAccount ? "Google account" : "Email account"}
              </span>
            </div>
            <div className="grid gap-4 p-5 sm:grid-cols-2 sm:p-6">
              <div className="rounded-2xl border border-black/5 bg-white p-4">
                <div className="mb-2 flex items-center gap-2">
                  <Mail className="h-4 w-4 text-gray-500" aria-hidden="true" />
                  <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-gray-400">
                    Login email
                  </p>
                </div>
                <p className="truncate text-sm font-bold text-gray-900">{user?.email}</p>
                <p className="mt-1 text-[11px] text-gray-400">
                  Your email is used to sign in and receive order updates.
                </p>
              </div>
              <div className="rounded-2xl border border-black/5 bg-white p-4">
                <div className="mb-2 flex items-center gap-2">
                  <User className="h-4 w-4 text-gray-500" aria-hidden="true" />
                  <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-gray-400">
                    Profile status
                  </p>
                </div>
                <p className="text-sm font-bold text-gray-900">
                  {user?.phone && user?.address ? "Checkout ready" : "Setup incomplete"}
                </p>
                <Link
                  href="/account/profile"
                  className="mt-1 inline-flex items-center gap-1 text-[11px] font-bold text-gray-500 transition hover:text-black"
                >
                  Review details <ArrowRight className="h-3 w-3" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </GlassCard>

          <GlassCard className="p-5 sm:p-6">
            <div className="mb-5 border-b border-black/5 pb-4">
              <h2 className="flex items-center gap-2 text-sm font-black text-gray-950">
                <Lock className="h-4 w-4" aria-hidden="true" />
                Update password
              </h2>
              <p className="mt-1 text-[11px] text-gray-400">
                Use a strong password that you do not use on other websites.
              </p>
            </div>

            {isSocialAccount ? (
              <div className="rounded-2xl border border-black/5 bg-gray-50 p-4 text-xs leading-relaxed text-gray-600">
                <div className="mb-2 flex items-center gap-2 font-bold text-gray-900">
                  <CircleAlert className="h-4 w-4" aria-hidden="true" />
                  Password not available for Google accounts
                </div>
                This account signs in with Google. Manage your password and security from your
                Google account instead.
              </div>
            ) : (
              <form onSubmit={handlePasswordSubmit} className="space-y-4">
                <TextField
                  label="Current password *"
                  name="currentPassword"
                  type="password"
                  value={form.currentPassword}
                  onChange={(event) => updateField("currentPassword", event.target.value)}
                  autoComplete="current-password"
                  error={fieldErrors.currentPassword}
                  placeholder="Enter your current password"
                />
                <div className="grid gap-4 sm:grid-cols-2">
                  <TextField
                    label="New password *"
                    name="newPassword"
                    type="password"
                    value={form.newPassword}
                    onChange={(event) => updateField("newPassword", event.target.value)}
                    autoComplete="new-password"
                    error={fieldErrors.newPassword}
                    placeholder="At least 8 characters"
                  />
                  <TextField
                    label="Confirm new password *"
                    name="confirmPassword"
                    type="password"
                    value={form.confirmPassword}
                    onChange={(event) => updateField("confirmPassword", event.target.value)}
                    autoComplete="new-password"
                    error={fieldErrors.confirmPassword}
                    placeholder="Re-enter new password"
                  />
                </div>
                <div className="rounded-xl border border-black/5 bg-gray-50 p-3 text-[11px] text-gray-500">
                  <p className="font-bold text-gray-900">Password tips</p>
                  <ul className="mt-1 list-disc space-y-0.5 pl-4">
                    <li>At least 8 characters long.</li>
                    <li>Different from your current password.</li>
                    <li>Not used on other websites.</li>
                  </ul>
                </div>
                <div className="flex justify-end border-t border-black/5 pt-4">
                  <PrimaryButton type="submit" disabled={saving || authLoading}>
                    {saving ? "Updating..." : "Update password"}
                    {!saving && <CircleCheck className="h-4 w-4" aria-hidden="true" />}
                  </PrimaryButton>
                </div>
              </form>
            )}
          </GlassCard>
        </div>

        <div className="space-y-4">
          <GlassCard className="p-5">
            <div className="mb-3 flex items-center gap-2">
              <Lock className="h-4 w-4 text-gray-500" aria-hidden="true" />
              <h2 className="text-xs font-black text-gray-950">Session</h2>
            </div>
            <p className="text-xs leading-relaxed text-gray-500">
              Signing out ends this browser session. Your cart and saved account details stay safe.
            </p>
            <button
              type="button"
              onClick={handleLogout}
              className="mt-4 inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-xl border border-black/10 bg-white px-4 py-2.5 text-xs font-bold text-gray-900 transition hover:border-black hover:bg-black hover:text-white"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Logout
            </button>
          </GlassCard>

          <GlassCard className="p-5">
            <div className="mb-2 flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-gray-500" aria-hidden="true" />
              <h2 className="text-xs font-black text-gray-950">Account safety</h2>
            </div>
            <p className="text-[11px] leading-relaxed text-gray-500">
              We verify your session on every account request. Order and address data are only
              available to the account that owns them.
            </p>
          </GlassCard>
        </div>
      </div>
    </div>
  );
}
