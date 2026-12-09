// src/components/auth/AuthSubmitButton.tsx
import { ArrowRight, LoaderCircle } from "lucide-react";

export default function AuthSubmitButton({
  loading,
  label,
  loadingLabel,
  disabled = false,
}: {
  loading: boolean;
  label: string;
  loadingLabel: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="submit"
      disabled={loading || disabled}
      aria-busy={loading}
      className="group inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-neutral-950 px-6 text-[11px] font-bold uppercase tracking-[0.18em] text-white shadow-[0_12px_28px_-16px_rgba(0,0,0,0.7)] transition hover:bg-neutral-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950/25 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 sm:h-12"
    >
      {loading ? (
        <>
          <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
          <span>{loadingLabel}</span>
        </>
      ) : (
        <>
          <span>{label}</span>
          <ArrowRight
            className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
            aria-hidden="true"
          />
        </>
      )}
    </button>
  );
}
