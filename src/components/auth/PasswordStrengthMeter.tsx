// src/components/auth/PasswordStrengthMeter.tsx
"use client";

import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { evaluatePasswordStrength } from "@/lib/password";

const SEGMENTS = 5;

export default function PasswordStrengthMeter({
  password,
  minLength,
}: {
  password: string;
  minLength?: number;
}) {
  const strength = evaluatePasswordStrength(password, minLength);

  return (
    <div className="mt-3">
      <div className="flex items-center justify-between gap-3">
        <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-neutral-400">
          Password strength
        </span>
        <span
          className={cn(
            "text-[10px] font-bold uppercase tracking-[0.16em]",
            strength.score >= 4 ? "text-neutral-950" : "text-neutral-500"
          )}
        >
          {strength.label}
        </span>
      </div>

      <div
        className="mt-2 grid grid-cols-5 gap-1.5"
        role="img"
        aria-label={`Password strength: ${strength.label}`}
      >
        {Array.from({ length: SEGMENTS }).map((_, index) => (
          <span
            key={index}
            className={cn(
              "h-1.5 rounded-full transition-colors duration-300",
              index < strength.score ? "bg-neutral-950" : "bg-neutral-200"
            )}
          />
        ))}
      </div>

      <ul className="mt-3.5 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
        {strength.requirements.map((requirement) => (
          <li
            key={requirement.id}
            className={cn(
              "flex items-center gap-1.5 text-[10.5px] leading-4 transition-colors",
              requirement.met ? "font-semibold text-neutral-900" : "text-neutral-400"
            )}
          >
            <span
              className={cn(
                "flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full border transition-colors",
                requirement.met
                  ? "border-neutral-950 bg-neutral-950 text-white"
                  : "border-neutral-300 bg-white text-transparent"
              )}
              aria-hidden="true"
            >
              <Check className="h-2 w-2" strokeWidth={3} />
            </span>
            <span>{requirement.label}</span>
            <span className="sr-only">{requirement.met ? "met" : "not met"}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
