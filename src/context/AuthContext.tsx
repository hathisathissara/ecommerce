// src/context/AuthContext.tsx
"use client";

import { createContext, useContext, useState, useEffect } from "react";

interface UserType {
  _id: string;
  name: string;
  email: string;
  image?: string;
  phone?: string;
  address?: string;
  city?: string;
  postalCode?: string;
  provider?: "credentials" | "google" | "facebook";
}

interface AuthContextType {
  user: UserType | null;
  loading: boolean;
  refreshUser: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

async function fetchCurrentUser(): Promise<UserType | null | undefined> {
  const res = await fetch("/api/auth/me", { cache: "no-store" });
  if (!res.ok) return undefined;
  const data = await res.json();
  return (data.user as UserType) ?? null;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserType | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = async () => {
    try {
      const nextUser = await fetchCurrentUser();
      if (nextUser !== undefined) setUser(nextUser);
    } catch (err) {
      console.error("Auth check failed", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    const loadCurrentUser = async () => {
      try {
        const nextUser = await fetchCurrentUser();
        if (!cancelled && nextUser !== undefined) setUser(nextUser);
      } catch (err) {
        if (!cancelled) console.error("Auth check failed", err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    loadCurrentUser();
    return () => {
      cancelled = true;
    };
  }, []);

  const logout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, refreshUser, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider");
  return context;
}