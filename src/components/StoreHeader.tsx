"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  ChevronDown,
  Heart,
  Menu,
  Search,
  ShoppingBag,
  X,
} from "lucide-react";
import CartIcon from "@/components/CartIcon";
import SearchOverlay from "@/components/SearchOverlay";
import UserMenu from "@/components/UserMenu";
import { useWishlist } from "@/context/WishlistContext";
import type { StoreBrand, StoreCategory, StoreSettings } from "@/types/storefront";

interface StoreHeaderProps {
  settings: StoreSettings;
  categories: StoreCategory[];
  brands: StoreBrand[];
}

const primaryLinks = [
  { href: "/", label: "Home" },
  { href: "/products", label: "Shop" },
  { href: "/gift-builder", label: "Gift builder" },
  { href: "/contact", label: "Contact" },
];

export default function StoreHeader({ settings, categories, brands }: StoreHeaderProps) {
  const pathname = usePathname();
  const { wishlistCount } = useWishlist();
  const [scrolled, setScrolled] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileSectionOpen, setMobileSectionOpen] = useState<
    "categories" | "brands" | null
  >(null);
  const [openCatalog, setOpenCatalog] = useState<"categories" | "brands" | null>(null);
  const catalogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 8);
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      window.removeEventListener("keydown", closeOnEscape);
      document.body.style.overflow = previousOverflow;
    };
  }, [mobileOpen]);

  useEffect(() => {
    if (!openCatalog) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (!catalogRef.current?.contains(event.target as Node)) {
        setOpenCatalog(null);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpenCatalog(null);
    };
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [openCatalog]);

  const isPrimaryActive = (href: string) =>
    href === "/"
      ? pathname === "/"
      : href === "/products"
        ? pathname.startsWith("/products")
        : pathname === href || pathname.startsWith(`${href}/`);

  const linkClass = (href: string) => {
    const active = isPrimaryActive(href);
    return `relative rounded-full px-3.5 py-1.5 text-[12px] font-semibold transition-all duration-200 ${
      active
        ? "bg-white text-neutral-950 shadow-[0_1px_3px_rgba(0,0,0,0.08)]"
        : "text-neutral-500 hover:text-neutral-950"
    }`;
  };

  const closeMobileMenu = () => {
    setMobileOpen(false);
    setMobileSectionOpen(null);
  };

  if (pathname === "/account" || pathname.startsWith("/account/")) {
    return null;
  }

  return (
    <>
      {settings.freeDeliveryThreshold > 0 && (
        <div className="bg-neutral-950 px-4 py-1.5 text-center text-[9px] font-medium uppercase tracking-[0.2em] text-neutral-300 sm:text-[10px]">
          Complimentary delivery on orders over{" "}
          <span className="font-bold text-white">
            LKR {settings.freeDeliveryThreshold.toLocaleString()}
          </span>
        </div>
      )}

      <header className="sticky top-0 z-50 print:hidden">
        <div
          className={`border-b transition-all duration-300 ${
            scrolled
              ? "border-black/10 bg-white/85 shadow-[0_10px_30px_rgba(0,0,0,0.06)] backdrop-blur-2xl"
              : "border-black/[0.06] bg-white/95 backdrop-blur-xl"
          }`}
        >
          <div className="mx-auto flex h-[64px] max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-7 lg:h-[72px] lg:px-10">
            <Link
              href="/"
              className="flex min-w-0 shrink-0 items-center gap-2.5 transition-opacity hover:opacity-80"
              aria-label={`${settings.storeName} home`}
            >
              {settings.logo ? (
                <Image
                  src={settings.logo}
                  alt={settings.storeName}
                  width={176}
                  height={48}
                  priority
                  unoptimized
                  className="h-8 w-auto max-w-[134px] object-contain sm:h-9 sm:max-w-[168px]"
                />
              ) : (
                <span className="max-w-[150px] truncate text-[13px] font-black uppercase tracking-[0.24em] text-neutral-950 sm:max-w-[210px] sm:text-sm">
                  {settings.storeName}
                </span>
              )}
            </Link>

            <nav
              ref={catalogRef}
              className="hidden items-center gap-0.5 rounded-full border border-black/[0.06] bg-neutral-100/75 p-1 backdrop-blur-md lg:flex"
              aria-label="Main navigation"
            >
              {primaryLinks.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className={linkClass(link.href)}
                  aria-current={isPrimaryActive(link.href) ? "page" : undefined}
                  onClick={() => setOpenCatalog(null)}
                >
                  {link.label}
                </Link>
              ))}

              {categories.length > 0 && (
                <div className="relative">
                  <button
                    type="button"
                    aria-expanded={openCatalog === "categories"}
                    onClick={() =>
                      setOpenCatalog((current) =>
                        current === "categories" ? null : "categories"
                      )
                    }
                    className={`inline-flex items-center gap-1 rounded-full px-3.5 py-1.5 text-[12px] font-semibold transition-all duration-200 ${
                      openCatalog === "categories"
                        ? "bg-white text-neutral-950 shadow-[0_1px_3px_rgba(0,0,0,0.08)]"
                        : "text-neutral-500 hover:text-neutral-950"
                    }`}
                  >
                    Categories
                    <ChevronDown
                      size={13}
                      className={`transition-transform duration-200 ${
                        openCatalog === "categories" ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                <AnimatePresence>
                  {openCatalog === "categories" && (
                    <motion.div
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 6 }}
                      transition={{ duration: 0.16 }}
                      className="absolute left-1/2 top-[calc(100%+18px)] z-50 w-[min(760px,calc(100vw-40px))] -translate-x-1/2 rounded-2xl border border-neutral-200 bg-white/95 p-5 shadow-[0_18px_55px_rgba(0,0,0,0.12)] backdrop-blur-xl"
                    >
                      <div className="mb-4 flex items-center justify-between">
                        <div>
                          <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-neutral-400">
                            Explore the collection
                          </p>
                          <h2 className="mt-1 text-sm font-black text-neutral-950">Shop by category</h2>
                        </div>
                        <Link
                          href="/products"
                          onClick={() => setOpenCatalog(null)}
                          className="text-[10px] font-bold text-neutral-500 transition hover:text-neutral-950"
                        >
                          View all products
                        </Link>
                      </div>
                      <div className="grid max-h-[min(55vh,420px)] grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-3">
                        {categories.map((category) => (
                          <Link
                            key={category._id}
                            href={`/products?category=${encodeURIComponent(category.slug)}`}
                            onClick={() => setOpenCatalog(null)}
                            className="group flex items-center gap-3 rounded-xl border border-transparent p-2 transition hover:border-neutral-200 hover:bg-neutral-50"
                          >
                            {category.image ? (
                              <Image
                                src={category.image}
                                alt=""
                                width={42}
                                height={42}
                                unoptimized
                                className="h-[42px] w-[42px] rounded-lg object-cover"
                              />
                            ) : (
                              <span className="grid h-[42px] w-[42px] place-items-center rounded-lg bg-neutral-100 text-[11px] font-black text-neutral-500">
                                {category.name.slice(0, 1)}
                              </span>
                            )}
                            <span className="min-w-0 truncate text-[11px] font-semibold text-neutral-700 group-hover:text-neutral-950">
                              {category.name}
                            </span>
                          </Link>
                        ))}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}

            {brands.length > 0 && (
              <div className="relative">
                <button
                  type="button"
                  aria-expanded={openCatalog === "brands"}
                  onClick={() =>
                    setOpenCatalog((current) => (current === "brands" ? null : "brands"))
                  }
                  className={`inline-flex items-center gap-1 rounded-full px-3.5 py-1.5 text-[12px] font-semibold transition-all duration-200 ${
                    openCatalog === "brands"
                      ? "bg-white text-neutral-950 shadow-[0_1px_3px_rgba(0,0,0,0.08)]"
                      : "text-neutral-500 hover:text-neutral-950"
                  }`}
                >
                  Brands
                  <ChevronDown
                    size={13}
                    className={`transition-transform duration-200 ${openCatalog === "brands" ? "rotate-180" : ""}`}
                  />
                </button>
                <AnimatePresence>
                  {openCatalog === "brands" && (
                    <motion.div
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 6 }}
                      transition={{ duration: 0.16 }}
                      className="absolute left-1/2 top-[calc(100%+18px)] z-50 w-72 -translate-x-1/2 rounded-2xl border border-neutral-200 bg-white/95 p-3 shadow-[0_18px_55px_rgba(0,0,0,0.12)] backdrop-blur-xl"
                    >
                      <p className="px-3 py-2 text-[9px] font-bold uppercase tracking-[0.18em] text-neutral-400">
                        Shop by brand
                      </p>
                      <div className="max-h-80 overflow-y-auto">
                        {brands.map((brand) => (
                          <Link
                            key={brand._id}
                            href={`/products?brand=${encodeURIComponent(brand.slug)}`}
                            onClick={() => setOpenCatalog(null)}
                            className="block rounded-xl px-3 py-2.5 text-[11px] font-semibold text-neutral-600 transition hover:bg-neutral-50 hover:text-neutral-950"
                          >
                            {brand.name}
                          </Link>
                        ))}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}
          </nav>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-transparent text-neutral-700 transition hover:border-black/[0.08] hover:bg-neutral-100/80 hover:text-neutral-950 sm:h-9 sm:w-auto sm:gap-2 sm:border-black/[0.08] sm:bg-neutral-100/70 sm:px-3.5"
              aria-label="Search products"
            >
              <Search size={16} strokeWidth={1.8} />
              <span className="hidden text-[11px] font-semibold text-neutral-500 sm:inline">Search</span>
            </button>

            <Link
              href="/wishlist"
              aria-label={`Wishlist${wishlistCount ? `, ${wishlistCount} items` : ""}`}
              className="relative hidden h-9 w-9 items-center justify-center rounded-full text-neutral-600 transition hover:bg-neutral-100/80 hover:text-neutral-950 md:inline-flex"
            >
              <Heart size={18} strokeWidth={1.8} />
              {wishlistCount > 0 && (
                <span className="absolute right-0.5 top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-neutral-950 px-1 text-[8px] font-bold text-white">
                  {wishlistCount > 99 ? "99+" : wishlistCount}
                </span>
              )}
            </Link>

            <div className="hidden md:block">
              <UserMenu />
            </div>
            <CartIcon />
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-black/[0.08] bg-neutral-100/70 text-neutral-800 transition hover:bg-neutral-200/70 lg:hidden"
              aria-label="Open navigation menu"
              aria-expanded={mobileOpen}
            >
              <Menu size={18} strokeWidth={1.8} />
            </button>
          </div>
          </div>
      </div>

      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            className="fixed inset-0 z-[80] lg:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.12 }}
          >
            <button
              type="button"
              aria-label="Close navigation menu"
              onClick={closeMobileMenu}
              className="absolute inset-0 h-full w-full bg-neutral-950/40"
            />
            <motion.aside
              role="dialog"
              aria-modal="true"
              aria-label="Store navigation"
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "tween", duration: 0.16, ease: "easeOut" }}
              className="absolute inset-y-0 right-0 flex w-[min(90vw,390px)] flex-col border-l border-neutral-200 bg-white shadow-2xl will-change-transform"
            >
              <div className="flex h-[68px] shrink-0 items-center justify-between border-b border-neutral-100 px-5">
                <span className="text-xs font-black uppercase tracking-[0.15em] text-neutral-950">
                  Explore
                </span>
                <button
                  type="button"
                  onClick={closeMobileMenu}
                  className="grid h-10 w-10 place-items-center rounded-full text-neutral-600 transition hover:bg-neutral-100"
                  aria-label="Close menu"
                >
                  <X size={20} />
                </button>
              </div>

              <nav className="flex-1 overflow-y-auto overscroll-contain px-5 py-5" aria-label="Mobile navigation">
                <div className="space-y-1">
                  {primaryLinks.map((link) => (
                    <Link
                      key={link.href}
                      href={link.href}
                      onClick={closeMobileMenu}
                      className={`flex min-h-12 items-center justify-between rounded-xl px-3 text-sm font-semibold transition ${
                        pathname === link.href || (link.href !== "/" && pathname.startsWith(`${link.href}/`))
                          ? "bg-neutral-100 text-neutral-950"
                          : "text-neutral-600 hover:bg-neutral-50 hover:text-neutral-950"
                      }`}
                    >
                      {link.label}
                      <span className="text-neutral-300">→</span>
                    </Link>
                  ))}
                </div>

                {categories.length > 0 && (
                  <section className="mt-7 border-t border-neutral-100 pt-5">
                    <button
                      type="button"
                      aria-expanded={mobileSectionOpen === "categories"}
                      onClick={() =>
                        setMobileSectionOpen((current) =>
                          current === "categories" ? null : "categories",
                        )
                      }
                      className="flex min-h-11 w-full items-center justify-between rounded-lg px-3 text-left text-[10px] font-bold uppercase tracking-[0.17em] text-neutral-500 transition hover:bg-neutral-50 hover:text-neutral-950"
                    >
                      Categories
                      <ChevronDown
                        size={15}
                        className={`transition-transform duration-150 ${
                          mobileSectionOpen === "categories" ? "rotate-180" : ""
                        }`}
                      />
                    </button>
                    {mobileSectionOpen === "categories" && (
                      <div className="mt-2 grid grid-cols-2 gap-1">
                        {categories.map((category) => (
                          <Link
                            key={category._id}
                            href={`/products?category=${encodeURIComponent(category.slug)}`}
                            onClick={closeMobileMenu}
                            className="flex min-h-11 items-center gap-2 rounded-lg px-3 text-[11px] font-semibold text-neutral-600 transition hover:bg-neutral-50 hover:text-neutral-950"
                          >
                            {category.image ? (
                              <Image
                                src={category.image}
                                alt=""
                                width={26}
                                height={26}
                                unoptimized
                                className="h-[26px] w-[26px] rounded-md object-cover"
                              />
                            ) : (
                              <span className="grid h-[26px] w-[26px] place-items-center rounded-md bg-neutral-100 text-[9px] font-bold">
                                {category.name.slice(0, 1)}
                              </span>
                            )}
                            <span className="line-clamp-2">{category.name}</span>
                          </Link>
                        ))}
                      </div>
                    )}
                  </section>
                )}

                {brands.length > 0 && (
                  <section className="mt-6 border-t border-neutral-100 pt-5">
                    <button
                      type="button"
                      aria-expanded={mobileSectionOpen === "brands"}
                      onClick={() =>
                        setMobileSectionOpen((current) =>
                          current === "brands" ? null : "brands",
                        )
                      }
                      className="flex min-h-11 w-full items-center justify-between rounded-lg px-3 text-left text-[10px] font-bold uppercase tracking-[0.17em] text-neutral-500 transition hover:bg-neutral-50 hover:text-neutral-950"
                    >
                      Brands
                      <ChevronDown
                        size={15}
                        className={`transition-transform duration-150 ${
                          mobileSectionOpen === "brands" ? "rotate-180" : ""
                        }`}
                      />
                    </button>
                    {mobileSectionOpen === "brands" && (
                      <div className="mt-2 grid grid-cols-2 gap-1">
                        {brands.map((brand) => (
                          <Link
                            key={brand._id}
                            href={`/products?brand=${encodeURIComponent(brand.slug)}`}
                            onClick={closeMobileMenu}
                            className="flex min-h-11 items-center rounded-lg px-3 text-[11px] font-semibold text-neutral-600 transition hover:bg-neutral-50 hover:text-neutral-950"
                          >
                            {brand.name}
                          </Link>
                        ))}
                      </div>
                    )}
                  </section>
                )}

                <section className="mt-6 border-t border-neutral-100 pt-5">
                  <h2 className="px-3 text-[9px] font-bold uppercase tracking-[0.17em] text-neutral-400">
                    Your account
                  </h2>
                  <div className="mt-3 px-1">
                    <UserMenu variant="mobile" onNavigate={closeMobileMenu} />
                  </div>
                  <Link
                    href="/wishlist"
                    onClick={closeMobileMenu}
                    className="mt-2 flex min-h-11 items-center gap-3 rounded-xl px-3 text-[12px] font-semibold text-neutral-600 transition hover:bg-neutral-50 hover:text-neutral-950"
                  >
                    <Heart size={17} />
                    Wishlist
                    {wishlistCount > 0 && (
                      <span className="ml-auto rounded-full bg-neutral-100 px-2 py-0.5 text-[9px] font-bold">
                        {wishlistCount}
                      </span>
                    )}
                  </Link>
                  <Link
                    href="/support"
                    onClick={closeMobileMenu}
                    className="mt-1 flex min-h-11 items-center gap-3 rounded-xl px-3 text-[12px] font-semibold text-neutral-600 transition hover:bg-neutral-50 hover:text-neutral-950"
                  >
                    <ShoppingBag size={17} />
                    Customer support
                  </Link>
                </section>
              </nav>

              {settings.contactPhone && (
                <div className="shrink-0 border-t border-neutral-100 px-6 py-4">
                  <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-neutral-400">
                    Need help?
                  </p>
                  <a
                    href={`tel:${settings.contactPhone.replace(/[^\d+]/g, "")}`}
                    className="mt-1 inline-block text-xs font-bold text-neutral-800"
                  >
                    {settings.contactPhone}
                  </a>
                </div>
              )}
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      <SearchOverlay isOpen={searchOpen} onClose={() => setSearchOpen(false)} />
      </header>
    </>
  );
}
