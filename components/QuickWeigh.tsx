"use client";

import Link from "next/link";
import { useState } from "react";
import { SITE_BY_KEY } from "@/lib/data/measurements";
import { useUnits } from "@/lib/hooks";
import { useStore } from "@/lib/store";
import { bodyWeightRange, lIn, wIn } from "@/lib/units";
import { Button, Input } from "@/components/ui";

/** One-line weight (and optional waist) entry for a given date, in the user's units. */
export function QuickWeigh({ date }: { date: string }) {
  const add = useStore((s) => s.addMeasurement);
  const measurements = useStore((s) => s.measurements);
  const u = useUnits();
  const todays = measurements.filter((m) => m.date === date);
  const [w, setW] = useState("");
  const [waist, setWaist] = useState("");
  const [msg, setMsg] = useState("");

  const save = () => {
    const wv = parseFloat(w);
    const xv = parseFloat(waist);
    const [lo, hi] = bodyWeightRange(u);
    const [wl, wh] = SITE_BY_KEY.waist.range;
    const okW = Number.isFinite(wv) && wv > lo && wv < hi;
    const okX = Number.isFinite(xv) && lIn(xv, u) > wl && lIn(xv, u) < wh;
    if (!okW && !okX) {
      setMsg(`Enter a weight (${u.weight}) and/or waist (${u.length}).`);
      return;
    }
    add({ date, weightLb: okW ? wIn(wv, u) : undefined, waistIn: okX ? lIn(xv, u) : undefined });
    setW("");
    setWaist("");
    setMsg("Saved.");
  };

  return (
    <div>
      <p className="mb-1 text-sm font-medium text-muted">Log today&apos;s measurement</p>
      <div className="flex gap-2">
        <Input type="number" inputMode="decimal" step="0.1" placeholder={`Weight ${u.weight}`} value={w} onChange={(e) => setW(e.target.value)} aria-label={`Weight in ${u.weight === "kg" ? "kilograms" : "pounds"}`} />
        <Input type="number" inputMode="decimal" step="0.1" placeholder={`Waist ${u.length}`} value={waist} onChange={(e) => setWaist(e.target.value)} aria-label={`Waist in ${u.length === "cm" ? "centimeters" : "inches"}`} />
        <Button onClick={save}>Save</Button>
      </div>
      <p className="mt-1 text-xs text-faint" aria-live="polite">
        {msg || (todays.length ? `${todays.length} entr${todays.length === 1 ? "y" : "ies"} logged today.` : "Weigh in the morning, after the bathroom, before eating.")}{" "}
        <Link href="/progress/log" className="font-semibold text-primary">
          More measurements
        </Link>
      </p>
    </div>
  );
}
