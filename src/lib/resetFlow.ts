// src/lib/resetFlow.ts
// Client-safe session storage keys shared by the password recovery screens.
export const RESET_EMAIL_STORAGE_KEY = "lumos_reset_email";
export const RESET_TOKEN_STORAGE_KEY = "lumos_reset_token";

export function clearResetSession() {
  if (typeof window === "undefined") return;
  window.sessionStorage.removeItem(RESET_EMAIL_STORAGE_KEY);
  window.sessionStorage.removeItem(RESET_TOKEN_STORAGE_KEY);
}
