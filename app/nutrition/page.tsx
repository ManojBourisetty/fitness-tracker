"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { ChevronLeft, ChevronRight, Pencil, Plus, RotateCcw, ShoppingCart, Trash2 } from "lucide-react";
import { WaterTracker } from "@/components/DailyChecklist";
import { Badge, Button, Card, CardTitle, Input, LinkButton, Loading, Notice, PageHeader, ProgressBar } from "@/components/ui";
import { PlanBanner } from "@/components/PlanBanner";
import { activeAdjustment } from "@/lib/adjustment";
import { foodById, foods } from "@/lib/data/foods";
import { nutritionPrinciples, SLOT_LABEL, substitutionGuide } from "@/lib/data/meals";
import { personalSubstitutions } from "@/lib/personalizeMeals";
import { addDays, fmt, fmtLong, isValidIso } from "@/lib/date";
import { useHydrated, useToday } from "@/lib/hooks";
import { household, itemMacros, mealContext, mealMacros, plannedMeals, round, sumMacros, type PlannedMeal } from "@/lib/nutrition";
import { useStore } from "@/lib/store";
import type { MealItem } from "@/lib/types";

export default function NutritionPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Nutrition />
    </Suspense>
  );
}

function Nutrition() {
  const hydrated = useHydrated();
  const today = useToday();
  const params = useSearchParams();
  const router = useRouter();
  const data = useStore();
  if (!hydrated || !today) return <Loading />;
  const qd = params.get("date");
  const date = qd && isValidIso(qd) ? qd : today;
  const go = (d: string) => router.replace(d === today ? "/nutrition" : `/nutrition?date=${d}`, { scroll: false });

  const adj = activeAdjustment(data.planAdjustments, date);
  const meals = plannedMeals(date, data.mealOverrides, adj?.calorieDelta ?? 0, mealContext(data));
  const totals = sumMacros(meals.map((m) => mealMacros(m.items)));
  const eaten = data.mealsEaten[date] ?? {};
  const eatenTotals = sumMacros(meals.filter((m) => eaten[m.slot]).map((m) => mealMacros(m.items)));
  const t = data.targets;

  return (
    <div className="space-y-4">
      <PageHeader
        title="Nutrition"
        subtitle={fmtLong(date)}
        action={
          <LinkButton href="/nutrition/grocery">
            <ShoppingCart className="h-4 w-4" aria-hidden /> <span className="hidden sm:inline">Grocery & prep</span>
          </LinkButton>
        }
      />
      <div className="flex items-center gap-2">
        <Button variant="secondary" onClick={() => go(addDays(date, -1))} aria-label="Previous day">
          <ChevronLeft className="h-5 w-5" />
        </Button>
        <div className="flex-1 text-center text-[15px] font-semibold">{date === today ? "Today" : fmt(date, { weekday: "short", month: "short", day: "numeric" })}</div>
        <Button variant="secondary" onClick={() => go(addDays(date, 1))} aria-label="Next day">
          <ChevronRight className="h-5 w-5" />
        </Button>
        {date !== today && (
          <Button variant="ghost" onClick={() => go(today)}>
            Today
          </Button>
        )}
      </div>

      <PlanBanner date={date} compact />

      <Card>
        <CardTitle action={<Link href="/profile#targets" className="text-sm font-semibold text-primary">Edit targets</Link>}>Daily targets</CardTitle>
        <div className="grid grid-cols-2 gap-x-6 gap-y-3 md:grid-cols-5">
          <MacroBar label="Calories" eaten={eatenTotals.kcal} plan={totals.kcal} target={t.calories} unit="kcal" />
          <MacroBar label="Protein" eaten={eatenTotals.protein} plan={totals.protein} target={t.protein} unit="g" />
          <MacroBar label="Carbs" eaten={eatenTotals.carbs} plan={totals.carbs} target={t.carbs} unit="g" />
          <MacroBar label="Fat" eaten={eatenTotals.fat} plan={totals.fat} target={t.fat} unit="g" />
          <MacroBar label="Fiber" eaten={eatenTotals.fiber} plan={totals.fiber} target={t.fiber} unit="g" min />
        </div>
        <p className="mt-3 text-xs text-muted">
          Bars fill as you tick meals eaten. “Plan” = today&apos;s full menu. All nutrition values are <strong>estimates</strong> from typical USDA FoodData Central values
          for generic foods — check your labels. {t.reviewedByClinician ? "Targets marked as reviewed with your clinician." : "Targets are starting estimates — the weekly check-in fine-tunes them."}
        </p>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        {meals.map((m) => (
          <MealCard key={m.slot} date={date} pm={m} />
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <WaterTracker date={date} />
        </Card>
        <Card>
          <CardTitle>{data.profile.prefs ? "Healthy-eating principles" : "Triglyceride-friendly principles"}</CardTitle>
          <ul className="list-disc space-y-1 pl-5 text-[15px]">
            {nutritionPrinciples.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </Card>
      </div>

      <Card>
        <CardTitle>Food substitutions</CardTitle>
        <ul className="divide-y divide-border">
          {personalSubstitutions(substitutionGuide, data.profile.prefs).map((s) => (
            <li key={s.from} className="py-2 text-[15px]">
              <span className="font-semibold">{s.from}</span>
              <span className="block text-muted">→ {s.options}</span>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}

function MacroBar({ label, eaten, plan, target, unit, min }: { label: string; eaten: number; plan: number; target: number; unit: string; min?: boolean }) {
  return (
    <div>
      <div className="flex items-baseline justify-between text-sm">
        <span className="font-semibold">{label}</span>
        <span className="tabular-nums text-muted">
          {round(eaten)}/{target}
          {unit === "kcal" ? "" : unit}
        </span>
      </div>
      <ProgressBar value={(eaten / target) * 100} label={`${label} eaten vs target`} className="mt-1" />
      <p className="mt-0.5 text-xs text-faint">
        Plan ≈{round(plan)} {unit}
        {min ? " (aim for at least)" : ""}
      </p>
    </div>
  );
}

function MealCard({ date, pm }: { date: string; pm: PlannedMeal }) {
  const data = useStore();
  const [editing, setEditing] = useState(false);
  const [showPrep, setShowPrep] = useState(false);
  const mm = mealMacros(pm.items);
  const eaten = Boolean(data.mealsEaten[date]?.[pm.slot]);

  return (
    <Card as="article" className={eaten ? "border-success/60" : undefined}>
      <div className="flex items-start gap-3">
        <input
          type="checkbox"
          checked={eaten}
          onChange={(e) => data.setMealEaten(date, pm.slot, e.target.checked)}
          className="mt-1 h-6 w-6 shrink-0 accent-[var(--primary)]"
          aria-label={`Mark ${SLOT_LABEL[pm.slot]} as eaten`}
        />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold uppercase tracking-wide text-faint">{SLOT_LABEL[pm.slot]}</p>
          <h3 className="text-lg font-bold leading-tight">{pm.meal.name}</h3>
          <div className="mt-1 flex flex-wrap gap-1.5">
            <Badge tone="primary">≈{round(mm.kcal)} kcal</Badge>
            <Badge>P {round(mm.protein)} g</Badge>
            <Badge>C {round(mm.carbs)} g</Badge>
            <Badge>F {round(mm.fat)} g</Badge>
            <Badge>Fiber {round(mm.fiber)} g</Badge>
            {pm.customized && <Badge tone="accent">Customized</Badge>}
            {pm.adjustedKcal ? <Badge tone="accent">{pm.adjustedKcal > 0 ? "+" : ""}{pm.adjustedKcal} kcal (weekly check-in)</Badge> : null}
          </div>
        </div>
      </div>

      {editing ? (
        <MealEditor mealId={pm.meal.id} items={pm.items} defaults={pm.meal.items} onDone={() => setEditing(false)} />
      ) : (
        <ul className="mt-3 divide-y divide-border text-[15px]">
          {pm.items.map((it, i) => {
            const f = foodById[it.foodId];
            return (
              <li key={i} className="flex justify-between gap-2 py-1.5">
                <span className="min-w-0">
                  {f?.name ?? it.foodId}
                  {f?.varianceNote && <span className="block text-xs text-faint">{f.varianceNote}</span>}
                </span>
                <span className="shrink-0 text-right tabular-nums text-muted">
                  {round(it.grams, 1)} g<span className="block text-xs">{household(it.foodId, it.grams)}</span>
                </span>
              </li>
            );
          })}
        </ul>
      )}

      {!editing && (
        <div className="mt-3 flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" onClick={() => setEditing(true)}>
            <Pencil className="h-4 w-4" aria-hidden /> Change portions / ingredients
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setShowPrep(!showPrep)} aria-expanded={showPrep}>
            {showPrep ? "Hide" : "How to make it"}
          </Button>
        </div>
      )}
      {showPrep && !editing && (
        <div className="mt-2 space-y-2 rounded-xl bg-surface-2 p-3 text-[15px]">
          <ol className="list-decimal space-y-1 pl-5">
            {pm.meal.prep.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ol>
          {pm.meal.substitutions && <p className="text-sm text-muted">Swaps: {pm.meal.substitutions.join(" · ")}</p>}
        </div>
      )}
    </Card>
  );
}

function MealEditor({ mealId, items, defaults, onDone }: { mealId: string; items: MealItem[]; defaults: MealItem[]; onDone: () => void }) {
  const setOverride = useStore((s) => s.setMealOverride);
  const [draft, setDraft] = useState<MealItem[]>(items.map((x) => ({ ...x })));
  const total = sumMacros(draft.map(itemMacros));
  const valid = draft.length > 0 && draft.every((d) => foodById[d.foodId] && d.grams > 0 && d.grams < 2000);

  return (
    <div className="mt-3 space-y-2">
      <Notice>Changes apply every time this meal appears in your weekly rotation. You can restore the default any time.</Notice>
      {draft.map((it, i) => (
        <div key={i} className="flex items-center gap-2">
          <select
            value={it.foodId}
            onChange={(e) => setDraft(draft.map((d, k) => (k === i ? { ...d, foodId: e.target.value } : d)))}
            className="min-h-11 min-w-0 flex-1 rounded-xl border border-border bg-surface px-2"
            aria-label={`Ingredient ${i + 1}`}
          >
            {foods.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>
          <Input
            type="number"
            inputMode="decimal"
            min={0}
            step={5}
            value={Number.isFinite(it.grams) ? it.grams : ""}
            onChange={(e) => setDraft(draft.map((d, k) => (k === i ? { ...d, grams: parseFloat(e.target.value) } : d)))}
            className="w-24 text-center"
            aria-label={`Grams of ingredient ${i + 1}`}
          />
          <span className="text-xs text-faint">g</span>
          <Button size="sm" variant="ghost" onClick={() => setDraft(draft.filter((_, k) => k !== i))} aria-label={`Remove ingredient ${i + 1}`}>
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      ))}
      <Button size="sm" variant="ghost" onClick={() => setDraft([...draft, { foodId: "veg", grams: 100 }])}>
        <Plus className="h-4 w-4" aria-hidden /> Add ingredient
      </Button>
      <p className="text-sm text-muted">
        New total ≈ {round(total.kcal)} kcal · {round(total.protein)} g protein · {round(total.fat)} g fat (estimates)
      </p>
      <div className="flex flex-wrap gap-2">
        <Button
          disabled={!valid}
          onClick={() => {
            setOverride(mealId, draft);
            onDone();
          }}
        >
          Save
        </Button>
        <Button variant="secondary" onClick={onDone}>
          Cancel
        </Button>
        <Button
          variant="ghost"
          onClick={() => {
            setOverride(mealId, null);
            setDraft(defaults.map((x) => ({ ...x })));
            onDone();
          }}
        >
          <RotateCcw className="h-4 w-4" aria-hidden /> Restore default
        </Button>
      </div>
    </div>
  );
}
