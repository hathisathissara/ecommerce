// src/app/(store)/account/profile/page.tsx
"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  CircleCheck,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  User,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import {
  Alert,
  ButtonLink,
  GlassCard,
  PageHeader,
  PrimaryButton,
  SecondaryButton,
  TextAreaField,
  TextField,
} from "@/components/account/DashboardUI";
import { profileCompletion } from "@/lib/account";

interface ProfileForm {
  name: string;
  phone: string;
  address: string;
  city: string;
  postalCode: string;
}

const EMPTY_FORM: ProfileForm = {
  name: "",
  phone: "",
  address: "",
  city: "",
  postalCode: "",
};

const DRAFT_KEY = "account_profile_draft";

function loadProfileDraft(): Partial<ProfileForm> | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(DRAFT_KEY);
    return raw ? (JSON.parse(raw) as Partial<ProfileForm>) : null;
  } catch {
    return null;
  }
}

function buildProfileForm(
  user: {
    name?: string | null;
    phone?: string | null;
    address?: string | null;
    city?: string | null;
    postalCode?: string | null;
  } | null
): ProfileForm {
  if (!user) return EMPTY_FORM;
  const draft = loadProfileDraft();
  return {
    name: draft?.name ?? user.name ?? "",
    phone: draft?.phone ?? user.phone ?? "",
    address: draft?.address ?? user.address ?? "",
    city: draft?.city ?? user.city ?? "",
    postalCode: draft?.postalCode ?? user.postalCode ?? "",
  };
}

export default function AccountProfilePage() {
  const { user, refreshUser } = useAuth();
  const [form, setForm] = useState<ProfileForm>(() => buildProfileForm(user));
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState("");
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<keyof ProfileForm, string>>>({});

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify(form));
    } catch {
      // Storage may be unavailable; form still works in-memory.
    }
  }, [form]);

  const completion = useMemo(
    () =>
      profileCompletion({
        name: form.name,
        email: user?.email,
        phone: form.phone,
        address: form.address,
        city: form.city,
        postalCode: form.postalCode,
      }),
    [form, user?.email]
  );

  const updateField = (key: keyof ProfileForm, value: string) => {
    setForm((previous) => ({ ...previous, [key]: value }));
    setFieldErrors((previous) => ({ ...previous, [key]: undefined }));
    setSuccess("");
    setError("");
  };

  const validate = (): boolean => {
    const nextErrors: Partial<Record<keyof ProfileForm, string>> = {};
    if (!form.name.trim()) nextErrors.name = "Full name is required.";
    if (form.phone.trim() && form.phone.replace(/\D/g, "").length < 7) {
      nextErrors.phone = "Enter a valid phone number.";
    }
    if (form.postalCode.trim() && form.postalCode.trim().length < 3) {
      nextErrors.postalCode = "Enter a valid postal code.";
    }
    setFieldErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSuccess("");
    setError("");
    if (!validate()) return;

    setSaving(true);
    try {
      const response = await fetch("/api/auth/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name.trim(),
          phone: form.phone.trim(),
          address: form.address.trim(),
          city: form.city.trim(),
          postalCode: form.postalCode.trim(),
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error || "We could not save your profile. Please try again.");
        return;
      }
      await refreshUser();
      sessionStorage.removeItem(DRAFT_KEY);
      setSuccess("Your personal information was updated successfully.");
    } catch {
      setError("Something went wrong while saving. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const discardDraft = () => {
    if (!user) return;
    setForm({
      name: user.name || "",
      phone: user.phone || "",
      address: user.address || "",
      city: user.city || "",
      postalCode: user.postalCode || "",
    });
    sessionStorage.removeItem(DRAFT_KEY);
    setFieldErrors({});
    setError("");
    setSuccess("");
  };

  const checkoutReady = Boolean(form.name && form.phone && form.address && form.city);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="My Account"
        title="Personal Information"
        description="Keep your contact and delivery details current so checkout is faster and deliveries arrive smoothly."
        actions={
          <ButtonLink href="/account/addresses" variant="secondary">
            <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
            Manage addresses
          </ButtonLink>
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

      <div className="grid gap-5 lg:grid-cols-[300px_minmax(0,1fr)]">
        <div className="space-y-4">
          <GlassCard className="overflow-hidden">
            <div className="bg-gray-950 p-5 text-white">
              <div className="flex items-center gap-3">
                <div className="relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-white/15 ring-1 ring-white/25">
                  {user?.image ? (
                    <Image
                      src={user.image}
                      alt={user.name}
                      fill
                      unoptimized
                      className="object-cover"
                    />
                  ) : (
                    <span className="text-lg font-black">
                      {(user?.name || "?").slice(0, 1).toUpperCase()}
                    </span>
                  )}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-black">{user?.name}</p>
                  <p className="truncate text-[11px] text-gray-300">{user?.email}</p>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <span className="rounded-full border border-white/20 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider">
                  {user?.provider === "google" ? "Google account" : "Email account"}
                </span>
                <span
                  className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${
                    checkoutReady
                      ? "bg-white text-black"
                      : "border border-white/25 text-gray-200"
                  }`}
                >
                  {checkoutReady ? "Checkout ready" : "Setup incomplete"}
                </span>
              </div>
            </div>
            <div className="space-y-4 p-5">
              <div>
                <div className="mb-2 flex items-center justify-between text-[11px] font-bold">
                  <span className="text-gray-500">Profile completion</span>
                  <span className="text-gray-900">{completion}%</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-gray-100">
                  <div
                    className="h-full rounded-full bg-black transition-all"
                    style={{ width: `${completion}%` }}
                  />
                </div>
              </div>

              <div className="space-y-2 text-xs">
                <div className="flex items-start gap-2.5">
                  <Mail className="mt-0.5 h-4 w-4 shrink-0 text-gray-400" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="font-bold text-gray-900">Email</p>
                    <p className="truncate text-gray-500">{user?.email}</p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <Phone className="mt-0.5 h-4 w-4 shrink-0 text-gray-400" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="font-bold text-gray-900">Phone</p>
                    <p className="truncate text-gray-500">{user?.phone || "Not added yet"}</p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-gray-400" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="font-bold text-gray-900">Default address</p>
                    <p className="line-clamp-2 text-gray-500">
                      {[user?.address, user?.city, user?.postalCode].filter(Boolean).join(", ") ||
                        "Not added yet"}
                    </p>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-black/5 bg-gray-50 p-3 text-[11px] leading-relaxed text-gray-500">
                <span className="inline-flex items-center gap-1 font-bold text-gray-900">
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  Private to your account
                </span>
                <p className="mt-1">Your details are only used for order delivery and support.</p>
              </div>
            </div>
          </GlassCard>

          <Link
            href="/account/settings"
            className="flex items-center justify-between rounded-2xl border border-black/5 bg-white/70 p-4 text-xs font-bold text-gray-900 backdrop-blur-xl transition hover:border-black/20 hover:bg-white"
          >
            Account security
            <ArrowRight className="h-4 w-4 text-gray-400" aria-hidden="true" />
          </Link>
        </div>

        <GlassCard className="p-5 sm:p-6 lg:p-7">
          <div className="mb-5 border-b border-black/5 pb-4">
            <h2 className="flex items-center gap-2 text-sm font-black text-gray-950">
              <User className="h-4 w-4" aria-hidden="true" />
              Your details
            </h2>
            <p className="mt-1 text-[11px] text-gray-400">
              Fields marked * are required. Your email is tied to your login and cannot be changed
              here.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField
                label="Full name *"
                name="name"
                value={form.name}
                onChange={(event) => updateField("name", event.target.value)}
                placeholder="e.g. Kasun Perera"
                autoComplete="name"
                error={fieldErrors.name}
                required
              />
              <TextField
                label="Email address"
                name="email"
                value={user?.email || ""}
                readOnly
                disabled
                hint="Contact support to change your login email."
                autoComplete="email"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <TextField
                label="Phone number"
                name="phone"
                type="tel"
                value={form.phone}
                onChange={(event) => updateField("phone", event.target.value)}
                placeholder="e.g. 077 123 4567"
                autoComplete="tel"
                error={fieldErrors.phone}
                hint="Used for delivery updates and order support."
              />
              <TextField
                label="City"
                name="city"
                value={form.city}
                onChange={(event) => updateField("city", event.target.value)}
                placeholder="e.g. Colombo"
                autoComplete="address-level2"
              />
            </div>

            <TextAreaField
              label="Default delivery address"
              name="address"
              value={form.address}
              onChange={(event) => updateField("address", event.target.value)}
              placeholder="House number, street, apartment or landmark"
              rows={3}
              autoComplete="street-address"
              hint="This address auto-fills at checkout."
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <TextField
                label="Postal code"
                name="postalCode"
                value={form.postalCode}
                onChange={(event) => updateField("postalCode", event.target.value)}
                placeholder="e.g. 00100"
                autoComplete="postal-code"
                error={fieldErrors.postalCode}
              />
            </div>

            <div className="flex flex-col-reverse gap-2 border-t border-black/5 pt-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2">
                <SecondaryButton type="button" onClick={discardDraft} disabled={saving}>
                  Discard changes
                </SecondaryButton>
              </div>
              <PrimaryButton type="submit" disabled={saving}>
                {saving ? "Saving..." : "Save changes"}
                {!saving && <CircleCheck className="h-4 w-4" aria-hidden="true" />}
              </PrimaryButton>
            </div>
          </form>
        </GlassCard>
      </div>
    </div>
  );
}
