"use client";

import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Bell, BellOff, BellRing, Send, ShieldAlert, Smartphone } from "lucide-react";

import { useToast } from "@/components/providers";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { InlineNote, Skeleton } from "@/components/ui/feedback";
import { api, errorMessage } from "@/lib/api";
import { pushClient } from "@/lib/push";

type Status = "loading" | "unsupported" | "unconfigured" | "off" | "blocked" | "on";

export function PushSettings() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<Status>("loading");
  const [busy, setBusy] = useState<"enable" | "disable" | "test" | null>(null);
  const [publicKey, setPublicKey] = useState<string | null>(null);
  const [deviceCount, setDeviceCount] = useState(0);
  const [permission, setPermission] = useState<NotificationPermission>("default");

  useEffect(() => {
    let cancelled = false;
    async function load() {
      if (!pushClient.supported()) {
        if (!cancelled) setStatus("unsupported");
        return;
      }
      setPermission(Notification.permission);
      try {
        const payload = await api.get<{ enabled: boolean; public_key: string | null; configured: boolean }>(
          "/push/vapid-key",
        );
        if (cancelled) return;
        setPublicKey(payload.public_key);
        const subscription = await pushClient.existingSubscription();
        const devices = await api.get<{ count: number }>("/push/subscriptions").catch(() => ({ count: 0 }));
        if (cancelled) return;
        setDeviceCount(devices.count);
        if (!payload.public_key || !payload.configured) {
          setStatus(subscription ? "on" : "unconfigured");
        } else if (Notification.permission === "denied") {
          setStatus("blocked");
        } else if (subscription) {
          setStatus("on");
        } else {
          setStatus("off");
        }
      } catch {
        if (!cancelled) setStatus("off");
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  async function enable() {
    if (!publicKey) return;
    setBusy("enable");
    try {
      const result = await Notification.requestPermission();
      setPermission(result);
      if (result !== "granted") {
        setStatus(result === "denied" ? "blocked" : "off");
        toast({
          title: "Notifications were not allowed",
          description: "Allow notifications in the browser or phone settings, then try again.",
          tone: "info",
        });
        return;
      }
      const subscription = await pushClient.subscribe(publicKey);
      const json = subscription.toJSON();
      await api.post("/push/subscriptions", {
        endpoint: subscription.endpoint,
        keys: { p256dh: json.keys?.p256dh, auth: json.keys?.auth },
        user_agent: navigator.userAgent.slice(0, 500),
      });
      await api.patch("/notification-preferences", { push: true });
      await queryClient.invalidateQueries({ queryKey: ["notification-preferences"] });
      setDeviceCount((count) => count + 1);
      setStatus("on");
      toast({
        title: "Phone notifications enabled",
        description: "This device will now receive Findora updates in the phone notification system.",
        tone: "success",
      });
    } catch (error) {
      toast({ title: "Could not enable notifications", description: errorMessage(error), tone: "error" });
    } finally {
      setBusy(null);
    }
  }

  async function disable() {
    setBusy("disable");
    try {
      const endpoint = await pushClient.unsubscribe();
      if (endpoint) await api.delete("/push/subscriptions").catch(() => null);
      setDeviceCount((count) => Math.max(0, count - 1));
      setStatus("off");
      toast({ title: "Notifications turned off on this device", tone: "success" });
    } catch (error) {
      toast({ title: "Could not turn off notifications", description: errorMessage(error), tone: "error" });
    } finally {
      setBusy(null);
    }
  }

  async function sendTest() {
    setBusy("test");
    try {
      const payload = await api.post<{ sent: number; message: string }>("/push/test");
      toast({
        title: payload.sent ? "Test sent" : "No test sent",
        description: payload.message,
        tone: payload.sent ? "success" : "info",
      });
    } catch (error) {
      toast({ title: "Could not send the test", description: errorMessage(error), tone: "error" });
    } finally {
      setBusy(null);
    }
  }

  if (status === "loading") return <Skeleton className="h-36 w-full" />;

  const statusBadge =
    status === "on" ? (
      <Badge tone="green">
        <BellRing className="h-3 w-3" aria-hidden="true" /> On for this device
      </Badge>
    ) : status === "blocked" ? (
      <Badge tone="amber">
        <BellOff className="h-3 w-3" aria-hidden="true" /> Blocked
      </Badge>
    ) : status === "unsupported" ? (
      <Badge tone="slate">Not supported</Badge>
    ) : (
      <Badge tone="slate">
        <Bell className="h-3 w-3" aria-hidden="true" /> Off
      </Badge>
    );

  return (
    <section className="surface p-5" aria-labelledby="push-heading">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="push-heading" className="flex items-center gap-2 font-display text-base font-bold text-ink-900">
          <Smartphone className="h-4 w-4 text-teal-600" aria-hidden="true" />
          Phone notifications
        </h2>
        {statusBadge}
      </div>
      <p className="mt-1 text-xs leading-5 text-ink-500">
        Allow Findora to show updates in your phone&apos;s notification system, even when the app is in the background.
      </p>

      {status === "unsupported" ? (
        <InlineNote tone="info">
          This browser does not support push notifications. On iPhone, add Findora to your Home Screen first, then enable
          notifications from there.
        </InlineNote>
      ) : status === "blocked" ? (
        <InlineNote tone="warning">
          <span className="flex items-start gap-2">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              Notifications are blocked for this site. Open your browser or phone settings, allow notifications for
              Findora, then reload this page.
            </span>
          </span>
        </InlineNote>
      ) : status === "unconfigured" ? (
        <InlineNote tone="info">
          Push is not configured on this server yet. In-app notifications still work, and an administrator can add the
          VAPID keys to enable phone notifications.
        </InlineNote>
      ) : (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {status === "on" ? (
            <>
              <Button type="button" variant="outline" size="sm" onClick={sendTest} loading={busy === "test"}>
                <Send className="h-4 w-4" aria-hidden="true" />
                Send test
              </Button>
              <Button type="button" variant="ghost" size="sm" onClick={disable} loading={busy === "disable"}>
                <BellOff className="h-4 w-4" aria-hidden="true" />
                Turn off on this device
              </Button>
            </>
          ) : (
            <Button type="button" size="sm" onClick={enable} loading={busy === "enable"}>
              <BellRing className="h-4 w-4" aria-hidden="true" />
              Enable phone notifications
            </Button>
          )}
          <span className="text-xs text-ink-400">
            {permission === "granted" ? "Browser permission: allowed" : "The browser will ask for permission once."}
            {deviceCount > 0 ? ` · ${deviceCount} device${deviceCount === 1 ? "" : "s"} subscribed` : ""}
          </span>
        </div>
      )}
    </section>
  );
}
