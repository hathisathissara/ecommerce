// src/app/(store)/account/addresses/page.tsx
"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CircleCheck,
  House,
  MapPin,
  Pencil,
  Phone,
  Plus,
  ShoppingCart,
  Trash2,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import {
  Alert,
  ButtonLink,
  ConfirmDialog,
  GlassCard,
  PageHeader,
  PrimaryButton,
  SecondaryButton,
  TextAreaField,
  TextField,
} from "@/components/account/DashboardUI";

interface AddressForm {
  phone: string;
  address: string;
  city: string;
  postalCode: string;
}

const EMPTY_FORM: AddressForm = { phone: "", address: "", city: "", postalCode: "" };
const DRAFT_KEY = "account_address_draft";

function loadAddressDraft(): Partial<AddressForm> | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(DRAFT_KEY);
    return raw ? (JSON.parse(raw) as Partial<AddressForm>) : null;
  } catch {
    return null;
  }
}

function buildAddressForm(
  user: {
    phone?: string | null;
    address?: string | null;
    city?: string | null;
    postalCode?: string | null;
  } | null
): AddressForm {
  if (!user) return EMPTY_FORM;
  const draft = loadAddressDraft();
  return {
    phone: draft?.phone ?? user.phone ?? "",
    address: draft?.address ?? user.address ?? "",
    city: draft?.city ?? user.city ?? "",
    postalCode: draft?.postalCode ?? user.postalCode ?? "",
  };
}

function hasSavedAddress(
  user: {
    address?: string | null;
    city?: string | null;
    postalCode?: string | null;
  } | null
): boolean {
  if (!user) return false;
  return Boolean(user.address || user.city || user.postalCode);
}

export default function AccountAddressesPage() {
  const { user, refreshUser } = useAuth();
  const [form, setForm] = useState<AddressForm>(() => buildAddressForm(user));
  const [editing, setEditing] = useState(() => Boolean(loadAddressDraft() && !hasSavedAddress(user)));
  const [saving, setSaving] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [success, setSuccess] = useState("");
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<keyof AddressForm, string>>>({});

  const savedAddress = useMemo(() => {
    if (!hasSavedAddress(user)) return null;
    return {
      phone: user?.phone || "",
      address: user?.address || "",
      city: user?.city || "",
      postalCode: user?.postalCode || "",
    };
  }, [user]);

  useEffect(() => {
    if (!editing) return;
    try {
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify(form));
    } catch {
      // Ignore unavailable storage.
    }
  }, [form, editing]);

  const updateField = (key: keyof AddressForm, value: string) => {
    setForm((previous) => ({ ...previous, [key]: value }));
    setFieldErrors((previous) => ({ ...previous, [key]: undefined }));
    setSuccess("");
    setError("");
  };

  const validate = (): boolean => {
    const nextErrors: Partial<Record<keyof AddressForm, string>> = {};
    if (!form.address.trim()) nextErrors.address = "Delivery address is required.";
    if (!form.city.trim()) nextErrors.city = "City is required.";
    if (!form.phone.trim() || form.phone.replace(/\D/g, "").length < 7) {
      nextErrors.phone = "Add a valid contact number for delivery.";
    }
    if (form.postalCode.trim() && form.postalCode.trim().length < 3) {
      nextErrors.postalCode = "Enter a valid postal code.";
    }
    setFieldErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    setSuccess("");
    setError("");
    if (!user || !validate()) return;

    setSaving(true);
    try {
      const response = await fetch("/api/auth/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: user.name,
          phone: form.phone.trim(),
          address: form.address.trim(),
          city: form.city.trim(),
          postalCode: form.postalCode.trim(),
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error || "We could not save this address. Please try again.");
        return;
      }
      await refreshUser();
      sessionStorage.removeItem(DRAFT_KEY);
      setEditing(false);
      setSuccess("Your delivery address was saved. It will be used automatically at checkout.");
    } catch {
      setError("Something went wrong while saving the address. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async () => {
    if (!user) return;
    setRemoving(true);
    setError("");
    try {
      const response = await fetch("/api/auth/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: user.name,
          phone: form.phone.trim(),
          address: "",
          city: "",
          postalCode: "",
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error || "We could not remove this address. Please try again.");
        return;
      }
      await refreshUser();
      sessionStorage.removeItem(DRAFT_KEY);
      setForm({ ...EMPTY_FORM, phone: form.phone });
      setEditing(false);
      setConfirmRemove(false);
      setSuccess("The saved delivery address was removed from your account.");
    } catch {
      setError("Something went wrong while removing the address. Please try again.");
    } finally {
      setRemoving(false);
    }
  };

  const cancelEdit = () => {
    setForm({
      phone: user?.phone || "",
      address: user?.address || "",
      city: user?.city || "",
      postalCode: user?.postalCode || "",
    });
    sessionStorage.removeItem(DRAFT_KEY);
    setFieldErrors({});
    setEditing(false);
    setError("");
  };

  const formattedAddress = savedAddress
    ? [savedAddress.address, savedAddress.city, savedAddress.postalCode].filter(Boolean).join(", ")
    : "";

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="My Account"
        title="My Addresses"
        description="Manage the delivery address used for your orders. Your saved address is always available at checkout."
        actions={
          !editing && savedAddress ? (
            <ButtonLink href="/checkout" variant="primary">
              <ShoppingCart className="h-4 w-4" aria-hidden="true" />
              Go to checkout
            </ButtonLink>
          ) : undefined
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

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="space-y-4">
          {savedAddress && !editing ? (
            <GlassCard className="overflow-hidden">
              <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-start sm:justify-between sm:p-6">
                <div className="flex min-w-0 items-start gap-4">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-black/5 bg-gray-50 text-gray-900">
                    <House className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-sm font-black text-gray-950">{user?.name}</h2>
                      <span className="rounded-full bg-black px-2.5 py-1 text-[9px] font-bold uppercase tracking-wider text-white">
                        Default
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-gray-600">{formattedAddress}</p>
                    <p className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-semibold text-gray-500">
                      <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                      {savedAddress.phone || "No contact number saved"}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <SecondaryButton type="button" onClick={() => setEditing(true)}>
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    Edit
                  </SecondaryButton>
                  <button
                    type="button"
                    onClick={() => setConfirmRemove(true)}
                    className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-black/10 bg-white px-4 py-2.5 text-xs font-bold text-gray-600 transition hover:border-black hover:bg-black hover:text-white"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Remove
                  </button>
                </div>
              </div>
              <div className="flex flex-col gap-2 border-t border-black/5 bg-gray-50/50 px-5 py-3 text-[11px] text-gray-500 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                <span className="inline-flex items-center gap-1.5">
                  <CircleCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  This address auto-fills when you check out.
                </span>
                <Link
                  href="/checkout"
                  className="inline-flex items-center gap-1 font-bold text-gray-900 transition hover:text-gray-600"
                >
                  Use at checkout <ArrowRight className="h-3 w-3" aria-hidden="true" />
                </Link>
              </div>
            </GlassCard>
          ) : (
            <GlassCard className="p-5 sm:p-6">
              <div className="mb-5 flex items-start justify-between gap-3 border-b border-black/5 pb-4">
                <div>
                  <h2 className="flex items-center gap-2 text-sm font-black text-gray-950">
                    {savedAddress ? <Pencil className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                    {savedAddress ? "Edit delivery address" : "Add a delivery address"}
                  </h2>
                  <p className="mt-1 text-[11px] text-gray-400">
                    This store currently keeps one default delivery address per customer.
                  </p>
                </div>
                {savedAddress && (
                  <button
                    type="button"
                    onClick={cancelEdit}
                    className="text-[11px] font-bold text-gray-500 transition hover:text-black"
                  >
                    Cancel
                  </button>
                )}
              </div>

              <form onSubmit={handleSave} className="space-y-5">
                <div className="grid gap-4 sm:grid-cols-2">
                  <TextField
                    label="Recipient name"
                    name="recipient"
                    value={user?.name || ""}
                    disabled
                    hint="Change this in Personal Information."
                  />
                  <TextField
                    label="Delivery phone *"
                    name="phone"
                    type="tel"
                    value={form.phone}
                    onChange={(event) => updateField("phone", event.target.value)}
                    placeholder="e.g. 077 123 4567"
                    autoComplete="tel"
                    error={fieldErrors.phone}
                  />
                </div>

                <TextAreaField
                  label="Delivery address *"
                  name="address"
                  value={form.address}
                  onChange={(event) => updateField("address", event.target.value)}
                  placeholder="House number, street, apartment or landmark"
                  rows={3}
                  autoComplete="street-address"
                />
                {fieldErrors.address && (
                  <p className="-mt-3 text-[11px] font-semibold text-gray-900">
                    {fieldErrors.address}
                  </p>
                )}

                <div className="grid gap-4 sm:grid-cols-2">
                  <TextField
                    label="City *"
                    name="city"
                    value={form.city}
                    onChange={(event) => updateField("city", event.target.value)}
                    placeholder="e.g. Colombo"
                    autoComplete="address-level2"
                    error={fieldErrors.city}
                  />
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
                  <ButtonLink href="/account/profile" variant="ghost">
                    Edit personal info
                  </ButtonLink>
                  <PrimaryButton type="submit" disabled={saving}>
                    {saving ? "Saving..." : "Save address"}
                    {!saving && <MapPin className="h-4 w-4" aria-hidden="true" />}
                  </PrimaryButton>
                </div>
              </form>
            </GlassCard>
          )}

          <div className="rounded-2xl border border-black/5 bg-white/60 p-4 text-[11px] leading-relaxed text-gray-500 backdrop-blur-xl">
            <p className="font-bold text-gray-900">How addresses work</p>
            <p className="mt-1">
              The saved address is used to pre-fill your checkout form. You can still enter a
              different address during checkout without changing your saved default.
            </p>
          </div>
        </div>

        <div className="space-y-4">
          <GlassCard className="p-5">
            <div className="mb-3 flex items-center gap-2">
              <MapPin className="h-4 w-4 text-gray-500" aria-hidden="true" />
              <h2 className="text-xs font-black text-gray-950">Address summary</h2>
            </div>
            {savedAddress ? (
              <div className="space-y-2 text-xs">
                <p className="font-bold text-gray-900">{user?.name}</p>
                <p className="leading-relaxed text-gray-500">{formattedAddress}</p>
                <p className="text-gray-500">{savedAddress.phone || "No phone saved"}</p>
                <div className="mt-3 rounded-xl border border-black/5 bg-gray-50 p-3 text-[11px] text-gray-500">
                  <span className="inline-flex items-center gap-1 font-bold text-gray-900">
                    <CircleCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    Default address active
                  </span>
                  <p className="mt-1">Checkout will use this address automatically.</p>
                </div>
              </div>
            ) : (
              <p className="text-xs leading-relaxed text-gray-500">
                No address saved yet. Add one to speed up checkout and avoid delivery delays.
              </p>
            )}
          </GlassCard>

          <Link
            href="/account/profile"
            className="flex items-center justify-between rounded-2xl border border-black/5 bg-white/70 p-4 text-xs font-bold text-gray-900 backdrop-blur-xl transition hover:border-black/20 hover:bg-white"
          >
            Personal information
            <ArrowRight className="h-4 w-4 text-gray-400" aria-hidden="true" />
          </Link>
        </div>
      </div>

      <ConfirmDialog
        open={confirmRemove}
        title="Remove saved address?"
        description="Your checkout form will no longer pre-fill this delivery address. You can add it again at any time."
        confirmLabel="Remove address"
        busy={removing}
        onCancel={() => setConfirmRemove(false)}
        onConfirm={handleRemove}
      />
    </div>
  );
}
