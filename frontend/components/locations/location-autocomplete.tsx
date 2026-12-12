"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Loader2, MapPin, Search } from "lucide-react";

import { Input } from "@/components/ui/form";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";

export type LocationSuggestion = {
  id: string;
  type: string;
  name: string;
  context?: string | null;
  town_id?: string | null;
  town_name?: string | null;
  county?: string | null;
  latitude?: number | null;
  longitude?: number | null;
};

const TYPE_LABELS: Record<string, string> = {
  county: "County",
  sub_county: "Sub-county",
  town: "Town",
  neighbourhood: "Neighbourhood",
  locality: "Area",
  landmark: "Landmark",
};

export function LocationAutocomplete({
  id,
  value,
  onChange,
  onSelect,
  placeholder = "Type a town, estate or landmark",
  required,
  maxLength = 120,
  kinds,
  disabled,
  className,
  inputClassName,
}: {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  onSelect?: (suggestion: LocationSuggestion) => void;
  placeholder?: string;
  required?: boolean;
  maxLength?: number;
  kinds?: string[];
  disabled?: boolean;
  className?: string;
  inputClassName?: string;
}) {
  const generatedId = useId();
  const inputId = id ?? `location-${generatedId}`;
  const listId = `${inputId}-suggestions`;
  const [suggestions, setSuggestions] = useState<LocationSuggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [active, setActive] = useState(-1);
  const [error, setError] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const skipFetch = useRef(false);

  useEffect(() => {
    const term = value.trim();
    if (skipFetch.current) {
      skipFetch.current = false;
      return;
    }
    if (term.length < 2) {
      setSuggestions([]);
      setLoading(false);
      setError(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    const timer = window.setTimeout(async () => {
      try {
        const payload = await api.get<{ results: LocationSuggestion[] }>("/locations/search", {
          q: term,
          limit: 8,
        });
        if (cancelled) return;
        const filtered = kinds?.length
          ? payload.results.filter((item) => kinds.includes(item.type))
          : payload.results;
        setSuggestions(filtered.slice(0, 8));
        setError(false);
        setOpen(true);
        setActive(-1);
      } catch {
        if (!cancelled) {
          setSuggestions([]);
          setError(true);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 280);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [value, kinds]);

  useEffect(() => {
    function onPointerDown(event: MouseEvent) {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, []);

  function choose(suggestion: LocationSuggestion) {
    skipFetch.current = true;
    onChange(suggestion.name);
    onSelect?.(suggestion);
    setOpen(false);
    setSuggestions([]);
    setActive(-1);
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (!open || !suggestions.length) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive((current) => (current + 1) % suggestions.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((current) => (current - 1 + suggestions.length) % suggestions.length);
    } else if (event.key === "Enter" && active >= 0) {
      event.preventDefault();
      choose(suggestions[active]);
    } else if (event.key === "Escape") {
      setOpen(false);
    }
  }

  const showList = open && value.trim().length >= 2;

  return (
    <div ref={containerRef} className={cn("relative", className)}>
      <div className="relative">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400"
          aria-hidden="true"
        />
        <Input
          id={inputId}
          role="combobox"
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
          autoComplete="off"
          required={required}
          disabled={disabled}
          maxLength={maxLength}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onFocus={() => value.trim().length >= 2 && setOpen(true)}
          onKeyDown={onKeyDown}
          placeholder={placeholder}
          className={cn("pl-9", inputClassName)}
        />
        {loading ? (
          <Loader2
            className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-ink-400"
            aria-hidden="true"
          />
        ) : null}
      </div>

      {showList ? (
        <ul
          id={listId}
          role="listbox"
          aria-label="Location suggestions"
          className="absolute z-30 mt-1 max-h-64 w-full overflow-auto rounded-xl border border-ink-900/10 bg-white py-1 shadow-lift dropdown-panel"
        >
          {suggestions.length ? (
            suggestions.map((suggestion, index) => (
              <li
                key={`${suggestion.type}-${suggestion.id}`}
                id={`${listId}-${index}`}
                role="option"
                aria-selected={index === active}
                onMouseDown={(event) => {
                  event.preventDefault();
                  choose(suggestion);
                }}
                onMouseEnter={() => setActive(index)}
                className={cn(
                  "flex cursor-pointer items-start gap-2.5 px-3 py-2 text-left text-sm",
                  index === active ? "bg-teal-50 text-teal-900" : "text-ink-700 hover:bg-ink-50",
                )}
              >
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-teal-600" aria-hidden="true" />
                <span className="min-w-0">
                  <span className="block truncate font-medium">{suggestion.name}</span>
                  <span className="block truncate text-xs text-ink-400">
                    {TYPE_LABELS[suggestion.type] ?? suggestion.type}
                    {suggestion.context ? ` · ${suggestion.context}` : suggestion.county ? ` · ${suggestion.county}` : ""}
                  </span>
                </span>
              </li>
            ))
          ) : (
            <li className="px-3 py-2.5 text-xs leading-5 text-ink-400">
              {loading
                ? "Searching real towns and neighbourhoods…"
                : error
                  ? "Suggestions are unavailable right now. You can still type the location."
                  : "No matching town or neighbourhood. Keep typing the exact location; a team member will confirm it."}
            </li>
          )}
        </ul>
      ) : null}
    </div>
  );
}
