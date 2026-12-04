"use client";

import { useState } from "react";
import { ArrowRight, Mail } from "lucide-react";

export default function NewsletterBox() {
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
