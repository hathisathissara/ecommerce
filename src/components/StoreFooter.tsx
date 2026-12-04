import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Banknote,
  Landmark,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
} from "lucide-react";
import NewsletterBox from "@/components/NewsletterBox";
import type { StoreSettings } from "@/types/storefront";

function FooterLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="group inline-flex min-h-8 items-center text-[11px] font-medium text-neutral-400 transition-colors hover:text-white"
    >
      <span>{children}</span>
      <span className="ml-1 inline-block -translate-x-1 opacity-0 transition-all group-hover:translate-x-0 group-hover:opacity-70">
        →
      </span>
    </Link>
  );
}

export default function StoreFooter({ settings }: { settings: StoreSettings }) {
  const whatsappDigits = settings.whatsappNumber.replace(/\D/g, "");

  return (
    <footer className="print:hidden">
      <NewsletterBox />

      <div className="bg-neutral-950 text-white">
        <div className="mx-auto max-w-[1440px] px-5 pb-8 pt-12 sm:px-8 sm:pt-14 lg:px-10">
          <div className="grid gap-10 border-b border-white/10 pb-10 sm:grid-cols-2 lg:grid-cols-[1.25fr_0.8fr_1fr_1.15fr] lg:gap-12">
            <section>
              <Link href="/" className="inline-flex min-h-10 items-center" aria-label={`${settings.storeName} home`}>
                {settings.logo ? (
                  <Image
                    src={settings.logo}
                    alt={settings.storeName}
                    width={170}
                    height={46}
                    unoptimized
                    className="h-9 w-auto max-w-[170px] object-contain brightness-0 invert"
                  />
                ) : (
                  <span className="text-sm font-black uppercase tracking-[0.17em]">
                    {settings.storeName}
                  </span>
                )}
              </Link>
              <p className="mt-4 max-w-xs text-[11px] leading-6 text-neutral-400">
                Premium imported perfumes and cosmetics delivered across Sri Lanka.
              </p>
              <p className="mt-5 text-[9px] font-bold uppercase tracking-[0.17em] text-neutral-500">
                Curated for your everyday
              </p>
            </section>

            <section>
              <h2 className="text-[9px] font-bold uppercase tracking-[0.18em] text-neutral-500">
                Quick links
              </h2>
              <nav className="mt-4 flex flex-col items-start gap-1" aria-label="Footer quick links">
                <FooterLink href="/">Home</FooterLink>
                <FooterLink href="/products">Shop all products</FooterLink>
                <FooterLink href="/gift-builder">Gift box builder</FooterLink>
                <FooterLink href="/contact">Contact us</FooterLink>
              </nav>
            </section>

            <section>
              <h2 className="text-[9px] font-bold uppercase tracking-[0.18em] text-neutral-500">
                Customer support
              </h2>
              <nav className="mt-4 flex flex-col items-start gap-1" aria-label="Customer support links">
                <FooterLink href="/account">My account</FooterLink>
                <FooterLink href="/my-orders">My orders</FooterLink>
                <FooterLink href="/track-order">Track an order</FooterLink>
                <FooterLink href="/support">Customer support</FooterLink>
                <FooterLink href="/refund-policy">Returns &amp; cancellations</FooterLink>
              </nav>
            </section>

            <section>
              <h2 className="text-[9px] font-bold uppercase tracking-[0.18em] text-neutral-500">
                Get in touch
              </h2>
              <div className="mt-4 space-y-3">
                {settings.contactPhone && (
                  <a
                    href={`tel:${settings.contactPhone.replace(/[^\d+]/g, "")}`}
                    className="flex items-start gap-2.5 text-[11px] text-neutral-300 transition hover:text-white"
                  >
                    <Phone size={14} className="mt-0.5 shrink-0 text-neutral-500" />
                    <span>{settings.contactPhone}</span>
                  </a>
                )}
                {settings.contactEmail && (
                  <a
                    href={`mailto:${settings.contactEmail}`}
                    className="flex items-start gap-2.5 break-all text-[11px] text-neutral-300 transition hover:text-white"
                  >
                    <Mail size={14} className="mt-0.5 shrink-0 text-neutral-500" />
                    <span>{settings.contactEmail}</span>
                  </a>
                )}
                {settings.contactAddress && (
                  <p className="flex items-start gap-2.5 text-[11px] leading-5 text-neutral-300">
                    <MapPin size={14} className="mt-0.5 shrink-0 text-neutral-500" />
                    <span>{settings.contactAddress}</span>
                  </p>
                )}
                {whatsappDigits && (
                  <a
                    href={`https://wa.me/${whatsappDigits}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-9 items-center gap-2 rounded-full border border-white/15 px-3 text-[10px] font-semibold text-neutral-300 transition hover:border-white/40 hover:bg-white/5 hover:text-white"
                  >
                    <MessageCircle size={14} />
                    WhatsApp support
                  </a>
                )}
              </div>
            </section>
          </div>

          <div className="flex flex-col gap-6 py-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap gap-x-5 gap-y-2">
              <Link href="/privacy-policy" className="text-[10px] text-neutral-500 transition hover:text-white">
                Privacy
              </Link>
              <Link href="/terms-of-service" className="text-[10px] text-neutral-500 transition hover:text-white">
                Terms
              </Link>
              <Link href="/refund-policy" className="text-[10px] text-neutral-500 transition hover:text-white">
                Returns
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-[9px] font-semibold text-neutral-400">
              <span className="inline-flex items-center gap-1.5">
                <Banknote size={14} className="text-neutral-500" />
                Cash on delivery
              </span>
              <span className="hidden h-3 w-px bg-white/15 sm:block" />
              <span className="inline-flex items-center gap-1.5">
                <Landmark size={14} className="text-neutral-500" />
                Bank transfer
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-2 border-t border-white/10 pt-5 text-[9px] text-neutral-500 sm:flex-row sm:items-center sm:justify-between">
            <p>
              © {new Date().getFullYear()} {settings.storeName}. All rights reserved.
            </p>
            <p>Thoughtful service, secure checkout, island-wide delivery.</p>
          </div>
        </div>
      </div>
    </footer>
  );
}
