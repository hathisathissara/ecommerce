import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowUpRight,
  Banknote,
  Landmark,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Smartphone,
} from "lucide-react";
import NewsletterBox from "@/components/NewsletterBox";
import type { StoreSettings } from "@/types/storefront";

type IconComponent = (props: {
  size?: number;
  strokeWidth?: number;
  className?: string;
}) => ReactNode;

function InstagramIcon() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4.2" />
      <circle cx="17.35" cy="6.65" r="0.9" fill="currentColor" stroke="none" />
    </svg>
  );
}

function FacebookIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M22 12.06C22 6.5 17.52 2 12 2S2 6.5 2 12.06c0 5.02 3.66 9.18 8.44 9.94v-7.03H7.9v-2.91h2.54V9.85c0-2.52 1.49-3.92 3.78-3.92 1.1 0 2.24.2 2.24.2v2.47H15.2c-1.24 0-1.63.78-1.63 1.58v1.88h2.78l-.44 2.91h-2.34V20A10 10 0 0 0 22 12.06Z" />
    </svg>
  );
}

function FooterLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex min-h-7 w-fit items-center text-[12px] text-neutral-400 transition-colors duration-200 hover:text-white"
    >
      {children}
    </Link>
  );
}

function SocialLink({
  href,
  label,
  children,
}: {
  href: string;
  label: string;
  children: ReactNode;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={label}
      className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/10 text-neutral-400 transition duration-200 hover:border-white/40 hover:text-white"
    >
      {children}
    </a>
  );
}

export default function StoreFooter({ settings }: { settings: StoreSettings }) {
  const whatsappDigits = settings.whatsappNumber.replace(/\D/g, "");
  const phoneHref = settings.contactPhone.replace(/[^\d+]/g, "");
  const socialLinks = [
    { href: settings.instagramUrl, label: "Instagram", icon: InstagramIcon as IconComponent },
    { href: settings.facebookUrl, label: "Facebook", icon: FacebookIcon as IconComponent },
  ].filter((item): item is { href: string; label: string; icon: IconComponent } =>
    Boolean(item.href)
  );

  return (
    <footer className="print:hidden border-t border-white/10 bg-[#0A0A0A] text-white">
      <div className="mx-auto max-w-[1440px] px-5 pb-24 pt-10 sm:px-8 sm:pb-12 sm:pt-14 lg:px-10 lg:pb-10">
        <NewsletterBox variant="footer" />

        <div className="grid gap-10 border-b border-white/10 py-10 sm:grid-cols-2 lg:grid-cols-[1.3fr_0.75fr_0.85fr_1fr] lg:gap-12 lg:py-12">
          {/* Brand & App Download */}
          <section className="max-w-sm">
            <Link
              href="/"
              className="inline-flex min-h-9 items-center"
              aria-label={`${settings.storeName} home`}
            >
              {settings.logo ? (
                <Image
                  src={settings.logo}
                  alt={settings.storeName}
                  width={160}
                  height={46}
                  unoptimized
                  className="h-8 w-auto max-w-[160px] object-contain brightness-0 invert sm:h-9"
                />
              ) : (
                <span className="text-sm font-semibold uppercase tracking-[0.26em] text-white">
                  {settings.storeName}
                </span>
              )}
            </Link>

            <p className="mt-4 max-w-[290px] text-[12px] leading-6 text-neutral-400">
              Curated perfumes, beauty essentials and gift-worthy pieces delivered across Sri Lanka.
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Link
                href="/download"
                className="group inline-flex h-10 items-center gap-2 rounded-full bg-white px-4 text-[11px] font-bold uppercase tracking-[0.12em] text-neutral-950 transition hover:bg-neutral-200"
              >
                <Smartphone size={14} strokeWidth={1.8} aria-hidden="true" />
                <span>Download App</span>
                <ArrowUpRight
                  size={13}
                  strokeWidth={2}
                  className="transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>

              {socialLinks.map((social) => {
                const Icon = social.icon;
                return (
                  <SocialLink key={social.label} href={social.href} label={social.label}>
                    <Icon size={15} strokeWidth={1.5} />
                  </SocialLink>
                );
              })}
            </div>
          </section>

          {/* Explore */}
          <section>
            <h2 className="text-[10px] font-semibold uppercase tracking-[0.22em] text-neutral-500">
              Explore
            </h2>
            <nav className="mt-4 flex flex-col items-start gap-2" aria-label="Explore links">
              <FooterLink href="/">Home</FooterLink>
              <FooterLink href="/products">Shop All</FooterLink>
              <FooterLink href="/products?sort=newest">New Arrivals</FooterLink>
              <FooterLink href="/gift-builder">Gift Builder</FooterLink>
              <FooterLink href="/download">Mobile App</FooterLink>
            </nav>
          </section>

          {/* Customer Care */}
          <section>
            <h2 className="text-[10px] font-semibold uppercase tracking-[0.22em] text-neutral-500">
              Customer Care
            </h2>
            <nav className="mt-4 flex flex-col items-start gap-2" aria-label="Customer care links">
              <FooterLink href="/account">Profile</FooterLink>
              <FooterLink href="/track-order">Track Order</FooterLink>
              <FooterLink href="/refund-policy">Returns &amp; Cancellations</FooterLink>
              <FooterLink href="/support">Support</FooterLink>
              <FooterLink href="/contact">Contact</FooterLink>
            </nav>
          </section>

          {/* Contact */}
          <section>
            <h2 className="text-[10px] font-semibold uppercase tracking-[0.22em] text-neutral-500">
              Contact
            </h2>
            <div className="mt-4 space-y-3">
              {settings.contactPhone && (
                <a
                  href={`tel:${phoneHref}`}
                  className="group flex items-center gap-2.5 text-[12px] text-neutral-400 transition hover:text-white"
                >
                  <Phone size={14} strokeWidth={1.6} className="shrink-0 text-neutral-500 group-hover:text-neutral-300" />
                  <span>{settings.contactPhone}</span>
                </a>
              )}
              {settings.contactEmail && (
                <a
                  href={`mailto:${settings.contactEmail}`}
                  className="group flex items-center gap-2.5 text-[12px] text-neutral-400 transition hover:text-white"
                >
                  <Mail size={14} strokeWidth={1.6} className="shrink-0 text-neutral-500 group-hover:text-neutral-300" />
                  <span className="break-all">{settings.contactEmail}</span>
                </a>
              )}
              {settings.contactAddress && (
                <p className="flex items-start gap-2.5 text-[12px] leading-5 text-neutral-400">
                  <MapPin size={14} strokeWidth={1.6} className="mt-0.5 shrink-0 text-neutral-500" />
                  <span>{settings.contactAddress}</span>
                </p>
              )}
              {whatsappDigits && (
                <a
                  href={`https://wa.me/${whatsappDigits}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 inline-flex h-9 items-center gap-2 rounded-full border border-white/15 px-4 text-[11px] font-medium text-white transition hover:border-white hover:bg-white hover:text-neutral-950"
                >
                  <MessageCircle size={14} strokeWidth={1.6} />
                  <span>WhatsApp Support</span>
                </a>
              )}
            </div>
          </section>
        </div>

        {/* Minimal Bottom Bar */}
        <div className="flex flex-col gap-4 pt-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] text-neutral-500">
            <span>© {new Date().getFullYear()} {settings.storeName}</span>
            <Link href="/privacy-policy" className="transition hover:text-white">
              Privacy
            </Link>
            <Link href="/terms-of-service" className="transition hover:text-white">
              Terms
            </Link>
            <Link href="/refund-policy" className="transition hover:text-white">
              Returns
            </Link>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px] text-neutral-400">
            <span className="inline-flex items-center gap-1.5">
              <Banknote size={14} strokeWidth={1.5} className="text-neutral-500" />
              Cash on Delivery
            </span>
            <span className="h-3 w-px bg-white/10" aria-hidden="true" />
            <span className="inline-flex items-center gap-1.5">
              <Landmark size={14} strokeWidth={1.5} className="text-neutral-500" />
              Bank Transfer
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
