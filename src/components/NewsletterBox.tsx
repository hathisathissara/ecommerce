"use client";

import { useState } from "react";
import { ArrowRight, Mail } from "lucide-react";

type NewsletterBoxProps = {
  variant?: "section" | "footer";
};

export default function NewsletterBox({ variant = "section" }: NewsletterBoxProps) {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const handleSubscribe = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!email.trim()) return;

    setLoading(true);
    setMessage("");
    setError("");

    try {
      const response = await fetch("/api/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = await response.json();

      if (!response.ok) {
        setError(data.error || "Subscription failed. Please try again.");
        return;
      }

      setEmail("");
      setMessage(data.message || "Thank you for subscribing.");
    } catch (subscribeError) {
      console.error("Newsletter subscription failed:", subscribeError);
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const isFooter = variant === "footer";

  if (isFooter) {
    return (
      <section className="border-b border-[#292929] pb-10 sm:pb-12">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between lg:gap-12">
          <div className="max-w-md">
            <div className="flex items-center gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-[#292929] bg-[#141414] text-[#A1A1A1]">
                <Mail size={17} strokeWidth={1.5} />
              </span>
              <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#A1A1A1]">
                The Store Letter
              </p>
            </div>
            <h2 className="mt-4 text-[22px] font-semibold leading-tight tracking-[-0.02em] text-white sm:text-[28px]">
              Join our private list.
            </h2>
            <p className="mt-2 max-w-sm text-[12px] leading-6 text-[#A1A1A1]">
              New arrivals, considered edits, and occasional offers. Delivered with care.
            </p>
          </div>

          <div className="w-full lg:max-w-[440px]">
            <form onSubmit={handleSubscribe} className="flex flex-col gap-3 sm:flex-row sm:items-stretch">
              <label htmlFor="newsletter-email" className="sr-only">
                Email address
              </label>
              <input
                id="newsletter-email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="Enter your email address"
                autoComplete="email"
                className="h-12 min-h-12 min-w-0 flex-none rounded-none border border-[#292929] bg-[#141414] px-4 text-[12px] text-white outline-none transition duration-200 placeholder:text-[#A1A1A1] hover:border-[#3A3A3A] focus:border-[#6A6A6A] focus:ring-1 focus:ring-white/10 sm:flex-1"
                required
                disabled={loading}
                suppressHydrationWarning
              />
              <button
                type="submit"
                disabled={loading}
                className="inline-flex h-12 shrink-0 items-center justify-center gap-2 border border-white bg-white px-6 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#0B0B0B] transition duration-200 hover:bg-transparent hover:text-white disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? "Joining" : "Subscribe"}
                {!loading && <ArrowRight size={14} strokeWidth={1.5} />}
              </button>
            </form>
            <div className="min-h-[20px]">
              {message && (
                <p className="mt-3 text-[11px] text-[#D4D4D4]" role="status">
                  {message}
                </p>
              )}
              {error && (
                <p className="mt-3 text-[11px] text-[#D4D4D4]" role="alert">
                  {error}
                </p>
              )}
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="border-y border-neutral-200 bg-neutral-50">
      <div className="mx-auto flex max-w-[1440px] flex-col gap-6 px-5 py-9 sm:px-8 md:flex-row md:items-center md:justify-between md:gap-10 md:py-11 lg:px-10">
        <div className="flex items-start gap-4">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-neutral-200 bg-white text-neutral-700 shadow-sm">
            <Mail size={18} strokeWidth={1.7} />
          </span>
          <div>
            <p className="text-[9px] font-bold uppercase tracking-[0.17em] text-neutral-400">
              The store letter
            </p>
            <h2 className="mt-1 text-lg font-black tracking-tight text-neutral-950 sm:text-xl">
              A little something for your inbox.
            </h2>
            <p className="mt-1 max-w-md text-[11px] leading-5 text-neutral-500">
              New arrivals, thoughtful picks, and occasional offers. No noise.
            </p>
          </div>
        </div>

        <div className="w-full md:max-w-[460px]">
          <form onSubmit={handleSubscribe} className="flex flex-col gap-2 sm:flex-row">
            <label htmlFor="newsletter-email" className="sr-only">
              Email address
            </label>
            <input
              id="newsletter-email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="Your email address"
              autoComplete="email"
              className="h-11 min-w-0 flex-1 rounded-xl border border-neutral-200 bg-white px-4 text-xs text-neutral-900 outline-none transition placeholder:text-neutral-400 focus:border-neutral-700 focus:ring-2 focus:ring-neutral-900/5"
              required
              disabled={loading}
              suppressHydrationWarning
            />
            <button
              type="submit"
              disabled={loading}
              className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-neutral-950 px-5 text-xs font-bold text-white transition hover:bg-neutral-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? "Joining…" : "Subscribe"}
              {!loading && <ArrowRight size={14} />}
            </button>
          </form>
          {message && (
            <p className="mt-2 text-[10px] font-semibold text-neutral-700" role="status">
              {message}
            </p>
          )}
          {error && (
            <p className="mt-2 text-[10px] font-semibold text-neutral-700" role="alert">
              {error}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
