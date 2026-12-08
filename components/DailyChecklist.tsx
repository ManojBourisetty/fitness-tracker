"use client";

import { useState } from "react";
import { Droplets, Minus, Plus } from "lucide-react";
import { HABITS, habitState } from "@/lib/progress";
import { useStore } from "@/lib/store";
import type { DailyHabits } from "@/lib/types";
import { Button, Checkbox, Input, Ring } from "@/components/ui";

export function WaterTracker({ date }: { date: string }) {
  const ml = useStore((s) => s.habits[date]?.waterMl ?? 0);
  const goal = useStore((s) => s.settings.waterGoalMl);
  const update = useStore((s) => s.updateHabits);
  const cups = Math.round(goal / 250);
  const filled = Math.floor(ml / 250);
  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <p className="flex items-center gap-2 font-semibold">
          <Droplets className="h-5 w-5 text-[var(--series-1)]" aria-hidden /> Water
        </p>
        <p className="text-sm tabular-nums text-muted">
          {(ml / 1000).toFixed(2)} / {(goal / 1000).toFixed(1)} L
        </p>
      </div>
      <div className="flex flex-wrap gap-1.5" aria-hidden>
        {Array.from({ length: cups }, (_, i) => (
          <span key={i} className={`h-6 w-4 rounded-b-md border-2 ${i < filled ? "border-[var(--series-1)] bg-[var(--series-1)]" : "border-border"}`} />
        ))}
      </div>
      <div className="mt-2 flex gap-2">
        <Button size="sm" variant="secondary" onClick={() => update(date, { waterMl: Math.max(0, ml - 250) })} aria-label="Remove 250 ml">
          <Minus className="h-4 w-4" />
        </Button>
        <Button size="sm" variant="secondary" onClick={() => update(date, { waterMl: ml + 250 })}>
          <Plus className="h-4 w-4" aria-hidden /> 250 ml
        </Button>
        <Button size="sm" variant="secondary" onClick={() => update(date, { waterMl: ml + 500 })}>
          <Plus className="h-4 w-4" aria-hidden /> 500 ml
        </Button>
      </div>
    </div>
  );
}

export function DailyChecklist({ date }: { date: string }) {
  const data = useStore();
  const st = habitState(data, date);
  const h = data.habits[date];
  return (
    <div>
      <div className="mb-3 flex items-center gap-4">
        <Ring value={st.pct} label="Today's checklist" />
        <div className="text-sm text-muted">
          <p className="text-base font-semibold text-text">{st.pct}% complete</p>
          <p>Counts the items that apply today. Waist and weigh-ins are optional extras.</p>
        </div>
      </div>
      <div className="grid gap-0.5 sm:grid-cols-2">
        {HABITS.map((hb) => {
          const isAuto = Boolean(st.auto[hb.key]);
          const applies = st.required.includes(hb.key);
          return (
            <Checkbox
              key={hb.key}
              checked={st.checked(hb.key)}
              disabled={isAuto}
              auto={isAuto}
              onChange={(v) => data.setCheck(date, hb.key, v)}
              label={
                <>
                  {hb.label}
                  {!applies && <span className="ml-1 text-xs font-normal text-faint">(optional today)</span>}
                </>
              }
              sub={hb.hint}
            />
          );
        })}
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <NumberLog label="Steps today" value={h?.steps} onSave={(v) => data.updateHabits(date, { steps: v })} hint={`Goal ${data.settings.stepGoal.toLocaleString()}`} />
        <NumberLog label="Sleep (hours)" value={h?.sleepHours} step={0.25} onSave={(v) => data.updateHabits(date, { sleepHours: v })} hint="Last night" />
      </div>
    </div>
  );
}

function NumberLog({ label, value, onSave, hint, step = 1 }: { label: string; value?: number; onSave: (v: number | undefined) => void; hint?: string; step?: number }) {
  const [draft, setDraft] = useState<string | null>(null);
  const shown = draft ?? (value != null ? String(value) : "");
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-muted">{label}</span>
      <Input
        type="number"
        inputMode="decimal"
        min={0}
        step={step}
        value={shown}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => {
          if (draft === null) return;
          const n = parseFloat(draft);
          onSave(Number.isFinite(n) && n >= 0 ? n : undefined);
          setDraft(null);
        }}
      />
      {hint && <span className="mt-1 block text-xs text-faint">{hint}</span>}
    </label>
  );
}

const SCALES: { key: keyof Pick<DailyHabits, "energy" | "hunger" | "soreness" | "difficulty">; label: string; low: string; high: string }[] = [
  { key: "energy", label: "Energy", low: "Very low", high: "Great" },
  { key: "hunger", label: "Hunger", low: "Not hungry", high: "Very hungry" },
  { key: "soreness", label: "Soreness", low: "None", high: "Very sore" },
  { key: "difficulty", label: "Workout difficulty", low: "Easy", high: "Very hard" },
];

export function DailyNotes({ date }: { date: string }) {
  const h = useStore((s) => s.habits[date]);
  const update = useStore((s) => s.updateHabits);
  const [notes, setNotes] = useState<string | null>(null);
  return (
    <div className="space-y-3">
      {SCALES.map((sc) => (
        <fieldset key={sc.key}>
          <legend className="mb-1 text-sm font-medium text-muted">
            {sc.label} <span className="text-xs text-faint">(1 = {sc.low}, 5 = {sc.high})</span>
          </legend>
          <div className="flex gap-1.5">
            {[1, 2, 3, 4, 5].map((n) => {
              const on = h?.[sc.key] === n;
              return (
                <button
                  key={n}
                  onClick={() => update(date, { [sc.key]: on ? undefined : n })}
                  aria-pressed={on}
                  aria-label={`${sc.label} ${n}`}
                  className={`h-11 flex-1 rounded-xl border text-[15px] font-semibold ${on ? "border-primary bg-primary text-primary-fg" : "border-border bg-surface"}`}
                >
                  {n}
                </button>
              );
            })}
          </div>
        </fieldset>
      ))}
      <label className="block">
        <span className="mb-1 block text-sm font-medium text-muted">Notes</span>
        <textarea
          value={notes ?? h?.notes ?? ""}
          onChange={(e) => setNotes(e.target.value)}
          onBlur={() => {
            if (notes !== null) update(date, { notes });
            setNotes(null);
          }}
          rows={3}
          placeholder="How did today feel? Anything to remember?"
          className="w-full rounded-xl border border-border bg-surface p-3 focus:border-primary focus:outline-none"
        />
      </label>
    </div>
  );
}
