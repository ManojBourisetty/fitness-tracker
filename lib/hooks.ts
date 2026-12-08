"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { todayIso } from "@/lib/date";
import { useStore } from "@/lib/store";

/** true once persisted data has been read from storage (avoids flashing defaults). */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    (cb) => useStore.persist.onFinishHydration(cb),
    () => useStore.persist.hasHydrated(),
    () => false
  );
}

const subscribeDay = (cb: () => void) => {
  const id = window.setInterval(cb, 30_000);
  document.addEventListener("visibilitychange", cb);
  window.addEventListener("focus", cb);
  return () => {
    window.clearInterval(id);
    document.removeEventListener("visibilitychange", cb);
    window.removeEventListener("focus", cb);
  };
};

/** Today's local date; updates automatically after midnight or when the app is reopened. */
export function useToday(): string {
  return useSyncExternalStore(subscribeDay, todayIso, () => "");
}

/** Re-render every `ms` while `active` (for timers). Returns Date.now(). */
export function useNow(active: boolean, ms = 500): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => setNow(Date.now()), ms);
    return () => window.clearInterval(id);
  }, [active, ms]);
  return now;
}
