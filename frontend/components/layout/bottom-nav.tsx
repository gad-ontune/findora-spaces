"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  Building2,
  CalendarDays,
  Heart,
  Home,
  Inbox,
  LayoutDashboard,
  LogIn,
  Search,
  ShieldCheck,
  Sparkles,
  Store,
  UserRound,
  type LucideIcon,
} from "lucide-react";

import { useAuth } from "@/components/providers";
import { cn } from "@/lib/utils";

type Segment = {
  href: string;
  label: string;
  icon: LucideIcon;
  sale?: boolean;
};

function isActive(pathname: string, segment: Segment, saleView: boolean) {
  if (segment.sale) return saleView;
  if (pathname === "/") return segment.href === "/";
  if (segment.href === "/properties") {
    return !saleView && (pathname === "/properties" || pathname.startsWith("/properties/"));
  }
  return pathname === segment.href || pathname.startsWith(`${segment.href}/`);
}

export function BottomNav() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { user, loading, isStaff, hasPermission } = useAuth();
  const saleView = pathname === "/properties" && searchParams.get("listing_type") === "sale";

  if (loading) return null;

  const isHost = hasPermission("property:create") || hasPermission("property:update");

  let segments: Segment[];
  if (!user) {
    segments = [
      { href: "/", label: "Home", icon: Home },
      { href: "/properties", label: "Explore", icon: Search },
      { href: "/properties?listing_type=sale", label: "For sale", icon: Store, sale: true },
      { href: "/assisted", label: "Assist", icon: Sparkles },
      { href: "/login", label: "Sign in", icon: LogIn },
    ];
  } else if (isStaff) {
    segments = [
      { href: "/", label: "Home", icon: Home },
      { href: "/properties", label: "Explore", icon: Search },
      { href: "/admin", label: "Admin", icon: ShieldCheck },
      { href: "/dashboard/notifications", label: "Alerts", icon: Inbox },
      { href: "/dashboard", label: "Account", icon: UserRound },
    ];
  } else if (isHost) {
    segments = [
      { href: "/", label: "Home", icon: Home },
      { href: "/properties", label: "Explore", icon: Search },
      { href: "/dashboard/properties", label: "Listings", icon: Building2 },
      { href: "/dashboard/enquiries", label: "Enquiries", icon: Inbox },
      { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
    ];
  } else {
    segments = [
      { href: "/", label: "Home", icon: Home },
      { href: "/properties", label: "Explore", icon: Search },
      { href: "/dashboard/favourites", label: "Saved", icon: Heart },
      { href: "/dashboard/viewings", label: "Viewings", icon: CalendarDays },
      { href: "/dashboard", label: "Account", icon: UserRound },
    ];
  }

  const activeIndex = segments.findIndex((segment) => isActive(pathname, segment, saleView));

  return (
    <nav
      className="bottom-nav fixed inset-x-0 bottom-0 z-[60] px-3 pb-[max(0.65rem,env(safe-area-inset-bottom))] lg:hidden"
      aria-label="Quick navigation"
    >
      <div className="bottom-nav-shell glass-panel relative mx-auto max-w-md rounded-[1.6rem] p-1.5">
        <div
          className="bottom-nav-active pointer-events-none absolute inset-y-1.5 left-1.5 rounded-[1.25rem] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{
            width: `calc((100% - 0.75rem) / ${segments.length})`,
            transform: activeIndex >= 0 ? `translateX(${activeIndex * 100}%)` : "translateX(0)",
            opacity: activeIndex >= 0 ? 1 : 0,
          }}
          aria-hidden="true"
        />
        <div className="relative grid" style={{ gridTemplateColumns: `repeat(${segments.length}, minmax(0, 1fr))` }}>
          {segments.map((segment, index) => {
            const active = index === activeIndex;
            const Icon = segment.icon;
            return (
              <Link
                key={`${segment.href}-${segment.label}`}
                href={segment.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex min-w-0 flex-col items-center justify-center gap-0.5 rounded-[1.25rem] px-1 py-2 text-[10px] font-semibold leading-none transition-colors duration-200",
                  active ? "text-ivory-50" : "text-ink-500 hover:text-teal-800",
                )}
              >
                <Icon
                  className={cn(
                    "h-[19px] w-[19px] transition-all duration-200",
                    active && "scale-110 drop-shadow-[0_0_6px_rgba(183,221,230,0.85)]",
                  )}
                  aria-hidden="true"
                />
                <span className="truncate">{segment.label}</span>
                {segment.sale && !active ? (
                  <span
                    className="absolute right-2 top-1.5 h-1.5 w-1.5 rounded-full bg-terracotta-500 ring-2 ring-white/70"
                    aria-hidden="true"
                  />
                ) : null}
              </Link>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
