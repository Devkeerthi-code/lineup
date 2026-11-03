"use client";

import { useEffect } from "react";

/** Registers the service worker so the app is installable and can receive push. */
export function ServiceWorkerRegistrar() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {
      // Not fatal: the app works without it, just without install or push.
    });
  }, []);
  return null;
}
