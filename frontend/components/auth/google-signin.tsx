"use client";

import { useEffect, useRef, useState } from "react";

import { api } from "@/lib/api";
import { dashboardForUser } from "@/lib/auth-routing";
import type { User } from "@/lib/types";

type GoogleCredentialResponse = { credential?: string };

type GoogleIdentity = {
  accounts: {
    id: {
      initialize: (options: { client_id: string; callback: (response: GoogleCredentialResponse) => void }) => void;
      renderButton: (element: HTMLElement, options: Record<string, unknown>) => void;
    };
  };
};

declare global {
  interface Window {
    google?: GoogleIdentity;
  }
}

/**
 * Google Identity Services button. It is only rendered when a client ID is
 * configured, and the backend only accepts Google logins for an existing
 * Findora account whose profile email matches the Google account.
 */
export function GoogleSignIn({ next }: { next?: string | null }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const nextRef = useRef(next);
  nextRef.current = next;
  const [error, setError] = useState<string | null>(null);
  const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

  useEffect(() => {
    if (!clientId) return;
    let cancelled = false;

    const onLoad = () => {
      if (cancelled || !window.google?.accounts?.id || !containerRef.current) return;
      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: async (response) => {
          if (!response.credential) return;
          setError(null);
          try {
            const payload = await api.post<{ user: User }>("/auth/google", {
              credential: response.credential,
            });
            window.location.assign(nextRef.current || dashboardForUser(payload.user));
          } catch (err) {
            setError(err instanceof Error ? err.message : "Google sign-in failed. Try again.");
          }
        },
      });
      window.google.accounts.id.renderButton(containerRef.current, {
        type: "standard",
        theme: "outline",
        size: "large",
        text: "continue_with",
        shape: "pill",
        width: Math.min(containerRef.current.clientWidth || 320, 400),
      });
    };

    const scriptId = "google-identity-services";
    let script = document.getElementById(scriptId) as HTMLScriptElement | null;
    if (!script) {
      script = document.createElement("script");
      script.id = scriptId;
      script.src = "https://accounts.google.com/gsi/client";
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    }
    if (window.google?.accounts?.id) onLoad();
    else script.addEventListener("load", onLoad);

    return () => {
      cancelled = true;
      script?.removeEventListener("load", onLoad);
    };
  }, [clientId]);

  if (!clientId) return null;

  return (
    <div className="space-y-2">
      <div ref={containerRef} className="flex min-h-10 justify-center" />
      <p className="text-center text-xs font-medium leading-5 text-ink-400">
        Google sign-in uses the email saved in your Findora profile.
      </p>
      {error ? (
        <p role="alert" className="text-center text-xs font-semibold text-terracotta-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}
