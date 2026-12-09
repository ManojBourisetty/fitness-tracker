/**
 * Adapts the meal rotation to the setup answers, as apps like HealthifyMe or
 * Eat This Much do:
 *
 *  - diet type: chicken becomes fish (pescatarian), tofu/paneer (vegetarian,
 *    eggetarian) or tofu/legumes (vegan), with portions matched on protein;
 *  - foods to avoid: dairy → plant milk/yogurt, gluten → jowar roti,
 *    nuts → pumpkin seeds, soy → paneer or legumes, eggs → tofu;
 *  - breakfasts rotate (oats, eggs if allowed, moong dal chilla);
 *  - "3 meals, no snacks" drops the snacks;
 *  - finally every portion is scaled so the day matches the calorie target.
 *
 * Without setup answers (the original user) meals are unchanged.
 */
import { foodById } from "@/lib/data/foods";
import { BREAKFAST, CHILLA_BREAKFAST, EGG_BREAKFAST, type Meal } from "@/lib/data/meals";
import type { Avoid, Diet, MealItem, PlanPrefs } from "@/lib/types";

export type MealContext = { prefs: PlanPrefs; calories: number };

const NAME: Record<string, string> = {
  chicken: "Chicken",
  fish: "Fish",
  tofu: "Tofu",
  paneer: "Paneer",
  chickpeas: "Chickpea",
  lentils: "Lentil",
  soya: "Soya chunk",
  egg: "Egg",
  curd: "Curd",
  "plant-yogurt": "Plant yogurt",
  "greek-yogurt": "Greek yogurt",
  almonds: "Almonds",
  "pumpkin-seeds": "Pumpkin seeds",
  roti: "Roti",
  "jowar-roti": "Jowar roti",
};

const has = (avoid: Avoid[], a: Avoid) => avoid.includes(a);

/** Does a swap suggestion mention a food this person doesn't eat? */
const WORDS: [RegExp, string][] = [
  [/chicken/i, "chicken"],
  [/paneer/i, "paneer"],
  [/tofu/i, "tofu"],
  [/soya/i, "soya"],
  [/\bcurd\b|yogurt/i, "curd"],
  [/\bmilk\b/i, "skim-milk"],
  [/\broti\b/i, "roti"],
  [/almond/i, "almonds"],
  [/\begg/i, "egg"],
];
function mentionsExcluded(text: string, prefs: PlanPrefs) {
  return WORDS.some(([re, id]) => re.test(text) && swapFood(id, prefs.diet, prefs.avoid) !== id);
}

/** The protein that replaces meat for this person, by priority. */
function meatSwap(diet: Diet, avoid: Avoid[]): string {
  if (diet === "nonveg") return "chicken";
  if (diet === "pescatarian") return "fish";
  if (!has(avoid, "soy")) return "tofu";
  if (diet !== "vegan" && !has(avoid, "dairy")) return "paneer";
  return "chickpeas";
}

/** Replacement food for `foodId`, or the same id when it's fine to eat. */
export function swapFood(foodId: string, diet: Diet, avoid: Avoid[]): string {
  const vegan = diet === "vegan";
  const noDairy = vegan || has(avoid, "dairy");
  const noSoy = has(avoid, "soy");
  const noEggs = vegan || diet === "vegetarian" || has(avoid, "eggs");
  switch (foodId) {
    case "chicken":
      return meatSwap(diet, avoid);
    case "fish":
      return diet === "nonveg" || diet === "pescatarian" ? "fish" : meatSwap(diet, avoid);
    case "egg":
      return noEggs ? (noSoy ? (noDairy ? "chickpeas" : "paneer") : "tofu") : "egg";
    case "paneer":
      return noDairy ? (noSoy ? "chickpeas" : "tofu") : "paneer";
    case "tofu":
      return noSoy ? (noDairy ? "chickpeas" : "paneer") : "tofu";
    case "soya":
      return noSoy ? "lentils" : "soya";
    case "curd":
    case "greek-yogurt":
      return noDairy ? "plant-yogurt" : foodId;
    case "skim-milk":
      return noDairy ? (noSoy ? "oat-milk" : "soy-milk") : foodId;
    case "roti":
      return has(avoid, "gluten") ? "jowar-roti" : "roti";
    case "almonds":
      return has(avoid, "nuts") ? "pumpkin-seeds" : "almonds";
    default:
      return foodId;
  }
}

const PROTEIN_FOODS = new Set(["chicken", "fish", "tofu", "paneer", "chickpeas", "lentils", "soya", "egg"]);

/** Grams of the new food: matched on protein for protein foods (max 1.6×), else on calories. */
function swapGrams(from: string, to: string, grams: number): number {
  const a = foodById[from].per100;
  const b = foodById[to].per100;
  if (PROTEIN_FOODS.has(from) && PROTEIN_FOODS.has(to)) return Math.min(grams * 1.6, (grams * a.protein) / b.protein);
  if (from === "almonds" || from === "roti") return (grams * a.kcal) / b.kcal;
  return grams;
}

const rename = (text: string, from: string, to: string) => {
  if (from === to || !NAME[from] || !NAME[to]) return text;
  const re = new RegExp(`\\b${NAME[from]}\\b`, "gi");
  return text.replace(re, (m) => (m[0] === m[0].toUpperCase() ? NAME[to] : NAME[to].toLowerCase()));
};

const FISH_DONE = "until it flakes easily (145°F/63°C inside)";

/** One meal, adapted to the diet and foods to avoid. */
export function personalizeMeal(meal: Meal, prefs: PlanPrefs): Meal {
  let name = meal.name;
  let prep = meal.prep;
  const merged = new Map<string, number>();
  const swapped: string[] = [];
  for (const it of meal.items) {
    const to = swapFood(it.foodId, prefs.diet, prefs.avoid);
    const grams = to === it.foodId ? it.grams : swapGrams(it.foodId, to, it.grams);
    merged.set(to, (merged.get(to) ?? 0) + grams);
    if (to !== it.foodId) {
      swapped.push(`${foodById[it.foodId].name} → ${foodById[to].name}`);
      name = rename(name, it.foodId, to);
      prep = prep.map((p) => {
        let t = rename(p, it.foodId, to);
        if (to === "fish") t = t.replace(/until 165°F\/74°C inside/g, FISH_DONE).replace(/18–22 min/g, "12–15 min");
        return t;
      });
    }
  }
  if (!swapped.length) return meal;
  const items: MealItem[] = [...merged].map(([foodId, grams]) => ({ foodId, grams: Math.round(grams) }));
  return {
    ...meal,
    name,
    prep,
    items,
    substitutions: [`Adapted for you: ${swapped.join("; ")}.`, ...(meal.substitutions ?? []).filter((s) => !mentionsExcluded(s, prefs))],
  };
}

/** Breakfast for a weekday (0 = Sunday). */
export function breakfastFor(day: number, prefs?: PlanPrefs): Meal {
  if (!prefs) return BREAKFAST;
  const eggsOk = swapFood("egg", prefs.diet, prefs.avoid) === "egg";
  const order = [BREAKFAST, eggsOk ? EGG_BREAKFAST : CHILLA_BREAKFAST, BREAKFAST, CHILLA_BREAKFAST, BREAKFAST, eggsOk ? EGG_BREAKFAST : CHILLA_BREAKFAST, CHILLA_BREAKFAST];
  return order[day];
}

const FIXED = new Set(["cinnamon", "vanilla"]);

/** Scale a day's portions so the planned total matches the calorie target (within 70–160 %). */
export function scaleItems(items: MealItem[], factor: number): MealItem[] {
  if (Math.abs(factor - 1) < 0.03) return items;
  return items.map((it) => {
    if (FIXED.has(it.foodId)) return it;
    const g = it.grams * factor;
    const f = foodById[it.foodId];
    const step = f?.unit.grams === 50 && it.foodId === "egg" ? 50 : g >= 40 ? 5 : 1;
    return { ...it, grams: Math.max(step, Math.round(g / step) * step) };
  });
}

export const clampFactor = (f: number) => Math.min(1.6, Math.max(0.7, f));

/** Weekly prep list in the person's foods (chicken → their protein, etc.). */
export function personalPrepTasks<T extends { id: string; task: string }>(tasks: T[], prefs?: PlanPrefs): T[] {
  if (!prefs) return tasks;
  const protein = meatSwap(prefs.diet, prefs.avoid);
  const nuts = swapFood("almonds", prefs.diet, prefs.avoid);
  const soy = swapFood("soya", prefs.diet, prefs.avoid);
  return tasks
    .filter((t) => prefs.snacks || t.id !== "snacks")
    .map((t) => {
      let task = rename(t.task, "chicken", protein);
      if (protein !== "chicken") task = task.replace(/Marinate and bake (\w+)/i, (_m, p) => `Prep ${p.toLowerCase()}`).replace(/ \(≈420 g cooked\)/, "");
      if (protein === "fish") task = task.replace(/\(eat within 3–4 days\)/, "(eat within 2 days, or cook fresh)");
      if (nuts !== "almonds") task = task.replace(/almonds \(10 per bag\)/i, "pumpkin seeds (1 tbsp per bag)");
      if (soy !== "soya") task = task.replace(/roast soya chunks/i, "roast chickpeas");
      return { ...t, task };
    });
}

/** Swap guide without foods this person doesn't eat. */
export function personalSubstitutions(guide: { from: string; options: string }[], prefs?: PlanPrefs) {
  if (!prefs) return guide;
  const protein = meatSwap(prefs.diet, prefs.avoid);
  return guide
    .map((g) => {
      const from = rename(g.from, "chicken", protein).replace(/\(~46 g protein\)/, protein === "chicken" ? "(~46 g protein)" : "");
      const options = g.options
        .split(/, or |, /)
        .filter((o) => !mentionsExcluded(o, prefs) && !new RegExp(NAME[protein] ?? "^$", "i").test(o))
        .join(", or ");
      return { from: from.trim(), options };
    })
    .filter((g) => g.options && !mentionsExcluded(g.from, prefs));
}
