import { foodById } from "@/lib/data/foods";
import { mealRotation, meals, type Meal } from "@/lib/data/meals";
import { breakfastFor, clampFactor, personalizeMeal, scaleItems, type MealContext } from "@/lib/personalizeMeals";
import type { IsoDate, MealItem, MealSlot } from "@/lib/types";
import { weekday } from "@/lib/date";

export type Macros = { kcal: number; protein: number; carbs: number; fat: number; fiber: number };
export const ZERO: Macros = { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 };

export function itemMacros(item: MealItem): Macros {
  const f = foodById[item.foodId];
  if (!f) return ZERO;
  const k = item.grams / 100;
  return {
    kcal: f.per100.kcal * k,
    protein: f.per100.protein * k,
    carbs: f.per100.carbs * k,
    fat: f.per100.fat * k,
    fiber: f.per100.fiber * k,
  };
}

export function sumMacros(list: Macros[]): Macros {
  return list.reduce(
    (a, b) => ({ kcal: a.kcal + b.kcal, protein: a.protein + b.protein, carbs: a.carbs + b.carbs, fat: a.fat + b.fat, fiber: a.fiber + b.fiber }),
    ZERO
  );
}

export function mealMacros(items: MealItem[]): Macros {
  return sumMacros(items.map(itemMacros));
}

const FRACTIONS: [number, string][] = [
  [0, ""],
  [0.25, "¼"],
  [1 / 3, "⅓"],
  [0.5, "½"],
  [2 / 3, "⅔"],
  [0.75, "¾"],
  [1, ""],
];

/** "≈ ¾ cup" style household measure for a gram amount. */
export function household(foodId: string, grams: number): string {
  const f = foodById[foodId];
  if (!f) return "";
  const n = grams / f.unit.grams;
  if (n < 0.2) return `< ¼ ${f.unit.name}`;
  const whole = Math.floor(n);
  const rest = n - whole;
  let best = FRACTIONS[0];
  for (const fr of FRACTIONS) if (Math.abs(fr[0] - rest) < Math.abs(best[0] - rest)) best = fr;
  const w = best[0] === 1 ? whole + 1 : whole;
  const label = `${w > 0 ? w : ""}${best[1]}`.trim() || "0";
  return `≈ ${label} ${f.unit.name}`;
}

/** Personalization inputs for plannedMeals (none for plans made before the setup wizard). */
export function mealContext(data: { profile: { prefs?: MealContext["prefs"] }; targets: { calories: number } }): MealContext | undefined {
  return data.profile.prefs ? { prefs: data.profile.prefs, calories: data.targets.calories } : undefined;
}

export type PlannedMeal = { slot: MealSlot; meal: Meal; items: MealItem[]; customized: boolean; adjustedKcal?: number };

const GRAINS = ["rice", "brown-rice", "quinoa", "roti"];

/** Shift the grain portion of a meal by roughly `kcal` (never below half the original portion). */
function adjustGrains(items: MealItem[], kcal: number): { items: MealItem[]; applied: number } {
  const i = items.findIndex((it) => GRAINS.includes(it.foodId));
  if (i < 0 || !kcal) return { items, applied: 0 };
  const f = foodById[items[i].foodId];
  const step = f.unit.name.startsWith("roti") ? 10 : 5;
  const grams = Math.max(items[i].grams * 0.5, Math.round((items[i].grams + (kcal / f.per100.kcal) * 100) / step) * step);
  const applied = ((grams - items[i].grams) * f.per100.kcal) / 100;
  return { items: items.map((it, j) => (j === i ? { ...it, grams } : it)), applied };
}

/**
 * Meals for a date. `kcalDelta` comes from the active weekly plan adjustment and
 * is split across lunch and dinner grain portions (customized meals are left alone).
 */
export function plannedMeals(date: IsoDate, overrides: Record<string, MealItem[]>, kcalDelta = 0, ctx?: MealContext): PlannedMeal[] {
  const day = weekday(date);
  const r = mealRotation[day];
  let ids: [MealSlot, Meal][] = [
    ["breakfast", breakfastFor(day, ctx?.prefs)],
    ["lunch", meals[r.lunch]],
    ["snack1", meals[r.snack1]],
    ["dinner", meals[r.dinner]],
    ["snack2", meals[r.snack2]],
  ];
  if (ctx) {
    if (!ctx.prefs.snacks) ids = ids.filter(([slot]) => slot !== "snack1" && slot !== "snack2");
    ids = ids.map(([slot, meal]) => [slot, personalizeMeal(meal, ctx.prefs)]);
  }
  const out: PlannedMeal[] = ids.map(([slot, meal]) => {
    const o = overrides[meal.id];
    return { slot, meal, items: o ?? meal.items, customized: Boolean(o) };
  });
  if (ctx && ctx.calories > 0) {
    // Scale the non-customized meals so the day matches the calorie target.
    const fixed = out.filter((m) => m.customized).reduce((a, m) => a + mealMacros(m.items).kcal, 0);
    const flexible = out.filter((m) => !m.customized).reduce((a, m) => a + mealMacros(m.items).kcal, 0);
    if (flexible > 0) {
      const f = clampFactor((ctx.calories - fixed) / flexible);
      for (const m of out) if (!m.customized) m.items = scaleItems(m.items, f);
    }
  }
  if (kcalDelta) {
    const targets = out.filter((m) => (m.slot === "lunch" || m.slot === "dinner") && !m.customized && m.items.some((it) => GRAINS.includes(it.foodId)));
    let remaining = kcalDelta;
    targets.forEach((m, idx) => {
      const share = idx === targets.length - 1 ? remaining : kcalDelta / targets.length;
      const r = adjustGrains(m.items, share);
      m.items = r.items;
      m.adjustedKcal = Math.round(r.applied);
      remaining -= r.applied;
    });
  }
  return out;
}

export function round(n: number, d = 0): number {
  const p = 10 ** d;
  return Math.round(n * p) / p;
}
