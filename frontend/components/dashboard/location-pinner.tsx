"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Crosshair,
  LocateFixed,
  MapPin,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { InlineNote } from "@/components/ui/feedback";
import { api } from "@/lib/api";

type Precision = "exact" | "approximate" | "neighbourhood";

type ReverseMatch = {
  id: string;
  type: string;
  name: string;
  context?: string | null;
  town_id?: string | null;
  town_name?: string | null;
  county?: string | null;
  distance_m?: number;
};

type PermissionState = "unsupported" | "prompt" | "granted" | "denied";

function formatAccuracy(accuracy: number): string {
  if (accuracy < 1000) return `${Math.round(accuracy)} m`;
  return `${(accuracy / 1000).toFixed(1)} km`;
}

function geolocationErrorMessage(error: GeolocationPositionError): string {
  if (error.code === 1) {
    return "Location permission was denied. Allow location access for this site in your browser settings, then try again.";
  }
  if (error.code === 2) {
    return "Your device could not determine a location. Move outdoors, check that GPS/location services are on, and try again.";
  }
  if (error.code === 3) {
    return "Getting your location took too long. Move outdoors, wait a moment, and try again.";
  }
  return "We could not read your current location. Please try again.";
}

export function LocationPinner({
  latitude,
  longitude,
  precision,
  onCapture,
  onClear,
  onMatch,
}: {
  latitude: string;
  longitude: string;
  precision: Precision;
  onCapture: (latitude: number, longitude: number) => void;
  onClear: () => void;
  onMatch?: (match: ReverseMatch) => void;
}) {
  const [status, setStatus] = useState<"idle" | "locating" | "success" | "error">("idle");
  const [message, setMessage] = useState<string | null>(null);
  const [accuracy, setAccuracy] = useState<number | null>(null);
  const [lowAccuracy, setLowAccuracy] = useState(false);
  const [permission, setPermission] = useState<PermissionState>("prompt");
  const [match, setMatch] = useState<ReverseMatch | null>(null);
  const [matchNote, setMatchNote] = useState<string | null>(null);
  const watchRef = useRef<number | null>(null);
  const timerRef = useRef<number | null>(null);

  const parsedLatitude = latitude.trim() === "" ? null : Number(latitude);
  const parsedLongitude = longitude.trim() === "" ? null : Number(longitude);
  const displayCoordinates =
    parsedLatitude !== null &&
    parsedLongitude !== null &&
    Number.isFinite(parsedLatitude) &&
    Number.isFinite(parsedLongitude)
      ? `${parsedLatitude.toFixed(6)}, ${parsedLongitude.toFixed(6)}`
      : null;
  const hasPin = displayCoordinates !== null;

  useEffect(() => {
    if (typeof navigator === "undefined" || !navigator.permissions?.query) return;
    let cancelled = false;
    navigator.permissions
      .query({ name: "geolocation" as PermissionName })
      .then((result) => {
        if (cancelled) return;
        setPermission(result.state as PermissionState);
        result.onchange = () => setPermission(result.state as PermissionState);
      })
      .catch(() => setPermission("prompt"));
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!hasPin) {
      setStatus("idle");
      setMessage(null);
      setAccuracy(null);
      setLowAccuracy(false);
      setMatch(null);
      setMatchNote(null);
    }
  }, [hasPin]);

  useEffect(() => {
    return () => {
      if (watchRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchRef.current);
      }
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  async function resolveMatch(latitudeValue: number, longitudeValue: number) {
    try {
      const payload = await api.get<{ match: { location: ReverseMatch; nearest_town?: ReverseMatch | null } | null }>(
        "/locations/reverse",
        { lat: latitudeValue, lng: longitudeValue },
      );
      const resolved = payload.match?.location ?? null;
      setMatch(resolved);
      if (resolved) {
        onMatch?.(resolved);
        setMatchNote(
          resolved.type === "neighbourhood"
            ? `Matched to ${resolved.name}${resolved.context ? ` (${resolved.context})` : ""}. Check that this is the right area.`
            : `No neighbourhood matched closely, so the nearest town is ${resolved.name}. Adjust the town or neighbourhood manually if needed.`,
        );
      } else {
        setMatchNote("No seeded town matched this position. Type the town and neighbourhood manually.");
      }
    } catch {
      setMatch(null);
      setMatchNote("We could not match this pin to a town. Check your connection or set the town manually.");
    }
  }

  function finish(latitudeValue: number, longitudeValue: number, capturedAccuracy: number) {
    if (watchRef.current !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchRef.current);
      watchRef.current = null;
    }
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    onCapture(latitudeValue, longitudeValue);
    setAccuracy(capturedAccuracy);
    setLowAccuracy(capturedAccuracy > 100);
    setStatus("success");
    setMessage(
      capturedAccuracy > 100
        ? "Location captured, but the accuracy is low. Move outdoors, wait a few seconds, and press the button again for a tighter pin."
        : "Exact location captured. Check the coordinates and matched area below, then save.",
    );
    void resolveMatch(latitudeValue, longitudeValue);
  }

  function capture() {
    if (!window.isSecureContext) {
      setStatus("error");
      setMessage(
        "Location needs a secure connection. Open Findora over HTTPS (or localhost during development), then try again.",
      );
      return;
    }
    if (!navigator.geolocation) {
      setPermission("unsupported");
      setStatus("error");
      setMessage("This browser or device does not support location. Try a phone with GPS and a modern browser.");
      return;
    }

    setStatus("locating");
    setMessage("Requesting your exact position. If your phone asks, allow location for Findora.");
    setAccuracy(null);
    setLowAccuracy(false);
    setMatch(null);
    setMatchNote(null);

    let best: GeolocationPosition | null = null;

    function consider(position: GeolocationPosition) {
      if (!best || position.coords.accuracy < best.coords.accuracy) best = position;
      if (position.coords.accuracy <= 35) {
        finish(position.coords.latitude, position.coords.longitude, position.coords.accuracy);
      }
    }

    watchRef.current = navigator.geolocation.watchPosition(
      consider,
      (error) => {
        if (watchRef.current !== null) {
          navigator.geolocation.clearWatch(watchRef.current);
          watchRef.current = null;
        }
        setStatus("error");
        setMessage(geolocationErrorMessage(error));
        if (error.code === 1) setPermission("denied");
      },
      { enableHighAccuracy: true, timeout: 20_000, maximumAge: 0 },
    );

    timerRef.current = window.setTimeout(() => {
      if (best) {
        finish(best.coords.latitude, best.coords.longitude, best.coords.accuracy);
      } else {
        if (watchRef.current !== null) {
          navigator.geolocation.clearWatch(watchRef.current);
          watchRef.current = null;
        }
        setStatus("error");
        setMessage(
          "We could not get a position in time. Move outdoors, make sure GPS is on, and try again.",
        );
      }
    }, 12_000);
  }

  function clear() {
    onClear();
    setStatus("idle");
    setMessage(null);
    setAccuracy(null);
    setLowAccuracy(false);
    setMatch(null);
    setMatchNote(null);
  }

  return (
    <div className="rounded-2xl border border-teal-200 bg-teal-50/70 p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-teal-700 text-ivory-50">
          <Crosshair className="h-5 w-5" aria-hidden="true" />
        </div>
        <div>
          <h3 className="font-display text-base font-bold text-ink-900">Pin the exact spot</h3>
          <p className="mt-1 text-sm leading-6 text-ink-600">
            Stand at the exact house or gate. Turn on your phone&apos;s location, then press the button.
          </p>
        </div>
      </div>

      <ol className="mt-3 space-y-1.5 text-sm leading-6 text-ink-600">
        <li className="flex gap-2">
          <span className="font-semibold text-teal-800">1.</span>
          <span>Stand at the exact house, gate or plot entrance.</span>
        </li>
        <li className="flex gap-2">
          <span className="font-semibold text-teal-800">2.</span>
          <span>Make sure phone location or GPS is switched on.</span>
        </li>
        <li className="flex gap-2">
          <span className="font-semibold text-teal-800">3.</span>
          <span>Allow the location permission when your phone asks.</span>
        </li>
      </ol>

      <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center">
        <Button
          type="button"
          onClick={capture}
          loading={status === "locating"}
          icon={<LocateFixed className="h-4 w-4" aria-hidden="true" />}
        >
          {hasPin ? "Update my exact current location" : "Use my exact current location"}
        </Button>
        {hasPin ? (
          <Button type="button" variant="ghost" onClick={clear}>
            Clear pin
          </Button>
        ) : null}
      </div>

      <p className="mt-2 text-xs leading-5 text-ink-500">
        {permission === "unsupported"
          ? "This device has no location support. Type the town and exact location instead."
          : permission === "denied"
            ? "Location is blocked for this site. Allow it in your browser or phone settings, then try again."
            : permission === "granted"
              ? "Location permission is already allowed for Findora on this device."
              : "Your phone will ask for location permission the first time you press the button."}
      </p>

      <div aria-live="polite" className="mt-3 space-y-2">
        {displayCoordinates ? (
          <div className="rounded-xl border border-sage-300 bg-white p-3">
            <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-teal-800">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              Location pinned
            </p>
            <p className="mt-1 flex items-center gap-1.5 font-mono text-sm text-ink-800">
              <MapPin className="h-4 w-4 shrink-0 text-teal-700" aria-hidden="true" />
              {displayCoordinates}
            </p>
            <p className="mt-1 text-xs text-ink-500">
              {accuracy !== null
                ? `Phone accuracy: about ${formatAccuracy(accuracy)}.`
                : "Accuracy was not recorded for this saved pin."}
            </p>
            {match ? (
              <p className="mt-1 text-xs font-medium text-teal-800">
                Matched area: {match.name}
                {match.town_name && match.type !== "town" ? `, ${match.town_name}` : ""}
                {match.county ? ` · ${match.county}` : ""}
              </p>
            ) : null}
            {matchNote ? <p className="mt-1 text-xs leading-5 text-ink-500">{matchNote}</p> : null}
          </div>
        ) : (
          <p className="text-xs text-ink-500">
            No pin yet. Findora only records coordinates when you press the button.
          </p>
        )}

        {message ? (
          <InlineNote tone={status === "error" || lowAccuracy ? "warning" : "success"}>
            <span className="flex items-start gap-2">
              {status === "error" || lowAccuracy ? (
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <span>{message}</span>
            </span>
          </InlineNote>
        ) : null}
      </div>

      <div className="mt-3">
        <InlineNote tone={precision === "exact" ? "warning" : "info"}>
          <span className="flex items-start gap-2">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {precision === "exact"
                ? "Map precision is set to Exact. A captured pin will be visible on the public listing."
                : "Map precision is not Exact. Captured coordinates are stored privately for the owner and Findora operations, while the public map stays approximate."}
            </span>
          </span>
        </InlineNote>
      </div>
    </div>
  );
}
