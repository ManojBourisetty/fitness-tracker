import { foodById } from "@/lib/data/foods";
import { BREAKFAST, mealRotation, meals, type Meal } from "@/lib/data/meals";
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

export type PlannedMeal = { slot: MealSlot; meal: Meal; items: MealItem[]; customized: boolean };

export function plannedMeals(date: IsoDate, overrides: Record<string, MealItem[]>): PlannedMeal[] {
  const r = mealRotation[weekday(date)];
  const ids: [MealSlot, Meal][] = [
    ["breakfast", BREAKFAST],
    ["lunch", meals[r.lunch]],
    ["snack1", meals[r.snack1]],
    ["dinner", meals[r.dinner]],
    ["snack2", meals[r.snack2]],
  ];
  return ids.map(([slot, meal]) => {
    const o = overrides[meal.id];
    return { slot, meal, items: o ?? meal.items, customized: Boolean(o) };
  });
}

export function round(n: number, d = 0): number {
  const p = 10 ** d;
  return Math.round(n * p) / p;
}
