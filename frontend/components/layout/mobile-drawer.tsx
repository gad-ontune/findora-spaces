"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Building2,
  CalendarDays,
  ChevronRight,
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

const PRIMARY = [
  { href: "/properties", label: "Browse spaces", icon: Search },
  { href: "/properties?listing_type=sale", label: "For sale", icon: Store },
  { href: "/map", label: "Map search", icon: Map },
  { href: "/assisted", label: "Find it for me", icon: Sparkles },
  { href: "/trust", label: "How Findora works", icon: BadgeCheck },
];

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
  const aboutBackRef = useRef<HTMLButtonElement>(null);
  const [mounted, setMounted] = useState(false);
  const [panel, setPanel] = useState<"main" | "about">("main");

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
    if (!open) setPanel("main");
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const previousFocus = document.activeElement as HTMLElement | null;
    window.setTimeout(() => closeRef.current?.focus(), 80);

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (panel === "about") setPanel("main");
        else onClose();
      }
      if (event.key !== "Tab" || !panelRef.current) return;
      const focusable = Array.from(
        panelRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((element) => !element.closest("[inert]"));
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
  }, [open, onClose, panel]);

  useEffect(() => {
    if (panel === "about") window.setTimeout(() => aboutBackRef.current?.focus(), 120);
    else if (open) closeRef.current?.focus();
  }, [panel, open]);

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
        aria-label="Findora navigation"
        className={cn(
          "glass-panel-strong absolute inset-y-0 right-0 flex w-[min(92vw,25rem)] flex-col overflow-hidden rounded-l-[2rem] border-y-0 border-r-0 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
          open ? "translate-x-0" : "translate-x-full",
        )}
      >
        {/* First level: navigation buttons */}
        <div
          className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4"
          inert={panel === "about"}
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

          <nav className="mt-5 space-y-1.5" aria-label="Main navigation">
            {PRIMARY.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onClose}
                  className="group flex items-center gap-3 rounded-2xl border border-white/70 bg-white/65 p-3 transition hover:border-teal-600/25 hover:bg-white"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-900 text-teal-100">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1 truncate text-sm font-bold text-ink-900">{item.label}</span>
                  <ChevronRight
                    className="h-4 w-4 shrink-0 text-ink-300 transition group-hover:translate-x-0.5 group-hover:text-teal-700"
                    aria-hidden="true"
                  />
                </Link>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={() => setPanel("about")}
            className="group mt-3 flex w-full items-center gap-3 rounded-2xl bg-teal-900 p-4 text-left text-ivory-50 transition hover:bg-teal-800"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/10 text-sage-300">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-bold">What Findora does</span>
              <span className="mt-0.5 block text-xs font-medium text-teal-100/80">
                Services, verification and how we work
              </span>
            </span>
            <ChevronRight className="h-5 w-5 shrink-0 text-teal-200 transition group-hover:translate-x-0.5" aria-hidden="true" />
          </button>

          <div className="mt-4 rounded-2xl border border-white/70 bg-white/55 p-3.5">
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

          <div className="mt-auto pt-5">
            <Link
              href="/assisted"
              onClick={onClose}
              className="group flex items-center justify-between gap-3 rounded-2xl border border-ink-900/10 bg-white p-4"
            >
              <span>
                <span className="block text-sm font-bold text-ink-900">Can&apos;t visit yourself?</span>
                <span className="mt-0.5 block text-xs font-medium text-ink-500">
                  Ask a local Findora team to check and inspect for you.
                </span>
              </span>
              <ArrowRight className="h-5 w-5 shrink-0 text-teal-700 transition group-hover:translate-x-0.5" aria-hidden="true" />
            </Link>
            <p className="mt-3 px-1 text-center text-[11px] font-medium leading-5 text-ink-400">
              Built for Kenya · Approved listings · Local human help
            </p>
          </div>
        </div>

        {/* Second level: floating explanation panel over the first */}
        <div
          role="region"
          aria-label="About Findora"
          inert={panel !== "about"}
          className={cn(
            "glass-panel-strong absolute inset-y-2 right-2 z-20 flex w-[calc(100%-1rem)] flex-col overflow-y-auto rounded-[1.6rem] border border-white/80 px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4 shadow-lift transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
            panel === "about" ? "translate-x-0" : "translate-x-[110%]",
          )}
        >
          <div className="flex items-center gap-2">
            <button
              ref={aboutBackRef}
              type="button"
              onClick={() => setPanel("main")}
              className="neu-button flex h-9 w-9 items-center justify-center rounded-xl border border-white/80 bg-white/80 text-ink-500 transition hover:text-ink-900"
              aria-label="Back to menu"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-teal-600">About</p>
              <p className="truncate font-display text-base font-bold text-ink-900">What Findora does</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="neu-button flex h-9 w-9 items-center justify-center rounded-xl border border-white/80 bg-white/80 text-ink-500 transition hover:text-ink-900"
              aria-label="Close menu"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="relative mt-4 overflow-hidden rounded-3xl bg-gradient-to-br from-teal-950 via-teal-900 to-teal-800 p-5 text-ivory-50">
            <div
              className="pointer-events-none absolute -right-12 -top-14 h-40 w-40 rounded-full bg-sage-300/25 blur-2xl"
              aria-hidden="true"
            />
            <div
              className="pointer-events-none absolute -bottom-16 -left-10 h-36 w-36 rounded-full bg-teal-500/25 blur-2xl"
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
              {SERVICES.map((service) => {
                const Icon = service.icon;
                return (
                  <Link
                    key={service.href}
                    href={service.href}
                    onClick={onClose}
                    className="group flex items-start gap-3 rounded-2xl border border-white/70 bg-white/65 p-3 transition hover:border-teal-600/25 hover:bg-white"
                  >
                    <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-xl", service.tone)}>
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-ink-900">{service.title}</span>
                        <ArrowUpRight
                          className="h-4 w-4 shrink-0 text-ink-300 transition group-hover:text-teal-700"
                          aria-hidden="true"
                        />
                      </span>
                      <span className="mt-0.5 block text-xs font-medium leading-5 text-ink-500">
                        {service.description}
                      </span>
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>

          <nav className="mt-4 space-y-1 border-t border-ink-900/10 pt-3" aria-label="More about Findora">
            <p className="px-1 pb-1 text-[11px] font-bold uppercase tracking-[0.16em] text-ink-400">Good to know</p>
            <DrawerLink href="/trust" icon={<BadgeCheck className="h-4 w-4" />} label="How verification works" onClick={onClose} wide />
            <DrawerLink href="/landlord" icon={<Building2 className="h-4 w-4" />} label="List or sell a property" onClick={onClose} wide />
            <DrawerLink href="/trust#safety" icon={<ShieldCheck className="h-4 w-4" />} label="Safety and viewing guidance" onClick={onClose} wide />
          </nav>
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
