"use client";

import { BellOff, BellRing, Share, SquarePlus } from "lucide-react";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import { ActionButton } from "@/components/action-button";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/panel";
import { removePushSubscriptionAction, savePushSubscriptionAction, sendTestNotificationAction } from "@/server/actions/settings";

type PushState = "checking" | "unsupported" | "ios-install" | "denied" | "off" | "on";

function urlBase64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const padded = (base64 + "=".repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(padded);
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

function isIos(): boolean {
  return /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

function isStandalone(): boolean {
  return window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

async function detect(): Promise<PushState> {
  const supported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  if (!supported) return isIos() && !isStandalone() ? "ios-install" : "unsupported";
  if (Notification.permission === "denied") return "denied";
  const registration = await navigator.serviceWorker.getRegistration();
  const subscription = await registration?.pushManager.getSubscription();
  if (!subscription) return "off";
  // Re-save in case the server dropped it (e.g. after a 410), so the two stay in sync.
  await savePushSubscriptionAction({ ...subscription.toJSON(), userAgent: navigator.userAgent.slice(0, 300) });
  return "on";
}

export function PushSettings({ vapidPublicKey, hasOtherDevices }: { vapidPublicKey: string | null; hasOtherDevices: boolean }) {
  const [state, setState] = useState<PushState>("checking");
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    let cancelled = false;
    detect()
      .then((s) => !cancelled && setState(s))
      .catch(() => !cancelled && setState("unsupported"));
    return () => {
      cancelled = true;
    };
  }, []);

  function enable() {
    if (!vapidPublicKey) return;
    startTransition(async () => {
      try {
        const permission = await Notification.requestPermission();
        if (permission !== "granted") {
          setState(permission === "denied" ? "denied" : "off");
          toast.error("Notifications weren't allowed.");
          return;
        }
        const registration = await navigator.serviceWorker.register("/sw.js");
        await navigator.serviceWorker.ready;
        const subscription =
          (await registration.pushManager.getSubscription()) ??
          (await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(vapidPublicKey) }));
        const result = await savePushSubscriptionAction({ ...subscription.toJSON(), userAgent: navigator.userAgent.slice(0, 300) });
        if (!result.ok) throw new Error(result.error);
        setState("on");
        toast.success(result.message ?? "Reminders are on.");
      } catch (error) {
        toast.error(error instanceof Error ? `Couldn't turn on reminders: ${error.message}` : "Couldn't turn on reminders.");
      }
    });
  }

  function disable() {
    startTransition(async () => {
      try {
        const registration = await navigator.serviceWorker.getRegistration();
        const subscription = await registration?.pushManager.getSubscription();
        if (subscription) {
          await removePushSubscriptionAction(subscription.endpoint);
          await subscription.unsubscribe();
        }
        setState("off");
        toast.success("Reminders are off for this device.");
      } catch {
        toast.error("Couldn't turn reminders off. Try again.");
      }
    });
  }

  if (!vapidPublicKey) {
    return <Alert tone="warn">Push reminders aren&apos;t configured on this server (VAPID keys missing).</Alert>;
  }

  return (
    <div className="flex flex-col gap-4">
      {state === "checking" && <div className="skeleton h-10 w-48" />}

      {state === "ios-install" && <IosInstructions />}

      {state === "unsupported" && (
        <Alert tone="warn">This browser can&apos;t receive push notifications. Try Chrome or Edge, or turn on email reminders below.</Alert>
      )}

      {state === "denied" && (
        <Alert tone="warn">
          Notifications are blocked for this site. Allow them in your browser&apos;s site settings, then reload this page.
        </Alert>
      )}

      {state === "off" && (
        <div className="flex flex-col items-start gap-2">
          <p className="text-sm text-text-2">Get a notification 3 days, 24 hours and 3 hours before every deadline.</p>
          <Button variant="primary" onClick={enable} pending={pending} pendingLabel="Turning on…">
            <BellRing aria-hidden />
            Enable reminders on this device
          </Button>
        </div>
      )}

      {state === "on" && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-sm bg-success-soft px-2 py-1 text-sm font-medium text-success">
            <BellRing className="size-4" aria-hidden />
            On for this device
          </span>
          <Button variant="ghost" size="sm" onClick={disable} pending={pending}>
            <BellOff aria-hidden />
            Turn off
          </Button>
        </div>
      )}

      {(state === "on" || hasOtherDevices) && (
        <ActionButton action={sendTestNotificationAction} size="sm" pendingLabel="Sending…" className="self-start">
          Send test notification
        </ActionButton>
      )}
    </div>
  );
}

function IosInstructions() {
  return (
    <div className="rounded-md border border-border bg-surface-2 p-4 text-sm">
      <p className="font-medium">On iPhone, add Lineup to your Home Screen first</p>
      <p className="mt-1 text-text-2">Apple only allows notifications for web apps opened from the Home Screen (iOS 16.4 or later).</p>
      <ol className="mt-3 flex flex-col gap-2 text-text-2">
        <li className="flex gap-2">
          <span className="font-semibold text-text">1.</span>
          <span>
            Open this page in Safari and tap Share <Share className="inline size-4 align-text-bottom" aria-label="Share icon" />.
          </span>
        </li>
        <li className="flex gap-2">
          <span className="font-semibold text-text">2.</span>
          <span>
            Tap Add to Home Screen <SquarePlus className="inline size-4 align-text-bottom" aria-label="Add icon" />.
          </span>
        </li>
        <li className="flex gap-2">
          <span className="font-semibold text-text">3.</span>
          <span>Open Lineup from your Home Screen, come back to Settings and tap Enable reminders.</span>
        </li>
      </ol>
    </div>
  );
}
