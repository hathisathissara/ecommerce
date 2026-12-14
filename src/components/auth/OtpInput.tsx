// src/components/auth/OtpInput.tsx
"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

interface OtpInputProps {
  length?: number;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  autoFocus?: boolean;
  describedBy?: string;
  invalid?: boolean;
}

/**
 * Accessible, fully controlled 6-digit OTP field with automatic focus movement,
 * paste support and keyboard navigation.
 */
export default function OtpInput({
  length = 6,
  value,
  onChange,
  disabled = false,
  autoFocus = true,
  describedBy,
  invalid = false,
}: OtpInputProps) {
  const inputs = useRef<Array<HTMLInputElement | null>>([]);
  const digits = Array.from({ length }, (_, index) => value[index] ?? "");

  useEffect(() => {
    if (autoFocus) inputs.current[0]?.focus();
  }, [autoFocus]);

  const emit = (next: string[]) => {
    onChange(next.join("").replace(/\s/g, ""));
  };

  const focusAt = (index: number) => {
    const bounded = Math.max(0, Math.min(length - 1, index));
    inputs.current[bounded]?.focus();
    inputs.current[bounded]?.select();
  };

  const handleChange = (index: number, raw: string) => {
    const numbers = raw.replace(/\D/g, "");
    if (!numbers) {
      const next = [...digits];
      next[index] = "";
      emit(next);
      return;
    }

    const next = [...digits];
    let cursor = index;

    for (const char of numbers.split("")) {
      if (cursor >= length) break;
      next[cursor] = char;
      cursor += 1;
    }

    emit(next);
    focusAt(cursor > length - 1 ? length - 1 : cursor);
  };

  const handleKeyDown = (index: number, event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Backspace" && !digits[index] && index > 0) {
      event.preventDefault();
      const next = [...digits];
      next[index - 1] = "";
      emit(next);
      focusAt(index - 1);
      return;
    }

    if (event.key === "ArrowLeft" && index > 0) {
      event.preventDefault();
      focusAt(index - 1);
    }

    if (event.key === "ArrowRight" && index < length - 1) {
      event.preventDefault();
      focusAt(index + 1);
    }
  };

  const handlePaste = (event: React.ClipboardEvent<HTMLInputElement>) => {
    event.preventDefault();
    const pasted = event.clipboardData.getData("text").replace(/\D/g, "").slice(0, length);
    if (!pasted) return;

    const next = Array(length).fill("");
    pasted.split("").forEach((char, position) => {
      next[position] = char;
    });
    emit(next);
    focusAt(pasted.length >= length ? length - 1 : pasted.length);
  };

  return (
    <div
      className="grid grid-cols-6 gap-2 sm:gap-2.5"
      role="group"
      aria-label="6-digit verification code"
      aria-describedby={describedBy}
    >
      {Array.from({ length }).map((_, index) => (
        <input
          key={index}
          ref={(element) => {
            inputs.current[index] = element;
          }}
          type="text"
          inputMode="numeric"
          autoComplete={index === 0 ? "one-time-code" : "off"}
          pattern="[0-9]*"
          maxLength={1}
          value={digits[index]}
          disabled={disabled}
          aria-label={`Digit ${index + 1} of ${length}`}
          aria-invalid={invalid || undefined}
          onChange={(event) => handleChange(index, event.target.value)}
          onKeyDown={(event) => handleKeyDown(index, event)}
          onPaste={handlePaste}
          onFocus={(event) => event.target.select()}
          className={cn(
            "h-12 w-full min-w-0 rounded-xl border bg-white text-center text-lg font-black tabular-nums text-neutral-950 outline-none transition sm:h-14 sm:text-xl",
            invalid
              ? "border-neutral-900 focus:border-neutral-950 focus:ring-4 focus:ring-neutral-950/10"
              : "border-neutral-200 hover:border-neutral-300 focus:border-neutral-950 focus:ring-4 focus:ring-neutral-950/[0.06]",
            "disabled:cursor-not-allowed disabled:bg-neutral-50 disabled:text-neutral-400"
          )}
        />
      ))}
    </div>
  );
}
