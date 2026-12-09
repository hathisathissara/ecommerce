// src/components/auth/AuthAlert.tsx
import { CircleAlert, CircleCheck, X } from "lucide-react";

export default function AuthAlert({
  message,
  variant = "error",
  onDismiss,
}: {
  message: string;
  variant?: "error" | "success";
  onDismiss?: () => void;
}) {
  const Icon = variant === "success" ? CircleCheck : CircleAlert;
  const isSuccess = variant === "success";

  return (
    <div
      role={isSuccess ? "status" : "alert"}
      aria-live="polite"
      className={`flex items-start gap-3 rounded-2xl border p-3.5 text-xs font-semibold leading-5 ${
        isSuccess
          ? "border-neutral-950 bg-neutral-950 text-white"
          : "border-neutral-950/10 bg-neutral-50 text-neutral-900"
      }`}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.8} aria-hidden="true" />
      <span className="min-w-0 flex-1">{message}</span>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss message"
          className={`shrink-0 rounded-full p-0.5 transition ${
            isSuccess ? "text-white/70 hover:text-white" : "text-neutral-400 hover:text-neutral-950"
          }`}
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
