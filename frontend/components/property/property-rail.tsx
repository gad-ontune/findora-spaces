"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

import { PropertyCard } from "@/components/property/property-card";
import type { PropertySummary } from "@/lib/types";
import { cn } from "@/lib/utils";

const DESKTOP_COLUMNS = {
  2: "lg:grid-cols-2",
  3: "lg:grid-cols-3",
  4: "lg:grid-cols-4",
} as const;

export function PropertyRail({
  properties,
  className,
  desktopColumns = 3,
  desktopClassName,
  renderItem,
}: {
  properties: PropertySummary[];
  className?: string;
  desktopColumns?: keyof typeof DESKTOP_COLUMNS;
  /** Replaces the default desktop grid columns (the mobile rail stays the same). */
  desktopClassName?: string;
  renderItem?: (property: PropertySummary, state: { index: number; active: boolean }) => ReactNode;
}) {
  const railRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    const rail = railRef.current;
    if (!rail) return;

    const mobile = window.matchMedia("(max-width: 639px)");
    let frame = 0;

    function updateActive() {
      frame = 0;
      if (!mobile.matches || !rail) {
        setActiveIndex(-1);
        return;
      }
      const railRect = rail.getBoundingClientRect();
      const viewportCenter = railRect.left + railRect.width / 2;
      let next = 0;
      let shortest = Number.POSITIVE_INFINITY;
      Array.from(rail.children).forEach((child, index) => {
        const element = child as HTMLElement;
        const rect = element.getBoundingClientRect();
        const distance = Math.abs(rect.left + rect.width / 2 - viewportCenter);
        if (distance < shortest) {
          shortest = distance;
          next = index;
        }
      });
      setActiveIndex((current) => (current === next ? current : next));
    }

    function onScroll() {
      if (!frame) frame = window.requestAnimationFrame(updateActive);
    }

    updateActive();
    rail.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", updateActive);
    mobile.addEventListener("change", updateActive);

    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      rail.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", updateActive);
      mobile.removeEventListener("change", updateActive);
    };
  }, [properties.length]);

  return (
    <div
      ref={railRef}
      className={cn(
        "no-scrollbar -mx-4 flex min-w-0 snap-x snap-mandatory gap-0 overflow-x-auto px-[11vw] pb-3 pt-1 sm:mx-0 sm:grid sm:gap-5 sm:overflow-visible sm:px-0 sm:pb-0 sm:pt-0",
        desktopClassName ?? cn("sm:grid-cols-2", DESKTOP_COLUMNS[desktopColumns]),
        className,
      )}
    >
      {properties.map((property, index) => {
        const isActive = activeIndex === -1 || activeIndex === index;
        return (
          <div
            key={property.id}
            className={cn(
              "w-[78vw] max-w-[340px] shrink-0 snap-center snap-always transition-[transform,opacity] duration-300 ease-out sm:w-auto sm:max-w-none",
              index > 0 && "max-sm:-ml-4",
              isActive
                ? "z-10 max-sm:scale-100 max-sm:opacity-100"
                : "z-0 max-sm:scale-[0.94] max-sm:opacity-70",
            )}
          >
            {renderItem ? renderItem(property, { index, active: isActive }) : <PropertyCard property={property} className="h-full" />}
          </div>
        );
      })}
    </div>
  );
}
