// src/components/auth/AuthShell.tsx
import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, PackageCheck, ShieldCheck, Sparkles } from "lucide-react";

const assurances = [
  { icon: ShieldCheck, label: "Secure checkout" },
  { icon: Sparkles, label: "Curated collections" },
  { icon: PackageCheck, label: "Order tracking" },
];

export default function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="bg-white">
      <div className="grid min-h-dvh w-full lg:grid-cols-[1.03fr_0.97fr]">
        {/* Desktop-only editorial image panel */}
        <aside className="relative isolate hidden flex-col justify-between overflow-hidden bg-neutral-950 p-10 text-white lg:sticky lg:top-0 lg:flex lg:h-dvh xl:p-12 2xl:p-16">
          <Image
            src="/auth/lumos-lifestyle.jpg"
            alt="A shopper carrying premium shopping bags"
            fill
            sizes="(min-width: 1024px) 52vw, 0vw"
            className="object-cover object-center"
          />
          <div
            className="absolute inset-0 bg-gradient-to-b from-black/60 via-black/25 to-black/85"
            aria-hidden="true"
          />

          <div className="relative z-10 flex items-center justify-between gap-4">
            <Link
              href="/"
              className="group inline-flex items-center gap-3"
              aria-label="Lumos Store home"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/25 bg-white/10 text-sm font-black tracking-tight text-white backdrop-blur-sm transition group-hover:bg-white group-hover:text-neutral-950">
                L
              </span>
              <span className="leading-none">
                <span className="block text-[13px] font-black uppercase tracking-[0.3em] text-white">
                  Lumos
                </span>
                <span className="mt-1 block text-[8px] font-semibold uppercase tracking-[0.34em] text-white/60">
                  The Store
                </span>
              </span>
            </Link>
          </div>

          <div className="relative z-10 max-w-lg">
            <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-white/60">
              The Lumos Edit
            </p>
            <h2 className="mt-4 text-[clamp(2rem,3.4vw,3.25rem)] font-black leading-[1.05] tracking-[-0.03em] text-white">
              Considered luxury,
              <br /> delivered.
            </h2>
            <p className="mt-4 max-w-sm text-sm leading-6 text-white/70">
              Rare fragrances, beauty essentials and gift-worthy pieces—curated
              for the way you live.
            </p>
          </div>

          <ul className="relative z-10 flex flex-wrap items-center gap-x-5 gap-y-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-white/60">
            {assurances.map(({ icon: Icon, label }) => (
              <li key={label} className="inline-flex items-center gap-1.5">
                <Icon className="h-3.5 w-3.5" strokeWidth={1.8} aria-hidden="true" />
                {label}
              </li>
            ))}
          </ul>
        </aside>

        {/* Authentication form */}
        <section className="flex min-h-dvh flex-col items-center overflow-x-hidden bg-white px-4 py-5 sm:px-8 sm:py-8 lg:border-l lg:border-black/5 lg:px-10 lg:py-8 xl:px-14">
          <div className="my-auto w-full max-w-[400px] sm:max-w-[430px] lg:max-w-[440px] 2xl:max-w-[470px]">
            <Link
              href="/"
              className="mb-5 inline-flex items-center gap-3 sm:mb-7 lg:hidden"
              aria-label="Lumos Store home"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-neutral-950 text-sm font-black tracking-tight text-white sm:h-10 sm:w-10">
                L
              </span>
              <span className="leading-none">
                <span className="block text-[12px] font-black uppercase tracking-[0.28em] text-neutral-950">
                  Lumos
                </span>
                <span className="mt-1 block text-[8px] font-semibold uppercase tracking-[0.32em] text-neutral-400">
                  The Store
                </span>
              </span>
            </Link>

            <Link
              href="/"
              className="group mb-4 inline-flex min-h-9 items-center gap-1.5 rounded-full border border-neutral-200 bg-white px-3.5 py-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-neutral-500 transition hover:border-neutral-300 hover:bg-neutral-50 hover:text-neutral-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950/10 sm:mb-6 sm:min-h-10 sm:py-2"
            >
              <ArrowLeft
                className="h-3.5 w-3.5 transition-transform duration-200 group-hover:-translate-x-0.5"
                aria-hidden="true"
              />
              Back to store
            </Link>

            {children}
          </div>
        </section>
      </div>
    </div>
  );
}
