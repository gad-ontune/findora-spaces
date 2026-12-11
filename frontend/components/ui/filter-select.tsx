"use client";

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, Search } from "lucide-react";

import { cn } from "@/lib/utils";

export type FilterOption = {
  value: string;
  label: string;
  /** Optional shorter text for the closed button when space is tight. */
  shortLabel?: string;
  description?: string;
};

type PanelPosition = {
  top: number;
  left: number;
  width: number;
  maxHeight: number;
  openAbove: boolean;
};

/**
 * A compact, accessible select for filter bars. The native select is kept for
 * data-entry forms, while this component gives filters a styled, searchable
 * panel that does not get clipped by scrolling sidebars or modals.
 */
export function FilterSelect({
  value,
  onChange,
  options,
  label,
  placeholder = "Select",
  className,
  id,
  icon,
  size = "sm",
  searchable,
  align = "start",
}: {
  value: string;
  onChange: (value: string) => void;
  options: FilterOption[];
  label: string;
  placeholder?: string;
  className?: string;
  id?: string;
  icon?: ReactNode;
  size?: "sm" | "md" | "lg";
  searchable?: boolean;
  align?: "start" | "end";
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [position, setPosition] = useState<PanelPosition | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const optionRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const listboxId = useId();
  const searchId = useId();

  const selected = options.find((option) => option.value === value);
  const showSearch = searchable ?? options.length > 7;

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return options;
    return options.filter(
      (option) =>
        option.label.toLowerCase().includes(needle) ||
        option.shortLabel?.toLowerCase().includes(needle) ||
        option.description?.toLowerCase().includes(needle),
    );
  }, [options, query]);

  const updatePosition = useCallback(() => {
    const button = buttonRef.current;
    if (!button) return;
    const rect = button.getBoundingClientRect();
    const width = Math.min(Math.max(rect.width, 232), window.innerWidth - 24);
    let left = align === "end" ? rect.right - width : rect.left;
    left = Math.min(Math.max(12, left), window.innerWidth - width - 12);

    const spaceBelow = window.innerHeight - rect.bottom - 16;
    const spaceAbove = rect.top - 16;
    const openAbove = spaceBelow < 260 && spaceAbove > spaceBelow;
    const available = openAbove ? spaceAbove - 8 : spaceBelow - 8;
    const maxHeight = Math.max(180, Math.min(320, available));

    setPosition({
      top: openAbove ? rect.top - 6 : rect.bottom + 6,
      left,
      width,
      maxHeight,
      openAbove,
    });
  }, [align]);

  const closePanel = useCallback((returnFocus = false) => {
    setOpen(false);
    setQuery("");
    if (returnFocus) buttonRef.current?.focus();
  }, []);

  function openPanel() {
    updatePosition();
    const selectedIndex = options.findIndex((option) => option.value === value);
    setActiveIndex(selectedIndex >= 0 ? selectedIndex : 0);
    setQuery("");
    setOpen(true);
  }

  function select(option: FilterOption) {
    onChange(option.value);
    closePanel(true);
  }

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: MouseEvent) {
      const target = event.target as Node;
      if (buttonRef.current?.contains(target) || panelRef.current?.contains(target)) return;
      setOpen(false);
    }
    function onReposition() {
      updatePosition();
    }
    document.addEventListener("mousedown", onPointerDown);
    window.addEventListener("resize", onReposition);
    window.addEventListener("scroll", onReposition, true);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("resize", onReposition);
      window.removeEventListener("scroll", onReposition, true);
    };
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => {
      if (showSearch && window.matchMedia("(min-width: 640px)").matches) {
        searchRef.current?.focus();
      } else {
        panelRef.current?.focus();
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [open, showSearch]);

  useEffect(() => {
    if (!open) return;
    optionRefs.current[activeIndex]?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, open, filtered.length]);

  function onPanelKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      closePanel(true);
      return;
    }
    if (event.key === "Tab") {
      closePanel();
      return;
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((index) => Math.min(index + 1, Math.max(filtered.length - 1, 0)));
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((index) => Math.max(index - 1, 0));
      return;
    }
    if (event.key === "Home") {
      event.preventDefault();
      setActiveIndex(0);
      return;
    }
    if (event.key === "End") {
      event.preventDefault();
      setActiveIndex(Math.max(filtered.length - 1, 0));
      return;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      const option = filtered[activeIndex];
      if (option) select(option);
    }
  }

  return (
    <>
      <button
        ref={buttonRef}
        id={id}
        type="button"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        title={selected?.label}
        onClick={() => (open ? closePanel() : openPanel())}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            if (!open) openPanel();
          } else if (event.key === "Escape" && open) {
            event.preventDefault();
            closePanel();
          }
        }}
        className={cn(
          "inline-flex w-full items-center justify-between gap-2 rounded-xl border border-ink-900/10 bg-white font-medium text-ink-800 shadow-sm outline-none transition",
          "hover:border-teal-600/40 hover:shadow focus-visible:border-teal-500 focus-visible:ring-4 focus-visible:ring-teal-500/15",
          size === "sm" && "h-9 px-2.5 text-sm",
          size === "md" && "h-10 px-3 text-sm",
          size === "lg" && "h-11 px-3.5 text-sm",
          className,
        )}
      >
        {icon ? <span className="shrink-0 text-teal-600">{icon}</span> : null}
        <span className={cn("truncate", !selected && "text-ink-500")}>
          {selected?.shortLabel ?? selected?.label ?? placeholder}
        </span>
        <ChevronDown
          className={cn("h-4 w-4 shrink-0 text-ink-400 transition-transform duration-150", open && "rotate-180")}
          aria-hidden="true"
        />
      </button>

      {open && position
        ? createPortal(
            <div
              ref={panelRef}
              tabIndex={-1}
              onKeyDown={onPanelKeyDown}
              className="dropdown-panel fixed z-[80] overflow-hidden rounded-2xl border border-ink-900/10 bg-white p-1.5 shadow-lift outline-none ring-1 ring-ink-900/5"
              style={{
                top: position.top,
                left: position.left,
                width: position.width,
                maxHeight: position.maxHeight,
              }}
            >
              {showSearch ? (
                <div className="relative mb-1.5">
                  <Search
                    className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-400"
                    aria-hidden="true"
                  />
                  <input
                    ref={searchRef}
                    id={searchId}
                    value={query}
                    onChange={(event) => {
                      setQuery(event.target.value);
                      setActiveIndex(0);
                    }}
                    placeholder="Search options…"
                    aria-label={`Search ${label.toLowerCase()} options`}
                    className="h-9 w-full rounded-xl border border-ink-900/10 bg-ivory-50 pl-8 pr-2.5 text-sm text-ink-800 outline-none placeholder:text-ink-400 focus:border-teal-500 focus:bg-white focus:ring-2 focus:ring-teal-500/15"
                  />
                </div>
              ) : null}

              <div
                id={listboxId}
                role="listbox"
                aria-label={label}
                className="overflow-y-auto overscroll-contain"
                style={{ maxHeight: showSearch ? position.maxHeight - 48 : position.maxHeight }}
              >
                {filtered.length ? (
                  filtered.map((option, index) => {
                    const isSelected = option.value === value;
                    return (
                      <button
                        key={option.value || "__all"}
                        ref={(node) => {
                          optionRefs.current[index] = node;
                        }}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onMouseEnter={() => setActiveIndex(index)}
                        onClick={() => select(option)}
                        className={cn(
                          "flex w-full items-start justify-between gap-2 rounded-xl px-2.5 py-2 text-left transition",
                          index === activeIndex && "bg-ivory-100",
                          isSelected && "bg-teal-50 hover:bg-teal-50",
                        )}
                      >
                        <span className="min-w-0">
                          <span
                            className={cn(
                              "block truncate text-sm",
                              isSelected ? "font-semibold text-teal-800" : "font-medium text-ink-700",
                            )}
                          >
                            {option.label}
                          </span>
                          {option.description ? (
                            <span className="mt-0.5 block text-xs leading-4 text-ink-400">
                              {option.description}
                            </span>
                          ) : null}
                        </span>
                        {isSelected ? (
                          <Check className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" aria-hidden="true" />
                        ) : null}
                      </button>
                    );
                  })
                ) : (
                  <p className="px-3 py-6 text-center text-sm text-ink-400">No matches</p>
                )}
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
