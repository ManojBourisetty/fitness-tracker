"use client";

import { useState } from "react";
import { useStore } from "@/lib/store";
import { Button, Input } from "@/components/ui";

/** One-line weight (and optional waist) entry for a given date. */
export function QuickWeigh({ date }: { date: string }) {
  const add = useStore((s) => s.addMeasurement);
  const measurements = useStore((s) => s.measurements);
  const todays = measurements.filter((m) => m.date === date);
  const [w, setW] = useState("");
  const [waist, setWaist] = useState("");
  const [msg, setMsg] = useState("");

  const save = () => {
    const wv = parseFloat(w);
    const xv = parseFloat(waist);
    const okW = Number.isFinite(wv) && wv > 70 && wv < 700;
    const okX = Number.isFinite(xv) && xv > 15 && xv < 90;
    if (!okW && !okX) {
      setMsg("Enter a weight (lb) and/or waist (in).");
      return;
    }
    add({ date, weightLb: okW ? wv : undefined, waistIn: okX ? xv : undefined });
    setW("");
    setWaist("");
    setMsg("Saved.");
  };

  return (
    <div>
      <p className="mb-1 text-sm font-medium text-muted">Log today&apos;s measurement</p>
      <div className="flex gap-2">
        <Input type="number" inputMode="decimal" step="0.1" placeholder="Weight lb" value={w} onChange={(e) => setW(e.target.value)} aria-label="Weight in pounds" />
        <Input type="number" inputMode="decimal" step="0.1" placeholder="Waist in" value={waist} onChange={(e) => setWaist(e.target.value)} aria-label="Waist in inches" />
        <Button onClick={save}>Save</Button>
      </div>
      <p className="mt-1 text-xs text-faint" aria-live="polite">
        {msg || (todays.length ? `${todays.length} entr${todays.length === 1 ? "y" : "ies"} logged today.` : "Weigh in the morning, after the bathroom, before eating.")}
      </p>
    </div>
  );
}
