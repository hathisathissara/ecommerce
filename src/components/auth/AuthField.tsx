// src/components/auth/AuthField.tsx
"use client";

import { useId } from "react";
import type { InputHTMLAttributes, ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface AuthFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  icon: LucideIcon;
  error?: string;
  labelAccessory?: ReactNode;
  trailing?: ReactNode;
}

export default function AuthField({
  label,
  icon: Icon,
  error,
  labelAccessory,
  trailing,
  id,
  className,
  ...props
}: AuthFieldProps) {
  const generatedId = useId();
  const inputId = id || props.name || generatedId;
  const errorId = `${inputId}-error`;

  return (
    <div className="min-w-0">
      <div className="mb-1.5 flex items-center justify-between gap-3 sm:mb-2">
        <label
          htmlFor={inputId}
          className="text-[10px] font-bold uppercase tracking-[0.18em] text-neutral-500"
        >
          {label}
        </label>
        {labelAccessory}
      </div>

      <div className="relative">
        <Icon
          className="pointer-events-none absolute left-4 top-1/2 h-[17px] w-[17px] -translate-y-1/2 text-neutral-400"
          strokeWidth={1.7}
          aria-hidden="true"
        />
        <input
          id={inputId}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          className={cn(
            "h-11 w-full rounded-xl border bg-white px-4 pl-11 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 sm:h-12",
            trailing ? "pr-14" : "",
            error
              ? "border-neutral-900 focus:border-neutral-950 focus:ring-4 focus:ring-neutral-950/10"
              : "border-neutral-200 hover:border-neutral-300 focus:border-neutral-950 focus:ring-4 focus:ring-neutral-950/[0.06]",
            "disabled:cursor-not-allowed disabled:bg-neutral-50 disabled:text-neutral-500",
            className
          )}
          {...props}
        />
        {trailing && (
          <div className="absolute inset-y-0 right-1.5 flex items-center">{trailing}</div>
        )}
      </div>

      {error && (
        <p id={errorId} className="mt-2 text-[11px] font-semibold leading-5 text-neutral-900">
          {error}
        </p>
      )}
    </div>
  );
}
