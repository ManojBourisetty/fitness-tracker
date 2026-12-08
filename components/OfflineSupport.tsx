"use client";

import { useEffect, useState } from "react";
import { WifiOff } from "lucide-react";

/**
 * Registers the offline service worker (production only: in dev it would cache
 * hot-reload chunks) and shows a small banner while the device is offline.
 */
export function OfflineSupport() {
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {});
    }
    const update = () => setOffline(!navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  if (!offline) return null;
  return (
    <div role="status" className="mx-4 mt-3 flex items-center gap-2 rounded-xl border border-border bg-surface-2 p-3 text-sm text-muted md:mx-8">
      <WifiOff className="h-4 w-4 shrink-0" aria-hidden />
      Offline. Everything still works and saves on this device. Videos need a connection.
    </div>
  );
}
