"use client";

import { useEffect, useMemo, useState } from "react";
import { Filter, RotateCcw, SlidersHorizontal, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { FilterSelect } from "@/components/ui/filter-select";
import { Checkbox, Field, Input } from "@/components/ui/form";
import { Modal } from "@/components/ui/modal";
import type { ConfigPayload } from "@/lib/types";
import { cn } from "@/lib/utils";

export type SearchFilterState = {
  category: string;
  listing_type: string;
  q: string;
  county_id: string;
  town_id: string;
  min_rent: string;
  max_rent: string;
  property_type: string;
  bedrooms_min: string;
  bathrooms_min: string;
  furnishing: string;
  amenities: string[];
  verified: string;
  recently_confirmed_days: string;
  sort: string;
  featured: string;
};

export const EMPTY_FILTERS: SearchFilterState = {
  category: "",
  listing_type: "",
  q: "",
  county_id: "",
  town_id: "",
  min_rent: "",
  max_rent: "",
  property_type: "",
  bedrooms_min: "",
  bathrooms_min: "",
  furnishing: "",
  amenities: [],
  verified: "any",
  recently_confirmed_days: "",
  sort: "newest",
  featured: "",
};

export function filtersFromParams(params: URLSearchParams): SearchFilterState {
  return {
    category: params.get("category") ?? "",
    listing_type: params.get("listing_type") ?? "",
    q: params.get("q") ?? "",
    county_id: params.get("county_id") ?? "",
    town_id: params.get("town_id") ?? "",
    min_rent: params.get("min_rent") ?? "",
    max_rent: params.get("max_rent") ?? "",
    property_type: params.get("property_type") ?? "",
    bedrooms_min: params.get("bedrooms_min") ?? "",
    bathrooms_min: params.get("bathrooms_min") ?? "",
    furnishing: params.get("furnishing") ?? "",
    amenities: (params.get("amenities") ?? "").split(",").filter(Boolean),
    verified: params.get("verified") ?? "any",
    recently_confirmed_days: params.get("recently_confirmed_days") ?? "",
    sort: params.get("sort") ?? "newest",
    featured: params.get("featured") ?? "",
  };
}

export function filtersToQuery(filters: SearchFilterState): Record<string, string> {
  const query: Record<string, string> = {};
  for (const [key, value] of Object.entries(filters)) {
    if (Array.isArray(value)) {
      if (value.length) query[key] = value.join(",");
      continue;
    }
    if (value && value !== "any") query[key] = value;
  }
  return query;
}

export function countActiveFilters(filters: SearchFilterState): number {
  let count = 0;
  if (filters.category) count += 1;
  if (filters.listing_type) count += 1;
  if (filters.q) count += 1;
  if (filters.county_id || filters.town_id) count += 1;
  if (filters.min_rent || filters.max_rent) count += 1;
  if (filters.property_type) count += 1;
  if (filters.bedrooms_min) count += 1;
  if (filters.bathrooms_min) count += 1;
  if (filters.furnishing) count += 1;
  if (filters.amenities.length) count += 1;
  if (filters.verified && filters.verified !== "any") count += 1;
  if (filters.recently_confirmed_days) count += 1;
  if (filters.featured) count += 1;
  return count;
}

type TownOption = { id: string; name: string; county_id?: string; county?: string };

export function SearchFilters({
  config,
  value,
  onApply,
  towns = [],
  loading,
}: {
  config: ConfigPayload | null;
  value: SearchFilterState;
  onApply: (filters: SearchFilterState) => void;
  towns?: TownOption[];
  loading?: boolean;
}) {
  const [draft, setDraft] = useState(value);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => setDraft(value), [value]);

  const townsForCounty = useMemo(() => {
    if (!draft.county_id) return towns;
    return towns.filter((town) => town.county_id === draft.county_id);
  }, [draft.county_id, towns]);

  const propertyTypes = config?.property_types
    ? draft.category === "commercial"
      ? config.property_types.commercial
      : draft.category === "residential"
        ? config.property_types.residential
        : [...config.property_types.residential, ...config.property_types.commercial]
    : [];

  const visibleAmenities = (config?.amenities ?? []).filter(
    (amenity) =>
      !draft.category ||
      amenity.applies_to === "both" ||
      amenity.applies_to === draft.category,
  );

  const countyOptions = [
    { value: "", label: "All counties" },
    ...(config?.counties ?? []).map((county) => ({ value: county.id, label: county.name })),
  ];
  const townOptions = [
    { value: "", label: "All towns" },
    ...townsForCounty.map((town) => ({ value: town.id, label: town.name })),
  ];
  const propertyTypeOptions = [
    { value: "", label: "Any type" },
    ...propertyTypes.map((type) => ({
      value: type.value,
      label: type.count !== undefined ? `${type.label} (${type.count})` : type.label,
    })),
  ];
  const bedroomOptions = [
    { value: "", label: "Any" },
    ...[1, 2, 3, 4, 5].map((count) => ({ value: String(count), label: `${count}+` })),
  ];
  const bathroomOptions = [
    { value: "", label: "Any" },
    ...[1, 2, 3, 4].map((count) => ({ value: String(count), label: `${count}+` })),
  ];
  const furnishingOptions = [
    { value: "", label: "Any" },
    { value: "furnished", label: "Furnished" },
    { value: "semi_furnished", label: "Semi-furnished" },
    { value: "unfurnished", label: "Unfurnished" },
  ];
  const verificationOptions = (
    config?.filters.verification_filters ?? [{ value: "any", label: "Any completed verification" }]
  ).map((option) => ({ value: option.value, label: option.label }));
  const freshnessOptions = [
    { value: "", label: "Any fresh listing" },
    { value: "3", label: "In the last 3 days" },
    { value: "7", label: "In the last 7 days" },
    { value: "14", label: "In the last 14 days" },
  ];
  const sortOptions = (config?.filters.sort_options ?? []).map((option) => ({
    value: option.value,
    label: option.label,
  }));

  function set<K extends keyof SearchFilterState>(key: K, next: SearchFilterState[K]) {
    setDraft((current) => ({ ...current, [key]: next }));
  }

  function apply(next = draft) {
    onApply(next);
    setMobileOpen(false);
  }

  function reset() {
    const next = {
      ...EMPTY_FILTERS,
      category: draft.category,
      listing_type: draft.listing_type,
      q: draft.q,
      sort: draft.sort,
    };
    setDraft(next);
    onApply(next);
    setMobileOpen(false);
  }

  const panel = (
    <div className="space-y-4">
      <div>
        <p className="label">Looking to</p>
        <div className="grid grid-cols-3 gap-1 rounded-xl border border-ink-900/10 bg-ivory-100 p-1">
          {[
            { value: "", label: "All" },
            { value: "rent", label: "Rent" },
            { value: "sale", label: "Buy" },
          ].map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => setDraft((current) => ({ ...current, listing_type: option.value }))}
              className={cn(
                "rounded-lg px-2 py-1.5 text-xs font-semibold transition",
                draft.listing_type === option.value
                  ? "bg-white text-teal-800 shadow-sm"
                  : "text-ink-500 hover:text-ink-800",
              )}
              aria-pressed={draft.listing_type === option.value}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      <div>
        <p className="label">Category</p>
        <div className="grid grid-cols-3 gap-1 rounded-xl border border-ink-900/10 bg-ivory-100 p-1">
          {[
            { value: "", label: "All" },
            { value: "residential", label: "Homes" },
            { value: "commercial", label: "Business" },
          ].map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => {
                const next = {
                  ...draft,
                  category: option.value,
                  property_type: "",
                  amenities: [],
                };
                setDraft(next);
              }}
              className={cn(
                "rounded-lg px-2 py-1.5 text-xs font-semibold transition",
                draft.category === option.value
                  ? "bg-white text-teal-800 shadow-sm"
                  : "text-ink-500 hover:text-ink-800",
              )}
              aria-pressed={draft.category === option.value}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      <Field label="Search words" htmlFor="filter-q">
        <Input
          id="filter-q"
          value={draft.q}
          onChange={(event) => set("q", event.target.value)}
          placeholder="e.g. two bedroom near market"
          className="h-9 py-0 text-sm"
          onKeyDown={(event) => {
            if (event.key === "Enter") apply();
          }}
        />
      </Field>

      <div className="grid grid-cols-2 gap-3">
        <Field label="County" htmlFor="filter-county">
          <FilterSelect
            id="filter-county"
            label="County"
            value={draft.county_id}
            onChange={(next) => {
              setDraft((current) => ({
                ...current,
                county_id: next,
                town_id: "",
              }));
            }}
            options={countyOptions}
          />
        </Field>
        <Field label="Town" htmlFor="filter-town">
          <FilterSelect
            id="filter-town"
            label="Town"
            value={draft.town_id}
            onChange={(next) => set("town_id", next)}
            options={townOptions}
          />
        </Field>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Field
          label={draft.listing_type === "sale" ? "Min price (KES)" : "Min rent (KES)"}
          htmlFor="filter-min-rent"
        >
          <Input
            id="filter-min-rent"
            type="number"
            min={0}
            inputMode="numeric"
            value={draft.min_rent}
            onChange={(event) => set("min_rent", event.target.value)}
            placeholder="3,000"
            className="h-9 py-0 text-sm"
          />
        </Field>
        <Field
          label={draft.listing_type === "sale" ? "Max price (KES)" : "Max rent (KES)"}
          htmlFor="filter-max-rent"
        >
          <Input
            id="filter-max-rent"
            type="number"
            min={0}
            inputMode="numeric"
            value={draft.max_rent}
            onChange={(event) => set("max_rent", event.target.value)}
            placeholder="25,000"
            className="h-9 py-0 text-sm"
          />
        </Field>
      </div>

      <Field label="Property type" htmlFor="filter-type">
        <FilterSelect
          id="filter-type"
          label="Property type"
          value={draft.property_type}
          onChange={(next) => set("property_type", next)}
          options={propertyTypeOptions}
        />
      </Field>

      {draft.category !== "commercial" ? (
        <div className="grid grid-cols-2 gap-3">
          <Field label="Bedrooms (min)" htmlFor="filter-beds">
            <FilterSelect
              id="filter-beds"
              label="Bedrooms (min)"
              value={draft.bedrooms_min}
              onChange={(next) => set("bedrooms_min", next)}
              options={bedroomOptions}
            />
          </Field>
          <Field label="Bathrooms (min)" htmlFor="filter-baths">
            <FilterSelect
              id="filter-baths"
              label="Bathrooms (min)"
              value={draft.bathrooms_min}
              onChange={(next) => set("bathrooms_min", next)}
              options={bathroomOptions}
            />
          </Field>
        </div>
      ) : null}

      {draft.category !== "commercial" ? (
        <Field label="Furnishing" htmlFor="filter-furnishing">
          <FilterSelect
            id="filter-furnishing"
            label="Furnishing"
            value={draft.furnishing}
            onChange={(next) => set("furnishing", next)}
            options={furnishingOptions}
          />
        </Field>
      ) : null}

      <Field label="Verification" htmlFor="filter-verified">
        <FilterSelect
          id="filter-verified"
          label="Verification"
          value={draft.verified}
          onChange={(next) => set("verified", next)}
          options={verificationOptions}
        />
      </Field>

      <Field label="Availability confirmed" htmlFor="filter-fresh">
        <FilterSelect
          id="filter-fresh"
          label="Availability confirmed"
          value={draft.recently_confirmed_days}
          onChange={(next) => set("recently_confirmed_days", next)}
          options={freshnessOptions}
        />
      </Field>

      <fieldset>
        <legend className="label">Amenities</legend>
        <div className="max-h-52 space-y-1.5 overflow-y-auto pr-1">
          {visibleAmenities.map((amenity) => (
            <label
              key={amenity.id}
              className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm text-ink-600 transition hover:bg-ivory-100"
            >
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-ink-300 accent-teal-700"
                checked={draft.amenities.includes(amenity.slug)}
                onChange={(event) => {
                  const next = event.target.checked
                    ? [...draft.amenities, amenity.slug]
                    : draft.amenities.filter((slug) => slug !== amenity.slug);
                  set("amenities", next);
                }}
              />
              {amenity.name}
            </label>
          ))}
        </div>
      </fieldset>

      <Checkbox
        label="Featured listings only"
        description="Promoted listings are still approved and freshly confirmed."
        checked={draft.featured === "true"}
        onChange={(event) => set("featured", event.target.checked ? "true" : "")}
      />

      <div className="flex gap-2 pt-1">
        <Button onClick={() => apply()} loading={loading} className="flex-1">
          Show results
        </Button>
        <Button variant="outline" onClick={reset} aria-label="Reset filters">
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
        </Button>
      </div>
    </div>
  );

  const activeCount = countActiveFilters(draft);

  return (
    <>
      <div className="mb-4 flex items-center justify-between gap-3 lg:hidden">
        <Button variant="outline" onClick={() => setMobileOpen(true)} className="w-full">
          <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
          Filters
          {activeCount > 0 ? (
            <span className="ml-1 rounded-full bg-teal-700 px-1.5 py-0.5 text-[11px] font-bold text-white">
              {activeCount}
            </span>
          ) : null}
        </Button>
        <FilterSelect
          label="Sort results"
          value={draft.sort}
          onChange={(next) => {
            const updated = { ...draft, sort: next };
            setDraft(updated);
            apply(updated);
          }}
          options={sortOptions}
          className="w-auto min-w-36"
        />
      </div>

      <aside className="glass-panel sticky top-24 hidden max-h-[calc(100vh-7rem)] overflow-y-auto rounded-2xl p-4 lg:block">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink-900">
            <Filter className="h-4 w-4 text-teal-600" aria-hidden="true" />
            Filters
          </h2>
          {activeCount > 0 ? (
            <button type="button" onClick={reset} className="text-xs font-semibold text-teal-700 hover:underline">
              Clear all
            </button>
          ) : null}
        </div>
        {panel}
      </aside>

      <Modal
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        title="Filter spaces"
        description="Only approved, genuinely available and freshly confirmed listings are shown."
        size="md"
      >
        <div className="max-h-[70vh] overflow-y-auto pr-1">{panel}</div>
      </Modal>
    </>
  );
}

export function ActiveFilterPills({
  filters,
  onRemove,
}: {
  filters: SearchFilterState;
  onRemove: (next: SearchFilterState) => void;
}) {
  const pills: { key: keyof SearchFilterState; label: string }[] = [];
  if (filters.category) pills.push({ key: "category", label: filters.category === "residential" ? "Homes" : "Business" });
  if (filters.listing_type) pills.push({ key: "listing_type", label: filters.listing_type === "sale" ? "For sale" : "For rent" });
  if (filters.q) pills.push({ key: "q", label: `“${filters.q}”` });
  if (filters.min_rent) pills.push({ key: "min_rent", label: `Min ${filters.min_rent}` });
  if (filters.max_rent) pills.push({ key: "max_rent", label: `Max ${filters.max_rent}` });
  if (filters.bedrooms_min) pills.push({ key: "bedrooms_min", label: `${filters.bedrooms_min}+ beds` });
  if (filters.verified !== "any") pills.push({ key: "verified", label: filters.verified });
  if (filters.amenities.length) pills.push({ key: "amenities", label: `${filters.amenities.length} amenities` });

  if (!pills.length) return null;

  return (
    <div className="mb-4 flex flex-wrap gap-2">
      {pills.map((pill) => (
        <button
          key={pill.key}
          type="button"
          onClick={() => {
            const next = { ...filters };
            if (pill.key === "amenities") next.amenities = [];
            else if (pill.key === "verified") next.verified = "any";
            else (next[pill.key] as string) = "";
            onRemove(next);
          }}
          className="inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800 transition hover:bg-teal-100"
        >
          {pill.label}
          <X className="h-3 w-3" aria-hidden="true" />
        </button>
      ))}
    </div>
  );
}
