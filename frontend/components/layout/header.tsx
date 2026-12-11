"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  Building2,
  ChevronDown,
  Heart,
  Inbox,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  ShieldCheck,
  UserRound,
} from "lucide-react";

import { Logo } from "@/components/brand";
import { MobileServiceDrawer } from "@/components/layout/mobile-drawer";
import { useAuth } from "@/components/providers";
import { cn, initials } from "@/lib/utils";

const NAV = [
  { href: "/properties", label: "Browse spaces" },
  { href: "/properties?listing_type=sale", label: "For sale" },
  { href: "/map", label: "Map search" },
  { href: "/assisted", label: "Find it for me" },
  { href: "/trust", label: "How Findora works" },
];

export function Header() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading, logout, hasPermission, isStaff } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMobileOpen(false);
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const onClick = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) setMenuOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  async function handleLogout() {
    await logout();
    router.push("/");
    router.refresh();
  }

  const isHost = hasPermission("property:create") || hasPermission("property:update");
  const dashboardHref = isStaff
    ? "/admin"
    : isHost
      ? "/dashboard/properties"
      : "/dashboard";
  const roleLabel = isStaff
    ? "Admin workspace"
    : isHost
      ? user?.roles.includes("property_seeker")
        ? "Landlord, seller & seeker"
        : "Landlord / seller"
      : "Seeker";

  return (
    <header className="glass-topbar sticky top-0 z-50 border-b border-white/10">
      <div className="container-page flex h-16 items-center justify-between gap-4">
        <Logo light />

        <nav className="hidden items-center gap-1 lg:flex" aria-label="Main navigation">
          {NAV.map((item) => {
            const saleLink = item.href.includes("listing_type=sale");
            const active = saleLink
              ? false
              : pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "rounded-lg px-3 py-2 text-sm font-medium transition",
                  active
                    ? "bg-white/15 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.18)]"
                    : "text-teal-100/85 hover:bg-white/10 hover:text-white",
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden items-center gap-2 lg:flex">
          <Link
            href="/properties"
            className="rounded-lg p-2 text-teal-100/80 transition hover:bg-white/10 hover:text-white"
            aria-label="Search properties"
          >
            <Search className="h-5 w-5" aria-hidden="true" />
          </Link>
          {loading ? (
            <div className="h-10 w-28 animate-pulse rounded-xl bg-white/15" aria-hidden="true" />
          ) : user ? (
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((open) => !open)}
                className="flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 py-1.5 pl-1.5 pr-3 text-sm font-semibold text-ivory-50 transition hover:bg-white/15"
                aria-expanded={menuOpen}
                aria-haspopup="menu"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-ivory-50 text-xs font-bold text-teal-900">
                  {initials(user.name)}
                </span>
                <span className="max-w-28 truncate">{user.name.split(" ")[0]}</span>
                <ChevronDown className="h-4 w-4 text-teal-200" aria-hidden="true" />
              </button>
              {menuOpen ? (
                <div
                  role="menu"
                  className="glass-panel absolute right-0 mt-2 w-60 overflow-hidden rounded-2xl p-1.5 shadow-lift"
                >
                  <div className="border-b border-ink-900/10 px-3 py-2.5">
                    <p className="truncate text-sm font-semibold text-ink-900">{user.name}</p>
                    <p className="truncate text-xs font-semibold text-teal-700">{roleLabel}</p>
                  </div>
                  <MenuLink href={dashboardHref} icon={<LayoutDashboard className="h-4 w-4" />} label="Dashboard" />
                  {isHost ? (
                    <>
                      <MenuLink href="/dashboard/properties/new" icon={<Building2 className="h-4 w-4" />} label="List or sell a property" />
                      <MenuLink href="/dashboard/properties" icon={<ShieldCheck className="h-4 w-4" />} label="My listings" />
                      {hasPermission("enquiry:manage") ? (
                        <MenuLink href="/dashboard/enquiries" icon={<Inbox className="h-4 w-4" />} label="Enquiries" />
                      ) : null}
                    </>
                  ) : (
                    <>
                      <MenuLink href="/dashboard/favourites" icon={<Heart className="h-4 w-4" />} label="Saved spaces" />
                      <MenuLink href="/dashboard/viewings" icon={<LayoutDashboard className="h-4 w-4" />} label="My viewings" />
                    </>
                  )}
                  <MenuLink href="/dashboard/profile" icon={<UserRound className="h-4 w-4" />} label="Profile and security" />
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleLogout}
                    className="mt-1 flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-terracotta-700 transition hover:bg-terracotta-100"
                  >
                    <LogOut className="h-4 w-4" aria-hidden="true" />
                    Sign out
                  </button>
                </div>
              ) : null}
            </div>
          ) : (
            <>
              <Link
                href="/login"
                className="rounded-lg px-3 py-2 text-sm font-semibold text-ivory-50 transition hover:bg-white/10"
              >
                Sign in
              </Link>
              <Link
                href="/register"
                className="rounded-xl bg-ivory-50 px-3.5 py-2 text-sm font-semibold text-teal-900 shadow-sm transition hover:bg-ivory-100"
              >
                Create account
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-ivory-50 transition hover:bg-white/15 lg:hidden"
          onClick={() => setMobileOpen(true)}
          aria-expanded={mobileOpen}
          aria-controls="mobile-navigation"
          aria-label="Open menu"
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <MobileServiceDrawer open={mobileOpen} onClose={() => setMobileOpen(false)} />
    </header>
  );
}

function MenuLink({ href, icon, label }: { href: string; icon: React.ReactNode; label: string }) {
  return (
    <Link
      href={href}
      role="menuitem"
      className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-ink-600 transition hover:bg-ink-50 hover:text-ink-900"
    >
      <span className="text-ink-400">{icon}</span>
      {label}
    </Link>
  );
}
