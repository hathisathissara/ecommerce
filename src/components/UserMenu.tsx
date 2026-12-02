// src/components/UserMenu.tsx
"use client";

import { useAuth } from "@/context/AuthContext";
import Link from "next/link";
import Image from "next/image";
import { useState } from "react";

export default function UserMenu() {
  const { user, loading, logout } = useAuth();
  const [open, setOpen] = useState(false);

  if (loading) {
    return <div className="w-8 h-8 rounded-full bg-gray-100 animate-pulse" />;
  }

  if (!user) {
    return (
      <Link
        href="/login"
        className="p-2 hover:bg-gray-50 rounded-full transition text-gray-700 flex items-center gap-1.5 text-xs font-bold"
        title="Sign In"
      >
        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor" className="w-5 h-5">
          <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0ZM4.501 20.118a7.5 7.5 0 0 1 14.998 0A17.933 17.933 0 0 1 12 21.75c-2.676 0-5.216-.584-7.499-1.632Z" />
        </svg>
        <span className="hidden sm:inline">Sign In</span>
      </Link>
    );
  }

  return (
    <div className="relative">
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-2 p-1 rounded-full hover:bg-gray-50 transition border border-gray-100"
      >
        {user.image ? (
          <div className="w-7 h-7 rounded-full overflow-hidden relative">
            <Image src={user.image} alt={user.name} fill unoptimized className="object-cover" />
          </div>
        ) : (
          <div className="w-7 h-7 rounded-full bg-black text-white flex items-center justify-center text-xs font-bold">
            {user.name[0].toUpperCase()}
          </div>
        )}
        <span className="hidden sm:inline text-xs font-bold pr-2 max-w-[90px] truncate">{user.name}</span>
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-48 bg-white border border-gray-100 rounded-2xl shadow-xl z-50 p-2 space-y-1 text-xs">
          <div className="px-3 py-2 border-b border-gray-50">
            <p className="font-bold text-gray-900 truncate">{user.name}</p>
            <p className="text-[10px] text-gray-400 truncate">{user.email}</p>
          </div>
          <Link
            href="/profile"
            onClick={() => setOpen(false)}
            className="block px-3 py-2 rounded-xl hover:bg-gray-50 font-semibold text-gray-700"
          >
            👤 My Profile
          </Link>
          <Link
            href="/my-orders"
            onClick={() => setOpen(false)}
            className="block px-3 py-2 rounded-xl hover:bg-gray-50 font-semibold text-gray-700"
          >
            📦 My Orders
          </Link>
          <button
            onClick={async () => {
              await logout();
              setOpen(false);
            }}
            className="w-full text-left px-3 py-2 rounded-xl hover:bg-red-50 font-semibold text-red-600"
          >
            🚪 Logout
          </button>
        </div>
      )}
    </div>
  );
}