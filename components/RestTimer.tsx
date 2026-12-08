"use client";

import { useEffect, useRef } from "react";
import { Timer, X } from "lucide-react";
import { fmtClock } from "@/lib/date";
import { useNow } from "@/lib/hooks";
import { Button } from "@/components/ui";

function beep() {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.value = 880;
    g.gain.setValueAtTime(0.15, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6);
    o.connect(g).connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + 0.6);
  } catch {
    /* audio not available */
  }
}

/** Rest countdown based on a wall-clock end time, so it stays accurate if the phone sleeps. */
export function RestTimer({ endsAt, label, onAdd, onClose }: { endsAt: number; label: string; onAdd: (s: number) => void; onClose: () => void }) {
  const now = useNow(true, 250);
  const remaining = Math.max(0, Math.ceil((endsAt - now) / 1000));
  const fired = useRef(false);

  useEffect(() => {
    if (remaining === 0 && !fired.current) {
      fired.current = true;
      beep();
    }
    if (remaining > 0) fired.current = false;
  }, [remaining]);

  return (
    <div className="fixed inset-x-0 bottom-[calc(58px+env(safe-area-inset-bottom))] z-50 px-3 pb-3 md:bottom-4 md:left-60">
      <div role="timer" aria-live="polite" className={`mx-auto flex max-w-xl items-center gap-3 rounded-2xl border p-3 shadow-xl ${remaining === 0 ? "border-success bg-success-soft" : "border-border bg-surface"}`}>
        <Timer className={`h-7 w-7 shrink-0 ${remaining === 0 ? "text-success" : "text-primary"}`} aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">{remaining === 0 ? "Rest done — next set!" : "Rest"}</p>
          <p className="truncate text-sm text-muted">{label}</p>
        </div>
        <span className="text-3xl font-bold tabular-nums">{fmtClock(remaining)}</span>
        <Button size="sm" variant="secondary" onClick={() => onAdd(30)}>
          +30s
        </Button>
        <Button size="sm" variant="ghost" onClick={onClose} aria-label="Close rest timer">
          <X className="h-5 w-5" />
        </Button>
      </div>
    </div>
  );
}
