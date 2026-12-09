"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronLeft } from "lucide-react";
import { Card, CardTitle, Checkbox, Loading, PageHeader, Segmented } from "@/components/ui";
import { activeAdjustment } from "@/lib/adjustment";
import { foodById, type Food } from "@/lib/data/foods";
import { prepTasks } from "@/lib/data/meals";
import { personalPrepTasks } from "@/lib/personalizeMeals";
import { addDays, fmt, startOfWeek, weekDates } from "@/lib/date";
import { useHydrated, useToday, useUnits } from "@/lib/hooks";
import { household, mealContext, plannedMeals, round } from "@/lib/nutrition";
import { useStore } from "@/lib/store";

const CATS: Food["category"][] = ["Protein", "Legumes", "Dairy", "Grains & carbs", "Produce", "Pantry"];

export default function GroceryPage() {
  const hydrated = useHydrated();
  const today = useToday();
  const data = useStore();
  const u = useUnits();
  const bulk = (grams: number) => (u.weight === "kg" ? `${round(grams / 1000, 2)} kg` : `${round(grams / 453.6, 1)} lb`);
  const [tab, setTab] = useState<"grocery" | "prep">("grocery");
  const [which, setWhich] = useState<"this" | "next">("this");
  if (!hydrated || !today) return <Loading />;

  const week = which === "this" ? startOfWeek(today) : addDays(startOfWeek(today), 7);
  const totals = new Map<string, number>();
  for (const d of weekDates(week)) for (const m of plannedMeals(d, data.mealOverrides, activeAdjustment(data.planAdjustments, d)?.calorieDelta ?? 0, mealContext(data))) for (const it of m.items) totals.set(it.foodId, (totals.get(it.foodId) ?? 0) + it.grams);
  const checks = data.groceryChecks[week] ?? {};
  const prep = data.prepChecks[week] ?? {};

  return (
    <div className="space-y-4">
      <Link href="/nutrition" className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-primary">
        <ChevronLeft className="h-4 w-4" aria-hidden /> Nutrition
      </Link>
      <PageHeader title="Grocery list & meal prep" subtitle={`Week of ${fmt(week, { month: "long", day: "numeric" })} (Mon–Sun), built from your 7-day rotation including any changes you made.`} />
      <div className="grid gap-2 sm:grid-cols-2">
        <Segmented label="Section" value={tab} onChange={setTab} options={[{ value: "grocery", label: "Grocery list" }, { value: "prep", label: "Meal-prep checklist" }]} />
        <Segmented label="Week" value={which} onChange={setWhich} options={[{ value: "this", label: "This week" }, { value: "next", label: "Next week" }]} />
      </div>

      {tab === "grocery" ? (
        <div className="grid gap-4 md:grid-cols-2">
          {CATS.map((cat) => {
            const rows = [...totals.entries()].filter(([id]) => foodById[id]?.category === cat);
            if (!rows.length) return null;
            return (
              <Card key={cat}>
                <CardTitle>{cat}</CardTitle>
                {rows.map(([id, g]) => {
                  const f = foodById[id];
                  const dry = f.dryFactor ? g / f.dryFactor : null;
                  const buy =
                    f.id === "chicken"
                      ? `≈ ${round(g / 0.75)} g raw (${bulk(g / 0.75)}) for ${round(g)} g cooked`
                      : dry
                        ? `≈ ${round(dry)} g dry (${bulk(dry)}) → ${round(g)} g cooked`
                        : `${round(g)} g (${household(id, g).replace("≈ ", "≈ ")})`;
                  return <Checkbox key={id} checked={Boolean(checks[id])} onChange={(v) => data.setGroceryCheck(week, id, v)} label={f.name} sub={buy} />;
                })}
              </Card>
            );
          })}
          <p className="text-xs text-muted md:col-span-2">Amounts are for one person for 7 days. Cooked→dry and cooked→raw conversions are approximate.</p>
        </div>
      ) : (
        <Card>
          <CardTitle>Meal-prep checklist</CardTitle>
          {["Sunday", "Wednesday", "Every night"].map((day) => (
            <div key={day} className="mb-3">
              <p className="mb-1 text-sm font-semibold uppercase tracking-wide text-muted">{day}</p>
              {personalPrepTasks(prepTasks, data.profile.prefs)
                .filter((t) => t.day === day)
                .map((t) => (
                  <Checkbox key={t.id} checked={Boolean(prep[t.id])} onChange={(v) => data.setPrepCheck(week, t.id, v)} label={t.task} />
                ))}
            </div>
          ))}
          <p className="text-xs text-muted">Food safety: refrigerate cooked food within 2 hours; eat refrigerated leftovers within 3–4 days; reheat to 165°F/74°C.</p>
        </Card>
      )}
    </div>
  );
}
