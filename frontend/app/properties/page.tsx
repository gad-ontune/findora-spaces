import type { Metadata } from "next";
import { Suspense } from "react";

import { PropertiesExplorer } from "@/components/search/properties-explorer";
import type { ConfigPayload } from "@/lib/types";
import { serverFetch } from "@/lib/server-api";

export const metadata: Metadata = {
  title: "Browse spaces for rent or sale in Kenya",
  description:
    "Search approved, freshly confirmed homes, shops and commercial buildings for rent or sale across Kenya. Filter by price, bedrooms, amenities, verification and availability.",
};

type OptionsPayload = {
  counties: { id: string; name: string; code: string; slug: string }[];
  towns: { id: string; name: string; county: string; county_id: string }[];
  neighbourhoods?: { id: string; name: string; slug: string; town_id: string; town: string | null }[];
};

export default async function PropertiesPage() {
  const [config, options] = await Promise.all([
    serverFetch<ConfigPayload>("/config", { revalidate: 120 }),
    serverFetch<OptionsPayload>("/locations/options", { revalidate: 120 }),
  ]);

  return (
    <Suspense
      fallback={
        <div className="container-page py-10">
          <div className="h-8 w-64 animate-pulse rounded-lg bg-ink-100" />
          <div className="no-scrollbar -mx-4 mt-6 flex gap-0 overflow-x-auto px-[11vw] sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-5 sm:px-0 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, index) => (
              <div key={index} className="surface w-[78vw] max-w-[340px] shrink-0 overflow-hidden sm:w-auto sm:max-w-none">
                <div className="aspect-[4/3] animate-pulse bg-ink-100" />
                <div className="space-y-3 p-4">
                  <div className="h-5 w-28 animate-pulse rounded bg-ink-100" />
                  <div className="h-4 w-full animate-pulse rounded bg-ink-100" />
                </div>
              </div>
            ))}
          </div>
        </div>
      }
    >
      <PropertiesExplorer
        config={config}
        towns={options?.towns ?? []}
        neighbourhoods={options?.neighbourhoods ?? []}
      />
    </Suspense>
  );
}
