// src/app/(auth)/layout.tsx
// Standalone layout for authentication pages. It intentionally does not render
// the storefront header, footer, cart drawer, or WhatsApp button.
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AuthProvider } from "@/context/AuthContext";

export const metadata: Metadata = {
  title: "Account",
  description: "Sign in or create your Lumos Store account.",
  robots: {
    index: false,
    follow: true,
  },
};

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <AuthProvider>
      <div className="min-h-dvh bg-white">{children}</div>
    </AuthProvider>
  );
}
