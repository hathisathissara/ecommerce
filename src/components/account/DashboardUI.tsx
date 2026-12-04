// src/components/account/DashboardUI.tsx
"use client";

import { useEffect } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  CircleAlert,
  CircleCheck,
  LoaderCircle,
  PackageOpen,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { statusBadgeClass, statusDotClass, type OrderStatus } from "@/lib/account";

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 border-b border-black/5 pb-5 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow && (
          <p className="mb-1 text-[10px] font-bold uppercase tracking-[0.2em] text-gray-400">
            {eyebrow}
          </p>
        )}
        <h1 className="text-2xl font-black tracking-tight text-gray-950 sm:text-3xl">{title}</h1>
        {description && (
          <p className="mt-1.5 max-w-2xl text-xs leading-relaxed text-gray-500 sm:text-sm">
            {description}
          </p>
        )}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function GlassCard({
  children,
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & {
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "rounded-3xl border border-black/5 bg-white/70 shadow-[0_1px_2px_rgba(0,0,0,0.03)] backdrop-blur-xl",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-xl bg-gray-100", className)} />;
}

export function PageSkeleton() {
  return (
    <div className="space-y-6">
      <div className="space-y-3 border-b border-black/5 pb-5">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-3 w-full max-w-lg" />
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[0, 1, 2, 3].map((item) => (
          <Skeleton key={item} className="h-28 rounded-3xl" />
        ))}
      </div>
      <Skeleton className="h-64 rounded-3xl" />
    </div>
  );
}

export function StatusBadge({
  status,
  className,
}: {
  status: OrderStatus;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[10px] font-black uppercase tracking-wider",
        statusBadgeClass(status),
        className
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", statusDotClass(status))} />
      {status}
    </span>
  );
}

export function Alert({
  variant,
  children,
  onDismiss,
}: {
  variant: "success" | "error" | "info";
  children: ReactNode;
  onDismiss?: () => void;
}) {
  const Icon = variant === "success" ? CircleCheck : variant === "error" ? CircleAlert : ShieldCheck;

  return (
    <div
      role="status"
      className={cn(
        "flex items-start gap-3 rounded-2xl border p-3.5 text-xs font-semibold leading-relaxed",
        variant === "success" && "border-black bg-black text-white",
        variant === "error" && "border-gray-300 bg-white text-gray-900",
        variant === "info" && "border-black/10 bg-white/70 text-gray-700 backdrop-blur-xl"
      )}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1">{children}</div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss message"
          className="shrink-0 rounded-full p-0.5 opacity-70 transition hover:opacity-100"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-black/10 bg-white/50 px-6 py-14 text-center backdrop-blur-xl sm:py-20">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-black/5 bg-white text-gray-900 shadow-sm">
        {icon || <PackageOpen className="h-6 w-6" aria-hidden="true" />}
      </div>
      <h3 className="text-base font-black text-gray-900">{title}</h3>
      {description && (
        <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-gray-500">{description}</p>
      )}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ButtonLink({
  href,
  children,
  variant = "primary",
  className,
}: {
  href: string;
  children: ReactNode;
  variant?: "primary" | "secondary" | "ghost";
  className?: string;
}) {
  const classes = {
    primary:
      "bg-black text-white hover:bg-gray-800 focus-visible:ring-black/20",
    secondary:
      "border border-black/10 bg-white/70 text-gray-900 backdrop-blur-xl hover:border-black/30 hover:bg-white focus-visible:ring-black/10",
    ghost: "text-gray-600 hover:bg-gray-100 hover:text-black focus-visible:ring-black/10",
  };

  return (
    <Link
      href={href}
      className={cn(
        "inline-flex min-h-10 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition focus:outline-none focus-visible:ring-2",
        classes[variant],
        className
      )}
    >
      {children}
    </Link>
  );
}

export function PrimaryButton({
  children,
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      className={cn(
        "inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-black px-4 py-2.5 text-xs font-bold text-white transition hover:bg-gray-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-black/20 disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export function SecondaryButton({
  children,
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      className={cn(
        "inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-black/10 bg-white/70 px-4 py-2.5 text-xs font-bold text-gray-900 backdrop-blur-xl transition hover:border-black/30 hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-black/10 disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export function TextField({
  label,
  hint,
  error,
  id,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  hint?: string;
  error?: string;
}) {
  const inputId = id || props.name;
  return (
    <div className="min-w-0">
      <label
        htmlFor={inputId}
        className="mb-1.5 block text-[10px] font-bold uppercase tracking-[0.16em] text-gray-500"
      >
        {label}
      </label>
      <input
        id={inputId}
        className={cn(
          "min-h-11 w-full rounded-xl border bg-white px-4 py-3 text-sm text-gray-950 outline-none transition placeholder:text-gray-400 focus:border-black focus:ring-2 focus:ring-black/10 disabled:cursor-not-allowed disabled:bg-gray-50 disabled:text-gray-500",
          error ? "border-gray-900" : "border-gray-200"
        )}
        {...props}
      />
      {error ? (
        <p className="mt-1.5 text-[11px] font-semibold text-gray-900">{error}</p>
      ) : hint ? (
        <p className="mt-1.5 text-[11px] text-gray-400">{hint}</p>
      ) : null}
    </div>
  );
}

export function TextAreaField({
  label,
  hint,
  id,
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement> & {
  label: string;
  hint?: string;
}) {
  const inputId = id || props.name;
  return (
    <div className="min-w-0">
      <label
        htmlFor={inputId}
        className="mb-1.5 block text-[10px] font-bold uppercase tracking-[0.16em] text-gray-500"
      >
        {label}
      </label>
      <textarea
        id={inputId}
        className="w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-950 outline-none transition placeholder:text-gray-400 focus:border-black focus:ring-2 focus:ring-black/10"
        {...props}
      />
      {hint && <p className="mt-1.5 text-[11px] text-gray-400">{hint}</p>}
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = "Confirm",
  busy,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  busy?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Close confirmation dialog"
        onClick={onCancel}
        className="absolute inset-0 bg-black/40 backdrop-blur-sm"
      />
      <div className="relative w-full max-w-md rounded-3xl border border-black/10 bg-white p-6 shadow-2xl">
        <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-2xl bg-gray-100 text-gray-900">
          <Trash2 className="h-5 w-5" aria-hidden="true" />
        </div>
        <h2 className="text-lg font-black tracking-tight text-gray-900">{title}</h2>
        <p className="mt-2 text-xs leading-relaxed text-gray-500">{description}</p>
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <SecondaryButton onClick={onCancel} disabled={busy}>
            Keep it
          </SecondaryButton>
          <PrimaryButton onClick={onConfirm} disabled={busy}>
            {busy ? <LoaderCircle className="h-4 w-4 animate-spin" /> : null}
            {busy ? "Working..." : confirmLabel}
          </PrimaryButton>
        </div>
      </div>
    </div>
  );
}

export function QuickAction({
  href,
  icon,
  label,
  description,
}: {
  href: string;
  icon: ReactNode;
  label: string;
  description: string;
}) {
  return (
    <Link
      href={href}
      className="group flex items-center gap-3 rounded-2xl border border-black/5 bg-white/70 p-3.5 backdrop-blur-xl transition hover:border-black/20 hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-black/10"
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-black/5 bg-gray-50 text-gray-900 transition group-hover:bg-black group-hover:text-white">
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-xs font-bold text-gray-900">{label}</span>
        <span className="block truncate text-[11px] text-gray-400">{description}</span>
      </span>
      <ArrowRight className="h-4 w-4 shrink-0 text-gray-300 transition group-hover:translate-x-0.5 group-hover:text-black" />
    </Link>
  );
}

export const icons = {
  ArrowRight,
  Check,
  CircleAlert,
  CircleCheck,
  LoaderCircle,
  PackageOpen,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  X,
};
