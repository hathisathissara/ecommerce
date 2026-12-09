// src/components/auth/PasswordToggle.tsx
"use client";

import { Eye, EyeOff } from "lucide-react";

export default function PasswordToggle({
  visible,
  onToggle,
  label,
}: {
  visible: boolean;
  onToggle: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={visible ? `Hide ${label}` : `Show ${label}`}
      aria-pressed={visible}
      className="flex h-11 w-11 items-center justify-center rounded-lg text-neutral-400 transition hover:bg-neutral-100 hover:text-neutral-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950/15"
    >
      {visible ? (
        <EyeOff className="h-[17px] w-[17px]" strokeWidth={1.7} aria-hidden="true" />
      ) : (
        <Eye className="h-[17px] w-[17px]" strokeWidth={1.7} aria-hidden="true" />
      )}
    </button>
  );
}
