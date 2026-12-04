"use client";

import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Archive,
  ChevronDown,
  ChevronRight,
  FileImage,
  Gift,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  MessageSquare,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  ShoppingBag,
  Star,
  Store,
  Smartphone,
  Tags,
  TicketPercent,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import styles from "./admin-shell.module.css";

type AdminNavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
};

type AdminNavSection = {
  label: string;
  items: AdminNavItem[];
};

const NAV_SECTIONS: AdminNavSection[] = [
  {
    label: "Overview",
    items: [{ label: "Dashboard", href: "/admin", icon: LayoutDashboard }],
  },
  {
    label: "Catalog",
    items: [
      { label: "Products", href: "/admin/products", icon: Package },
      { label: "Categories", href: "/admin/categories", icon: Archive },
      { label: "Brands", href: "/admin/brands", icon: Tags },
      { label: "Gift boxes", href: "/admin/boxes", icon: Gift },
      { label: "Banners", href: "/admin/banners", icon: FileImage },
    ],
  },
  {
    label: "Sales",
    items: [{ label: "Orders", href: "/admin/orders", icon: ShoppingBag }],
  },
  {
    label: "Marketing",
    items: [{ label: "Coupons", href: "/admin/coupons", icon: TicketPercent }],
  },
  {
    label: "Engagement",
    items: [
      { label: "Reviews", href: "/admin/reviews", icon: Star },
      { label: "Messages", href: "/admin/contact", icon: MessageSquare },
      { label: "Subscribers", href: "/admin/newsletter", icon: Mail },
    ],
  },
  {
    label: "System",
    items: [
      { label: "App updates", href: "/admin/app-updates", icon: Smartphone },
      { label: "Site settings", href: "/admin/settings", icon: Settings },
    ],
  },
];

function isActivePath(pathname: string, href: string) {
  return href === "/admin"
    ? pathname === href
    : pathname === href || pathname.startsWith(`${href}/`);
}

function getPageTitle(pathname: string, fallback: string) {
  if (pathname.endsWith("/new")) return "New product";
  if (pathname.includes("/edit")) return "Edit product";
  if (/^\/admin\/orders\/[^/]+$/.test(pathname)) return "Order details";
  return fallback;
}

export default function AdminLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [logoutError, setLogoutError] = useState("");

  useEffect(() => {
    if (!mobileOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [mobileOpen]);

  const activeSection = useMemo(
    () =>
      NAV_SECTIONS.map((section) => ({
        ...section,
        activeItem: section.items.find((item) => isActivePath(pathname, item.href)),
      })).find((section) => section.activeItem),
    [pathname]
  );
  const activeLabel = activeSection?.activeItem?.label || "Dashboard";
  const pageTitle = getPageTitle(pathname, activeLabel);

  if (pathname === "/admin/login") return <>{children}</>;

  const toggleSidebar = () => {
    setCollapsed((value) => !value);
  };

  const handleLogout = async () => {
    setLogoutError("");
    try {
      const response = await fetch("/api/admin/logout", { method: "POST" });
      if (!response.ok) throw new Error("Could not sign out. Please try again.");
      window.location.assign("/");
    } catch (error) {
      setLogoutError(
        error instanceof Error ? error.message : "Could not sign out. Please try again."
      );
    }
  };

  const sidebar = (
    <div className={styles.sidebarInner}>
      <Link
        href="/admin"
        className={styles.brand}
        aria-label="Store admin home"
        onClick={() => setMobileOpen(false)}
      >
        <span className={styles.brandMark}>A</span>
        <span className={styles.brandCopy}>
          <strong>STORE ADMIN</strong>
          <small>MANAGEMENT</small>
        </span>
      </Link>

      <nav className={styles.navigation} aria-label="Admin navigation">
        {NAV_SECTIONS.map((section) => (
          <section className={styles.navSection} key={section.label}>
            <p className={styles.sectionLabel}>{section.label}</p>
            {section.items.map((item) => {
              const active = isActivePath(pathname, item.href);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  title={collapsed ? item.label : undefined}
                  aria-current={active ? "page" : undefined}
                  className={`${styles.navLink} ${active ? styles.navLinkActive : ""}`}
                  onClick={() => setMobileOpen(false)}
                >
                  <Icon size={18} strokeWidth={1.8} aria-hidden="true" />
                  <span className={styles.navLabel}>{item.label}</span>
                  {active && <ChevronRight className={styles.activeArrow} size={15} />}
                </Link>
              );
            })}
          </section>
        ))}
      </nav>

      <div className={styles.sidebarFooter}>
        <Link
          href="/"
          className={styles.storeLink}
          title={collapsed ? "View storefront" : undefined}
          onClick={() => setMobileOpen(false)}
        >
          <Store size={17} aria-hidden="true" />
          <span className={styles.navLabel}>View storefront</span>
        </Link>
        <div className={styles.sidebarVersion}>
          <span className={styles.onlineDot} />
          <span className={styles.navLabel}>Store management</span>
        </div>
      </div>
    </div>
  );

  return (
    <div className={`${styles.shell} ${collapsed ? styles.collapsed : ""}`}>
      <aside className={styles.desktopSidebar}>{sidebar}</aside>

      {mobileOpen && (
        <div className={styles.mobileLayer}>
          <button
            type="button"
            className={styles.mobileBackdrop}
            aria-label="Close admin navigation"
            onClick={() => setMobileOpen(false)}
          />
          <aside className={styles.mobileSidebar}>
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className={styles.mobileClose}
              aria-label="Close menu"
            >
              <X size={19} />
            </button>
            {sidebar}
          </aside>
        </div>
      )}

      <div className={styles.workspace}>
        <header className={styles.header}>
          <div className={styles.headerTitle}>
            <button
              type="button"
              className={styles.mobileMenuButton}
              onClick={() => setMobileOpen(true)}
              aria-label="Open admin navigation"
            >
              <Menu size={19} />
            </button>
            <button
              type="button"
              className={styles.collapseButton}
              onClick={toggleSidebar}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              {collapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
            </button>
            <div className={styles.headingText}>
              <div className={styles.breadcrumbs}>
                <span>Admin</span>
                <ChevronRight size={13} aria-hidden="true" />
                <span>{activeSection?.label || "Overview"}</span>
                {pageTitle !== activeLabel && (
                  <>
                    <ChevronRight size={13} aria-hidden="true" />
                    <span>{pageTitle}</span>
                  </>
                )}
              </div>
              <h1>{pageTitle}</h1>
            </div>
          </div>

          <details className={styles.profileMenu}>
            <summary>
              <span className={styles.avatar}>A</span>
              <span className={styles.profileName}>
                <strong>Administrator</strong>
                <small>Store manager</small>
              </span>
              <ChevronDown size={15} aria-hidden="true" />
            </summary>
            <div className={styles.profileDropdown}>
              <Link href="/admin/settings" onClick={() => setMobileOpen(false)}>
                <Settings size={15} aria-hidden="true" />
                Site settings
              </Link>
              <button type="button" onClick={() => void handleLogout()}>
                <LogOut size={15} aria-hidden="true" />
                Sign out
              </button>
            </div>
          </details>
        </header>

        {logoutError && (
          <p className={styles.logoutError} role="alert">
            {logoutError}
          </p>
        )}
        <main className={styles.content}>{children}</main>
      </div>
    </div>
  );
}
