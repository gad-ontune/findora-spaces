"use client";

import { useEffect, useRef, useState } from "react";
import { MapPinOff } from "lucide-react";

import { cn, formatKes } from "@/lib/utils";
import type { MapMarker, PropertyMapProps } from "./types";

const GOOGLE_MAPS_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ?? "";

let googleMapsPromise: Promise<typeof google> | null = null;

function googleNamespace(): typeof google | undefined {
  return (window as Window & { google?: typeof google }).google;
}

function loadGoogleMaps(apiKey: string): Promise<typeof google> {
  const loaded = googleNamespace();
  if (loaded?.maps) return Promise.resolve(loaded);
  if (googleMapsPromise) return googleMapsPromise;

  googleMapsPromise = new Promise<typeof google>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>("script[data-findora-google-maps]");
    const script = existing ?? document.createElement("script");

    script.addEventListener(
      "load",
      () => {
        const google = googleNamespace();
        if (google?.maps) resolve(google);
        else reject(new Error("Google Maps loaded without the maps namespace."));
      },
      { once: true },
    );
    script.addEventListener("error", () => reject(new Error("Google Maps could not load.")), { once: true });

    if (!existing) {
      script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&v=weekly&loading=async`;
      script.async = true;
      script.defer = true;
      script.dataset.findoraGoogleMaps = "true";
      document.head.appendChild(script);
    }
  }).catch((error) => {
    googleMapsPromise = null;
    throw error;
  });

  return googleMapsPromise;
}

function pinIcon(g: typeof google, featured?: boolean): google.maps.Icon {
  const fill = featured ? "#AE5C7F" : "#05161A";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 36 36"><circle cx="18" cy="18" r="15" fill="${fill}" stroke="#ffffff" stroke-width="3"/><path d="M11 18.5 18 12l7 6.5M13 17.5V25h10v-7.5" fill="none" stroke="#ffffff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  return {
    url: `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`,
    scaledSize: new g.maps.Size(36, 36),
    anchor: new g.maps.Point(18, 18),
  };
}

function infoContent(marker: MapMarker): HTMLElement {
  const wrapper = document.createElement("div");
  wrapper.style.cssText = "max-width:220px;font-family:inherit;line-height:1.4";

  const link = document.createElement("a");
  link.href = marker.href;
  link.textContent = marker.title;
  link.style.cssText = "display:block;font-size:13px;font-weight:700;color:#111C1A;text-decoration:none";

  const rent = document.createElement("div");
  rent.textContent = `${formatKes(marker.rent)}${marker.listing_type === "sale" ? " total" : " / month"}`;
  rent.style.cssText = "margin-top:4px;font-size:12px;font-weight:600;color:#05161A";

  const note = document.createElement("div");
  note.textContent = "Location is approximate.";
  note.style.cssText = "margin-top:6px;font-size:11px;color:#71817D";

  wrapper.append(link, rent, note);
  return wrapper;
}

export function GooglePropertyMap({
  markers,
  className,
  approximateRadiusM,
  singleMarker = false,
  onError,
}: PropertyMapProps & { onError?: () => void }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<google.maps.Map | null>(null);
  const markersRef = useRef<google.maps.Marker[]>([]);
  const circleRef = useRef<google.maps.Circle | null>(null);
  const infoRef = useRef<google.maps.InfoWindow | null>(null);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function boot() {
      if (!GOOGLE_MAPS_KEY) {
        setFailed(true);
        onError?.();
        return;
      }
      try {
        const google = await loadGoogleMaps(GOOGLE_MAPS_KEY);
        if (cancelled || !containerRef.current) return;
        mapRef.current = new google.maps.Map(containerRef.current, {
          center:
            markers.length > 0
              ? { lat: markers[0].latitude, lng: markers[0].longitude }
              : { lat: -1.2466, lng: 34.6181 },
          zoom: markers.length > 1 ? 12 : 14,
          mapTypeControl: false,
          streetViewControl: false,
          fullscreenControl: false,
          clickableIcons: false,
          gestureHandling: "cooperative",
        });
        if (!cancelled) setReady(true);
      } catch {
        if (!cancelled) {
          setFailed(true);
          onError?.();
        }
      }
    }

    boot();

    return () => {
      cancelled = true;
      infoRef.current?.close();
      infoRef.current = null;
      markersRef.current.forEach((marker) => marker.setMap(null));
      markersRef.current = [];
      circleRef.current?.setMap(null);
      circleRef.current = null;
      mapRef.current = null;
      setReady(false);
    };
    // The map is created once; marker updates are handled by the effect below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const google = googleNamespace();
    if (!map || !google?.maps || !ready) return;

    infoRef.current?.close();
    markersRef.current.forEach((marker) => marker.setMap(null));
    markersRef.current = [];
    circleRef.current?.setMap(null);
    circleRef.current = null;

    const info = new google.maps.InfoWindow();
    infoRef.current = info;

    markersRef.current = markers.map((marker) => {
      const pin = new google.maps.Marker({
        map,
        position: { lat: marker.latitude, lng: marker.longitude },
        title: marker.title,
        icon: pinIcon(google, marker.featured),
      });
      pin.addListener("click", () => {
        info.setContent(infoContent(marker));
        info.open({ map, anchor: pin });
      });
      return pin;
    });

    if (approximateRadiusM && markers.length === 1) {
      circleRef.current = new google.maps.Circle({
        map,
        center: { lat: markers[0].latitude, lng: markers[0].longitude },
        radius: approximateRadiusM,
        strokeColor: "#05161A",
        strokeOpacity: 0.8,
        strokeWeight: 1.5,
        fillColor: "#05161A",
        fillOpacity: 0.12,
      });
    }

    if (markers.length > 1) {
      const bounds = new google.maps.LatLngBounds();
      for (const marker of markers) bounds.extend({ lat: marker.latitude, lng: marker.longitude });
      map.fitBounds(bounds, 50);
    } else if (markers.length === 1 && !singleMarker) {
      map.setCenter({ lat: markers[0].latitude, lng: markers[0].longitude });
      map.setZoom(14);
    }
  }, [markers, approximateRadiusM, singleMarker, ready]);

  if (failed) {
    return (
      <div
        className={cn(
          "flex min-h-64 flex-col items-center justify-center rounded-2xl border border-ink-900/10 bg-ivory-100 p-6 text-center",
          className,
        )}
      >
        <MapPinOff className="h-8 w-8 text-ink-300" aria-hidden="true" />
        <p className="mt-3 text-sm font-semibold text-ink-700">The map could not load</p>
        <p className="mt-1 max-w-sm text-xs leading-5 text-ink-500">
          The listing still works without the map. Locations are approximate to protect occupants.
        </p>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={cn("min-h-64 w-full overflow-hidden rounded-2xl border border-ink-900/10 bg-ivory-200", className)}
      role="region"
      aria-label="Property map. Locations are approximate."
    />
  );
}
