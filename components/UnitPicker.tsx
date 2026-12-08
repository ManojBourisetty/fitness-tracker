"use client";

import { useStore } from "@/lib/store";
import { LB_PER_KG } from "@/lib/units";
import { cn } from "@/components/ui";

function Toggle<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-xl bg-surface-2 p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn("min-h-10 min-w-14 rounded-lg px-3 text-sm font-semibold", value === o.value ? "bg-surface text-text shadow-sm" : "text-muted")}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Weight (lb/kg) and length (in/cm) selectors. Changing units never changes stored data. */
export function UnitPicker({ compact = false }: { compact?: boolean }) {
  const weight = useStore((s) => s.settings.weightUnit) ?? "lb";
  const length = useStore((s) => s.settings.lengthUnit) ?? "in";
  const inc = useStore((s) => s.settings.weightIncrementLb);
  const update = useStore((s) => s.updateSettings);

  const setWeight = (w: "lb" | "kg") => {
    if (w === weight) return;
    // Keep the "add weight" step sensible in the new unit (5 lb ⇄ 2.5 kg).
    let next = inc;
    if (w === "kg" && Math.abs(inc - 5) < 0.01) next = 2.5 * LB_PER_KG;
    if (w === "lb" && Math.abs(inc - 2.5 * LB_PER_KG) < 0.01) next = 5;
    update({ weightUnit: w, weightIncrementLb: next });
  };

  return (
    <div className={cn("flex flex-wrap items-center gap-x-4 gap-y-2", compact && "gap-x-2")}>
      <div className="flex items-center gap-2">
        {!compact && <span className="text-sm font-medium text-muted">Weight</span>}
        <Toggle label="Weight unit" value={weight} onChange={setWeight} options={[{ value: "lb", label: "lb" }, { value: "kg", label: "kg" }]} />
      </div>
      <div className="flex items-center gap-2">
        {!compact && <span className="text-sm font-medium text-muted">Length</span>}
        <Toggle label="Length unit" value={length} onChange={(l) => update({ lengthUnit: l })} options={[{ value: "in", label: "in" }, { value: "cm", label: "cm" }]} />
      </div>
    </div>
  );
}
