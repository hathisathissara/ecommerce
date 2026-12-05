import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Banknote,
  Headset,
  Landmark,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  ShieldCheck,
  Truck,
  Wallet,
} from "lucide-react";
import NewsletterBox from "@/components/NewsletterBox";
import type { StoreSettings } from "@/types/storefront";

type IconComponent = (props: { size?: number; strokeWidth?: number; className?: string }) => ReactNode;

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
      className="group inline-flex min-h-8 w-fit items-center text-[12px] leading-5 text-[#A1A1A1] transition duration-200 hover:text-white"
    >
      <span className="border-b border-transparent pb-px transition duration-200 group-hover:border-[#6A6A6A]">
        {children}
      </span>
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
      className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#292929] bg-[#141414] text-[#A1A1A1] transition duration-200 hover:-translate-y-0.5 hover:border-[#4A4A4A] hover:text-white"
    >
      {children}
    </a>
  );
}

const benefits = [
  {
    icon: Truck,
    title: "Island-wide Delivery",
    description: "Carefully packed and delivered across Sri Lanka.",
  },
  {
    icon: ShieldCheck,
    title: "Secure Shopping",
    description: "Trusted checkout and protected customer details.",
  },
  {
    icon: Wallet,
    title: "Flexible Payments",
    description: "Cash on delivery and bank transfer available.",
  },
  {
    icon: Headset,
    title: "Customer Support",
    description: "Personal assistance when you need it.",
  },
];

export default function StoreFooter({ settings }: { settings: StoreSettings }) {
  const whatsappDigits = settings.whatsappNumber.replace(/\D/g, "");
  const phoneHref = settings.contactPhone.replace(/[^\d+]/g, "");
  const socialLinks = [
    { href: settings.instagramUrl, label: "Instagram", icon: InstagramIcon as IconComponent },
    { href: settings.facebookUrl, label: "Facebook", icon: FacebookIcon as IconComponent },
  ].filter((item): item is { href: string; label: string; icon: IconComponent } => Boolean(item.href));

  return (
    <footer className="print:hidden">
      <div className="bg-[#0B0B0B] text-white">
        <div className="mx-auto max-w-[1440px] px-5 pb-24 pt-10 sm:px-8 sm:pb-12 sm:pt-12 lg:px-10 lg:pb-10">
          <NewsletterBox variant="footer" />

          <section className="border-b border-[#292929] py-8 sm:py-9" aria-label="Store benefits">
            <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-4 xl:gap-8">
              {benefits.map((benefit) => {
                const Icon = benefit.icon;
                return (
                  <div key={benefit.title} className="flex items-start gap-3">
                    <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-full border border-[#292929] bg-[#141414] text-[#D4D4D4]">
                      <Icon size={16} strokeWidth={1.5} />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[12px] font-medium tracking-[0.01em] text-white">
                        {benefit.title}
                      </p>
                      <p className="mt-1 text-[11px] leading-5 text-[#A1A1A1]">
                        {benefit.description}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <div className="grid gap-10 border-b border-[#292929] py-10 sm:grid-cols-2 sm:gap-x-10 sm:py-12 lg:grid-cols-[1.2fr_0.75fr_0.9fr_1fr] lg:gap-12">
            <section className="max-w-sm">
              <Link href="/" className="inline-flex min-h-10 items-center" aria-label={`${settings.storeName} home`}>
                {settings.logo ? (
                  <Image
                    src={settings.logo}
                    alt={settings.storeName}
                    width={180}
                    height={52}
                    unoptimized
                    className="h-9 w-auto max-w-[180px] object-contain brightness-0 invert sm:h-10"
                  />
                ) : (
                  <span className="text-[15px] font-semibold uppercase tracking-[0.24em] text-white">
                    {settings.storeName}
                  </span>
                )}
              </Link>
              <p className="mt-5 max-w-[300px] text-[12px] leading-7 text-[#A1A1A1]">
                Premium imported perfumes and cosmetics delivered across Sri Lanka.
              </p>
              <p className="mt-5 text-[10px] font-medium uppercase tracking-[0.2em] text-[#7D7D7D]">
                The art of everyday luxury
              </p>

              {socialLinks.length > 0 && (
                <div className="mt-6 flex items-center gap-3">
                  {socialLinks.map((social) => {
                    const Icon = social.icon;
                    return (
                      <SocialLink key={social.label} href={social.href} label={social.label}>
                        <Icon size={15} strokeWidth={1.5} />
                      </SocialLink>
                    );
                  })}
                </div>
              )}
            </section>

            <section>
              <h2 className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#7D7D7D]">
                Explore
              </h2>
              <nav className="mt-5 flex flex-col items-start gap-2.5" aria-label="Explore links">
                <FooterLink href="/">Home</FooterLink>
                <FooterLink href="/products">Shop All Products</FooterLink>
                <FooterLink href="/gift-builder">Gift Box Builder</FooterLink>
                <FooterLink href="/products?sort=newest">New Arrivals</FooterLink>
                <FooterLink href="/download">Download Android App</FooterLink>
                <FooterLink href="/contact">Contact Us</FooterLink>
              </nav>
            </section>

            <section>
              <h2 className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#7D7D7D]">
                Customer Care
              </h2>
              <nav className="mt-5 flex flex-col items-start gap-2.5" aria-label="Customer care links">
                <FooterLink href="/account">My Account</FooterLink>
                <FooterLink href="/my-orders">My Orders</FooterLink>
                <FooterLink href="/track-order">Track an Order</FooterLink>
                <FooterLink href="/refund-policy">Returns &amp; Cancellations</FooterLink>
                <FooterLink href="/support">Customer Support</FooterLink>
              </nav>
            </section>

            <section>
              <h2 className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#7D7D7D]">
                Contact
              </h2>
              <div className="mt-5 space-y-4">
                {settings.contactPhone && (
                  <a
                    href={`tel:${phoneHref}`}
                    className="group flex items-start gap-3 text-[12px] leading-6 text-[#A1A1A1] transition duration-200 hover:text-white"
                  >
                    <Phone size={15} strokeWidth={1.5} className="mt-0.5 shrink-0 text-[#7D7D7D] transition duration-200 group-hover:text-[#D4D4D4]" />
                    <span>{settings.contactPhone}</span>
                  </a>
                )}
                {settings.contactEmail && (
                  <a
                    href={`mailto:${settings.contactEmail}`}
                    className="group flex items-start gap-3 text-[12px] leading-6 text-[#A1A1A1] transition duration-200 hover:text-white"
                  >
                    <Mail size={15} strokeWidth={1.5} className="mt-0.5 shrink-0 text-[#7D7D7D] transition duration-200 group-hover:text-[#D4D4D4]" />
                    <span className="break-all">{settings.contactEmail}</span>
                  </a>
                )}
                {settings.contactAddress && (
                  <p className="flex items-start gap-3 text-[12px] leading-6 text-[#A1A1A1]">
                    <MapPin size={15} strokeWidth={1.5} className="mt-0.5 shrink-0 text-[#7D7D7D]" />
                    <span>{settings.contactAddress}</span>
                  </p>
                )}
                {whatsappDigits && (
                  <a
                    href={`https://wa.me/${whatsappDigits}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-10 items-center gap-2 border border-[#3A3A3A] bg-transparent px-4 text-[11px] font-medium tracking-[0.04em] text-white transition duration-200 hover:border-white hover:bg-white hover:text-[#0B0B0B]"
                  >
                    <MessageCircle size={15} strokeWidth={1.5} />
                    WhatsApp Support
                  </a>
                )}
              </div>
            </section>
          </div>

          <div className="flex flex-col gap-5 pt-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="flex flex-col gap-4">
              <nav className="flex flex-wrap gap-x-5 gap-y-2" aria-label="Legal links">
                <Link href="/privacy-policy" className="text-[11px] text-[#8A8A8A] transition duration-200 hover:text-white">
                  Privacy Policy
                </Link>
                <Link href="/terms-of-service" className="text-[11px] text-[#8A8A8A] transition duration-200 hover:text-white">
                  Terms &amp; Conditions
                </Link>
                <Link href="/refund-policy" className="text-[11px] text-[#8A8A8A] transition duration-200 hover:text-white">
                  Returns Policy
                </Link>
              </nav>
              <p className="text-[11px] text-[#6F6F6F]">
                © {new Date().getFullYear()} {settings.storeName}. All rights reserved.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-3 text-[11px] text-[#A1A1A1]">
              <span className="inline-flex items-center gap-2">
                <Banknote size={15} strokeWidth={1.5} className="text-[#7D7D7D]" />
                Cash on Delivery
              </span>
              <span className="hidden h-3.5 w-px bg-[#292929] sm:block" aria-hidden="true" />
              <span className="inline-flex items-center gap-2">
                <Landmark size={15} strokeWidth={1.5} className="text-[#7D7D7D]" />
                Bank Transfer
              </span>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
