"use client";

import { useEffect, useMemo, useState } from "react";
import { ChevronDown, Filter, RotateCcw, SlidersHorizontal, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { FilterSelect } from "@/components/ui/filter-select";
import { Checkbox, Field, Input } from "@/components/ui/form";
import { Modal } from "@/components/ui/modal";
import type { ConfigPayload } from "@/lib/types";
import { cn, titleize } from "@/lib/utils";

export type SearchFilterState = {
  category: string;
  listing_type: string;
  q: string;
  county_id: string;
  town_id: string;
  neighbourhood_id: string;
  min_rent: string;
  max_rent: string;
  property_type: string;
  bedrooms_min: string;
  bedrooms_max: string;
  bathrooms_min: string;
  bathrooms_max: string;
  parking_min: string;
  business_use: string;
  floor_area_min: string;
  floor_area_max: string;
  frontage_min: string;
  loading_access: string;
  lease_duration_min: string;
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
  neighbourhood_id: "",
  min_rent: "",
  max_rent: "",
  property_type: "",
  bedrooms_min: "",
  bedrooms_max: "",
  bathrooms_min: "",
  bathrooms_max: "",
  parking_min: "",
  business_use: "",
  floor_area_min: "",
  floor_area_max: "",
  frontage_min: "",
  loading_access: "",
  lease_duration_min: "",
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
    neighbourhood_id: params.get("neighbourhood_id") ?? "",
    min_rent: params.get("min_rent") ?? "",
    max_rent: params.get("max_rent") ?? "",
    property_type: params.get("property_type") ?? "",
    bedrooms_min: params.get("bedrooms_min") ?? "",
    bedrooms_max: params.get("bedrooms_max") ?? "",
    bathrooms_min: params.get("bathrooms_min") ?? "",
    bathrooms_max: params.get("bathrooms_max") ?? "",
    parking_min: params.get("parking_min") ?? "",
    business_use: params.get("business_use") ?? "",
    floor_area_min: params.get("floor_area_min") ?? "",
    floor_area_max: params.get("floor_area_max") ?? "",
    frontage_min: params.get("frontage_min") ?? "",
    loading_access: params.get("loading_access") ?? "",
    lease_duration_min: params.get("lease_duration_min") ?? "",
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
  if (filters.county_id || filters.town_id || filters.neighbourhood_id) count += 1;
  if (filters.min_rent || filters.max_rent) count += 1;
  if (filters.property_type) count += 1;
  if (filters.bedrooms_min || filters.bedrooms_max) count += 1;
  if (filters.bathrooms_min || filters.bathrooms_max) count += 1;
  if (filters.parking_min) count += 1;
  if (filters.business_use) count += 1;
  if (filters.floor_area_min || filters.floor_area_max) count += 1;
  if (filters.frontage_min) count += 1;
  if (filters.loading_access) count += 1;
  if (filters.lease_duration_min) count += 1;
  if (filters.furnishing) count += 1;
  if (filters.amenities.length) count += 1;
  if (filters.verified && filters.verified !== "any") count += 1;
  if (filters.recently_confirmed_days) count += 1;
  if (filters.featured) count += 1;
  return count;
}

type TownOption = { id: string; name: string; county_id?: string; county?: string };
type NeighbourhoodOption = { id: string; name: string; town_id?: string; town?: string | null };

export function SearchFilters({
  config,
  value,
  onApply,
  towns = [],
  neighbourhoods = [],
  loading,
}: {
  config: ConfigPayload | null;
  value: SearchFilterState;
  onApply: (filters: SearchFilterState) => void;
  towns?: TownOption[];
  neighbourhoods?: NeighbourhoodOption[];
  loading?: boolean;
}) {
  const [draft, setDraft] = useState(value);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [showMore, setShowMore] = useState(false);

  useEffect(() => setDraft(value), [value]);

  const townsForCounty = useMemo(() => {
    if (!draft.county_id) return towns;
    return towns.filter((town) => town.county_id === draft.county_id);
  }, [draft.county_id, towns]);

  const neighbourhoodsForTown = useMemo(() => {
    if (!draft.town_id) return neighbourhoods;
    return neighbourhoods.filter((neighbourhood) => neighbourhood.town_id === draft.town_id);
  }, [draft.town_id, neighbourhoods]);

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
  const neighbourhoodOptions = [
    { value: "", label: "All neighbourhoods" },
    ...neighbourhoodsForTown.map((neighbourhood) => ({
      value: neighbourhood.id,
      label:
        draft.town_id || !neighbourhood.town
          ? neighbourhood.name
          : `${neighbourhood.name} · ${neighbourhood.town}`,
    })),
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
  const bedroomMaxOptions = [
    { value: "", label: "Any" },
    ...[1, 2, 3, 4, 5, 6].map((count) => ({ value: String(count), label: `Up to ${count}` })),
  ];
  const bathroomMaxOptions = [
    { value: "", label: "Any" },
    ...[1, 2, 3, 4].map((count) => ({ value: String(count), label: `Up to ${count}` })),
  ];
  const parkingOptions = [
    { value: "", label: "Any" },
    ...[1, 2, 3, 4].map((count) => ({ value: String(count), label: `${count}+ spaces` })),
  ];
  const businessUseOptions = [
    { value: "", label: "Any business use" },
    ...(config?.commercial_uses ?? []).map((use) => ({ value: use.slug, label: use.name })),
  ];
  const leaseOptions = [
    { value: "", label: "Any lease length" },
    { value: "6", label: "6+ months" },
    { value: "12", label: "12+ months" },
    { value: "24", label: "24+ months" },
    { value: "36", label: "36+ months" },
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
  const advancedCount = [
    draft.bedrooms_max,
    draft.bathrooms_max,
    draft.parking_min,
    draft.business_use,
    draft.floor_area_min,
    draft.floor_area_max,
    draft.frontage_min,
    draft.loading_access,
    draft.lease_duration_min,
  ].filter(Boolean).length;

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

  const renderPanel = (prefix: string) => {
    const id = (name: string) => `${prefix}-${name}`;
    return (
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
                    bedrooms_min: "",
                    bedrooms_max: "",
                    bathrooms_min: "",
                    bathrooms_max: "",
                    parking_min: "",
                    business_use: "",
                    floor_area_min: "",
                    floor_area_max: "",
                    frontage_min: "",
                    loading_access: "",
                    lease_duration_min: "",
                    furnishing: "",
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

        <Field label="Search words" htmlFor={id("q")}>
          <Input
            id={id("q")}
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
          <Field label="County" htmlFor={id("county")}>
            <FilterSelect
              id={id("county")}
              label="County"
              value={draft.county_id}
              onChange={(next) => {
                setDraft((current) => ({
                  ...current,
                  county_id: next,
                  town_id: "",
                  neighbourhood_id: "",
                }));
              }}
              options={countyOptions}
            />
          </Field>
          <Field label="Town" htmlFor={id("town")}>
            <FilterSelect
              id={id("town")}
              label="Town"
              value={draft.town_id}
              onChange={(next) => {
                setDraft((current) => ({
                  ...current,
                  town_id: next,
                  neighbourhood_id: "",
                }));
              }}
              options={townOptions}
            />
          </Field>
        </div>

        <Field label="Neighbourhood" htmlFor={id("neighbourhood")}>
          <FilterSelect
            id={id("neighbourhood")}
            label="Neighbourhood"
            value={draft.neighbourhood_id}
            onChange={(next) => set("neighbourhood_id", next)}
            options={neighbourhoodOptions}
          />
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field
            label={draft.listing_type === "sale" ? "Min price (KES)" : "Min rent (KES)"}
            htmlFor={id("min-rent")}
          >
            <Input
              id={id("min-rent")}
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
            htmlFor={id("max-rent")}
          >
            <Input
              id={id("max-rent")}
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

        <Field label="Property type" htmlFor={id("type")}>
          <FilterSelect
            id={id("type")}
            label="Property type"
            value={draft.property_type}
            onChange={(next) => set("property_type", next)}
            options={propertyTypeOptions}
          />
        </Field>

        {draft.category !== "commercial" ? (
          <div className="grid grid-cols-2 gap-3">
            <Field label="Bedrooms (min)" htmlFor={id("beds")}>
              <FilterSelect
                id={id("beds")}
                label="Bedrooms (min)"
                value={draft.bedrooms_min}
                onChange={(next) => set("bedrooms_min", next)}
                options={bedroomOptions}
              />
            </Field>
            <Field label="Bathrooms (min)" htmlFor={id("baths")}>
              <FilterSelect
                id={id("baths")}
                label="Bathrooms (min)"
                value={draft.bathrooms_min}
                onChange={(next) => set("bathrooms_min", next)}
                options={bathroomOptions}
              />
            </Field>
          </div>
        ) : null}

        {draft.category !== "commercial" ? (
          <Field label="Furnishing" htmlFor={id("furnishing")}>
            <FilterSelect
              id={id("furnishing")}
              label="Furnishing"
              value={draft.furnishing}
              onChange={(next) => set("furnishing", next)}
              options={furnishingOptions}
            />
          </Field>
        ) : null}

        <div>
          <button
            type="button"
            onClick={() => setShowMore((current) => !current)}
            className="flex w-full items-center justify-between gap-2 rounded-xl border border-ink-900/10 bg-ivory-100 px-3 py-2 text-xs font-semibold text-ink-700 transition hover:border-teal-600/30 hover:text-teal-800"
            aria-expanded={showMore}
          >
            <span className="inline-flex items-center gap-1.5">
              More filters
              {advancedCount > 0 ? (
                <span className="rounded-full bg-teal-700 px-1.5 py-0.5 text-[11px] font-bold text-white">
                  {advancedCount}
                </span>
              ) : null}
            </span>
            <ChevronDown
              className={cn("h-4 w-4 transition-transform", showMore && "rotate-180")}
              aria-hidden="true"
            />
          </button>

          {showMore ? (
            <div className="mt-3 space-y-4 rounded-xl border border-ink-900/10 bg-white/70 p-3">
              {draft.category === "commercial" ? (
                <>
                  <Field label="Business use" htmlFor={id("business-use")}>
                    <FilterSelect
                      id={id("business-use")}
                      label="Business use"
                      value={draft.business_use}
                      onChange={(next) => set("business_use", next)}
                      options={businessUseOptions}
                    />
                  </Field>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Floor area min (m²)" htmlFor={id("floor-min")}>
                      <Input
                        id={id("floor-min")}
                        type="number"
                        min={0}
                        inputMode="numeric"
                        value={draft.floor_area_min}
                        onChange={(event) => set("floor_area_min", event.target.value)}
                        placeholder="20"
                        className="h-9 py-0 text-sm"
                      />
                    </Field>
                    <Field label="Floor area max (m²)" htmlFor={id("floor-max")}>
                      <Input
                        id={id("floor-max")}
                        type="number"
                        min={0}
                        inputMode="numeric"
                        value={draft.floor_area_max}
                        onChange={(event) => set("floor_area_max", event.target.value)}
                        placeholder="500"
                        className="h-9 py-0 text-sm"
                      />
                    </Field>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Frontage min (m)" htmlFor={id("frontage")}>
                      <Input
                        id={id("frontage")}
                        type="number"
                        min={0}
                        inputMode="numeric"
                        value={draft.frontage_min}
                        onChange={(event) => set("frontage_min", event.target.value)}
                        placeholder="4"
                        className="h-9 py-0 text-sm"
                      />
                    </Field>
                    <Field label="Lease length" htmlFor={id("lease")}>
                      <FilterSelect
                        id={id("lease")}
                        label="Lease length"
                        value={draft.lease_duration_min}
                        onChange={(next) => set("lease_duration_min", next)}
                        options={leaseOptions}
                      />
                    </Field>
                  </div>
                  <Checkbox
                    label="Loading or vehicle access"
                    description="Premises a lorry or delivery van can reach."
                    checked={draft.loading_access === "true"}
                    onChange={(event) => set("loading_access", event.target.checked ? "true" : "")}
                  />
                </>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Bedrooms (max)" htmlFor={id("beds-max")}>
                      <FilterSelect
                        id={id("beds-max")}
                        label="Bedrooms (max)"
                        value={draft.bedrooms_max}
                        onChange={(next) => set("bedrooms_max", next)}
                        options={bedroomMaxOptions}
                      />
                    </Field>
                    <Field label="Bathrooms (max)" htmlFor={id("baths-max")}>
                      <FilterSelect
                        id={id("baths-max")}
                        label="Bathrooms (max)"
                        value={draft.bathrooms_max}
                        onChange={(next) => set("bathrooms_max", next)}
                        options={bathroomMaxOptions}
                      />
                    </Field>
                  </div>
                  <Field label="Parking spaces (min)" htmlFor={id("parking")}>
                    <FilterSelect
                      id={id("parking")}
                      label="Parking spaces (min)"
                      value={draft.parking_min}
                      onChange={(next) => set("parking_min", next)}
                      options={parkingOptions}
                    />
                  </Field>
                </>
              )}
            </div>
          ) : null}
        </div>

        <Field label="Verification" htmlFor={id("verified")}>
          <FilterSelect
            id={id("verified")}
            label="Verification"
            value={draft.verified}
            onChange={(next) => set("verified", next)}
            options={verificationOptions}
          />
        </Field>

        <Field label="Availability confirmed" htmlFor={id("fresh")}>
          <FilterSelect
            id={id("fresh")}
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
  };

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
        {renderPanel("filter-desktop")}
      </aside>

      <Modal
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        title="Filter spaces"
        description="Only approved, genuinely available and freshly confirmed listings are shown."
        size="md"
      >
        <div className="max-h-[70vh] overflow-y-auto pr-1">{renderPanel("filter-mobile")}</div>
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
  if (filters.neighbourhood_id) pills.push({ key: "neighbourhood_id", label: "Neighbourhood" });
  if (filters.property_type) pills.push({ key: "property_type", label: titleize(filters.property_type) });
  if (filters.bedrooms_min) pills.push({ key: "bedrooms_min", label: `${filters.bedrooms_min}+ beds` });
  if (filters.bedrooms_max) pills.push({ key: "bedrooms_max", label: `Up to ${filters.bedrooms_max} beds` });
  if (filters.bathrooms_min) pills.push({ key: "bathrooms_min", label: `${filters.bathrooms_min}+ baths` });
  if (filters.bathrooms_max) pills.push({ key: "bathrooms_max", label: `Up to ${filters.bathrooms_max} baths` });
  if (filters.parking_min) pills.push({ key: "parking_min", label: `${filters.parking_min}+ parking` });
  if (filters.business_use) pills.push({ key: "business_use", label: titleize(filters.business_use) });
  if (filters.floor_area_min) pills.push({ key: "floor_area_min", label: `Min ${filters.floor_area_min} m²` });
  if (filters.floor_area_max) pills.push({ key: "floor_area_max", label: `Max ${filters.floor_area_max} m²` });
  if (filters.frontage_min) pills.push({ key: "frontage_min", label: `${filters.frontage_min}m+ frontage` });
  if (filters.loading_access) pills.push({ key: "loading_access", label: "Loading access" });
  if (filters.lease_duration_min) pills.push({ key: "lease_duration_min", label: `${filters.lease_duration_min}+ month lease` });
  if (filters.furnishing) pills.push({ key: "furnishing", label: titleize(filters.furnishing) });
  if (filters.recently_confirmed_days) {
    pills.push({ key: "recently_confirmed_days", label: `Confirmed in ${filters.recently_confirmed_days}d` });
  }
  if (filters.featured) pills.push({ key: "featured", label: "Featured only" });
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
