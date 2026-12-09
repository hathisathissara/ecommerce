// src/components/auth/GoogleAuthButton.tsx
import { LoaderCircle } from "lucide-react";

export default function GoogleAuthButton({
  label,
  disabled = false,
}: {
  label: string;
  disabled?: boolean;
}) {
  return (
    <a
      href={disabled ? undefined : "/api/auth/google"}
      aria-disabled={disabled}
      tabIndex={disabled ? -1 : undefined}
      className={`inline-flex h-11 w-full items-center justify-center gap-3 rounded-xl border border-neutral-200 bg-white px-5 text-xs font-bold text-neutral-900 shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950/15 focus-visible:ring-offset-2 sm:h-12 ${
        disabled
          ? "pointer-events-none opacity-60"
          : "hover:border-neutral-300 hover:bg-neutral-50"
      }`}
    >
      {disabled ? (
        <LoaderCircle className="h-4 w-4 animate-spin text-neutral-500" aria-hidden="true" />
      ) : (
        <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
          <path
            fill="#EA4335"
            d="M12 5c1.6 0 3 .6 4.1 1.6l3.1-3.1C17.3 1.7 14.8 1 12 1 7.4 1 3.5 3.6 1.6 7.4l3.7 2.8C6.2 7.2 8.9 5 12 5z"
          />
          <path
            fill="#4285F4"
            d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5c-.3 1.5-1.1 2.8-2.4 3.6l3.7 2.9c2.2-2 3.7-5 3.7-8.7z"
          />
          <path
            fill="#FBBC05"
            d="M5.3 14.8c-.2-.8-.4-1.6-.4-2.5s.2-1.7.4-2.5L1.6 7C.6 8.5 0 10.2 0 12s.6 3.5 1.6 5l3.7-2.2z"
          />
          <path
            fill="#34A853"
            d="M12 23c3.2 0 6-1.1 8-3l-3.7-2.9c-1.1.7-2.5 1.2-4.3 1.2-3.1 0-5.8-2.1-6.7-5l-3.7 2.8C3.5 20.4 7.4 23 12 23z"
          />
        </svg>
      )}
      <span>{label}</span>
    </a>
  );
}
