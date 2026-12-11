"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Building2,
  CalendarDays,
  Heart,
  Inbox,
  LayoutDashboard,
  LogIn,
  Map,
  Search,
  ShieldCheck,
  Sparkles,
  Store,
  UserPlus,
  X,
} from "lucide-react";

import { Logo } from "@/components/brand";
import { useAuth } from "@/components/providers";
import { LinkButton } from "@/components/ui/button";
import { cn, initials } from "@/lib/utils";

type Service = {
  href: string;
  title: string;
  description: string;
  icon: typeof Search;
  tone: string;
};

const SERVICES: Service[] = [
  {
    href: "/properties",
    title: "Explore rentals",
    description: "Homes, shops and offices with availability confirmed inside the freshness window.",
    icon: Search,
    tone: "bg-teal-50 text-teal-700",
  },
  {
    href: "/properties?listing_type=sale",
    title: "Buy a property",
    description: "Shops with stock, family homes and whole buildings — total asking price and inventory shown upfront.",
    icon: Store,
    tone: "bg-terracotta-100 text-terracotta-700",
  },
  {
    href: "/assisted",
    title: "Find it for me",
    description: "Share your budget and area. A local team checks real options and can inspect a place for you.",
    icon: Sparkles,
    tone: "bg-sage-100 text-teal-800",
  },
  {
    href: "/map",
    title: "Map search",
    description: "Start with the town you want, then narrow down by price, type and amenities.",
    icon: Map,
    tone: "bg-sand-200 text-ink-700",
  },
];

export function MobileServiceDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { user, hasPermission, isStaff, logout } = useAuth();
  const panelRef = useRef<HTMLElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const [mounted, setMounted] = useState(false);

  const isHost = hasPermission("property:create") || hasPermission("property:update");
  const dashboardHref = isStaff ? "/admin" : isHost ? "/dashboard/properties" : "/dashboard";
  const roleLabel = isStaff
    ? "Admin workspace"
    : isHost
      ? user?.roles.includes("property_seeker")
        ? "Landlord, seller & seeker"
        : "Landlord / seller"
      : "Seeker";

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const previousFocus = document.activeElement as HTMLElement | null;
    window.setTimeout(() => closeRef.current?.focus(), 80);

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      if (event.key !== "Tab" || !panelRef.current) return;
      const focusable = panelRef.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKey);
      previousFocus?.focus?.();
    };
  }, [open, onClose]);

  if (!mounted) return null;

  async function handleLogout() {
    onClose();
    await logout();
  }

  return createPortal(
    <div className={cn("fixed inset-0 z-[70] lg:hidden", !open && "pointer-events-none")} aria-hidden={!open}>
      <button
        type="button"
        aria-label="Close menu"
        tabIndex={open ? 0 : -1}
        onClick={onClose}
        className={cn(
          "absolute inset-0 bg-ink-950/45 backdrop-blur-sm transition-opacity duration-300",
          open ? "opacity-100" : "opacity-0",
        )}
      />

      <aside
        id="mobile-navigation"
        ref={panelRef}
        role="dialog"
        aria-modal={open}
        aria-label="Findora services and navigation"
        className={cn(
          "glass-panel-strong absolute inset-y-0 right-0 flex w-[min(92vw,25rem)] flex-col overflow-y-auto rounded-l-[2rem] border-y-0 border-r-0 px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] [&>*]:shrink-0",
          open ? "translate-x-0" : "translate-x-full",
        )}
      >
        <div className="flex items-center justify-between gap-3">
          <Logo />
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            className="neu-button rounded-xl border border-white/80 bg-white/80 p-2 text-ink-500 transition hover:text-ink-900"
            aria-label="Close menu"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="relative mt-4 overflow-hidden rounded-3xl bg-gradient-to-br from-teal-950 via-teal-900 to-teal-800 p-5 text-ivory-50">
          <div
            className="pointer-events-none absolute -right-12 -top-14 h-40 w-40 rounded-full bg-sage-300/25 blur-2xl"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute -bottom-16 -left-10 h-36 w-36 rounded-full bg-terracotta-500/25 blur-2xl"
            aria-hidden="true"
          />
          <p className="relative flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-teal-200">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            The Findora way
          </p>
          <p className="relative mt-2 font-display text-xl font-bold leading-snug">
            A verified space, without the guesswork.
          </p>
          <p className="relative mt-2 text-sm leading-6 text-teal-100/85">
            Every public listing is approved, and availability has to be freshly confirmed. Rentals show honest
            move-in costs; sales show the total asking price and exactly what is included.
          </p>
        </div>

        <div className="mt-5">
          <p className="px-1 text-[11px] font-bold uppercase tracking-[0.16em] text-ink-400">What you can do here</p>
          <div className="mt-2 space-y-1.5">
            {SERVICES.map((service, index) => {
              const Icon = service.icon;
              return (
                <Link
                  key={service.href}
                  href={service.href}
                  onClick={onClose}
                  className="group flex items-start gap-3 rounded-2xl border border-white/70 bg-white/65 p-3 transition hover:-translate-y-0.5 hover:border-teal-600/25 hover:bg-white"
                  style={{ transitionDelay: open ? `${index * 25}ms` : "0ms" }}
                >
                  <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-xl", service.tone)}>
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-ink-900">{service.title}</span>
                      <ArrowUpRight className="h-4 w-4 shrink-0 text-ink-300 transition group-hover:text-teal-700" aria-hidden="true" />
                    </span>
                    <span className="mt-0.5 block text-xs font-medium leading-5 text-ink-500">{service.description}</span>
                  </span>
                </Link>
              );
            })}
          </div>
        </div>

        <div className="mt-5 rounded-2xl border border-white/70 bg-white/55 p-3.5">
          {user ? (
            <>
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-700 text-xs font-bold text-ivory-50">
                  {initials(user.name)}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-ink-900">{user.name}</p>
                  <p className="truncate text-xs font-semibold text-teal-700">{roleLabel}</p>
                </div>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-1.5">
                <DrawerLink href={dashboardHref} icon={<LayoutDashboard className="h-4 w-4" />} label="Dashboard" onClick={onClose} />
                {isHost ? (
                  <>
                    <DrawerLink href="/dashboard/properties/new" icon={<Building2 className="h-4 w-4" />} label="List or sell" onClick={onClose} />
                    <DrawerLink href="/dashboard/properties" icon={<ShieldCheck className="h-4 w-4" />} label="My listings" onClick={onClose} />
                    {hasPermission("enquiry:manage") ? (
                      <DrawerLink href="/dashboard/enquiries" icon={<Inbox className="h-4 w-4" />} label="Enquiries" onClick={onClose} />
                    ) : null}
                  </>
                ) : (
                  <>
                    <DrawerLink href="/dashboard/favourites" icon={<Heart className="h-4 w-4" />} label="Saved" onClick={onClose} />
                    <DrawerLink href="/dashboard/viewings" icon={<CalendarDays className="h-4 w-4" />} label="Viewings" onClick={onClose} />
                    <DrawerLink href="/dashboard/requests" icon={<Sparkles className="h-4 w-4" />} label="Assisted" onClick={onClose} />
                  </>
                )}
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="mt-2 w-full rounded-xl px-3 py-2 text-left text-xs font-semibold text-terracotta-700 transition hover:bg-terracotta-100"
              >
                Sign out
              </button>
            </>
          ) : (
            <>
              <p className="text-sm font-bold text-ink-900">Start with the right account</p>
              <p className="mt-0.5 text-xs font-medium leading-5 text-ink-500">
                Save spaces, request viewings or list a rental or sale property.
              </p>
              <div className="mt-2.5 grid grid-cols-2 gap-1.5">
                <LinkButton href="/login" variant="outline" size="sm" onClick={onClose} className="w-full whitespace-nowrap text-[13px]">
                  <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                  Sign in
                </LinkButton>
                <LinkButton href="/register" size="sm" onClick={onClose} className="w-full whitespace-nowrap text-[13px]">
                  <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                  Create account
                </LinkButton>
              </div>
            </>
          )}
        </div>

        <nav className="mt-4 space-y-1 border-t border-ink-900/10 pt-3" aria-label="More about Findora">
          <p className="px-1 pb-1 text-[11px] font-bold uppercase tracking-[0.16em] text-ink-400">Good to know</p>
          <DrawerLink href="/trust" icon={<BadgeCheck className="h-4 w-4" />} label="How verification works" onClick={onClose} wide />
          <DrawerLink href="/landlord" icon={<Building2 className="h-4 w-4" />} label="List or sell a property" onClick={onClose} wide />
          <DrawerLink href="/trust#safety" icon={<ShieldCheck className="h-4 w-4" />} label="Safety and viewing guidance" onClick={onClose} wide />
        </nav>

        <div className="mt-auto pt-5">
          <Link
            href="/assisted"
            onClick={onClose}
            className="group flex items-center justify-between gap-3 rounded-2xl bg-terracotta-600 p-4 text-white transition hover:bg-terracotta-700"
          >
            <span>
              <span className="block text-sm font-bold">Can&apos;t visit yourself?</span>
              <span className="mt-0.5 block text-xs font-medium text-terracotta-50/90">
                Ask a local Findora team to check and inspect for you.
              </span>
            </span>
            <ArrowRight className="h-5 w-5 shrink-0 transition group-hover:translate-x-0.5" aria-hidden="true" />
          </Link>
          <p className="mt-3 px-1 text-center text-[11px] font-medium leading-5 text-ink-400">
            Built for Kenya · Approved listings · Local human help
          </p>
        </div>
      </aside>
    </div>,
    document.body,
  );
}

function DrawerLink({
  href,
  icon,
  label,
  onClick,
  wide,
}: {
  href: string;
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
  wide?: boolean;
}) {
  return (
    <Link
      href={href}
      onClick={onClick}
      className={cn(
        "flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-ink-600 transition hover:bg-white hover:text-ink-900",
        wide ? "w-full" : "min-w-0 text-xs",
      )}
    >
      <span className="text-ink-400">{icon}</span>
      <span className="truncate">{label}</span>
    </Link>
  );
}
