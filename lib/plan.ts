/**
 * Turns the setup answers into a personal plan: calorie and macro targets,
 * water and step goals, and a six-month weight range. Methods follow common
 * practice in evidence-based apps (MacroFactor, MyFitnessPal, Noom):
 *
 *  - BMR: Mifflin-St Jeor (the most accurate everyday equation for adults).
 *  - Maintenance: BMR × daily-activity factor + the planned workouts.
 *  - Weight loss at a % of body weight per week (0.25 / 0.5 / 0.75 %), with
 *    the deficit capped at 25 % of maintenance and 1,000 kcal/day, and never
 *    below a minimum intake (1,500 kcal men, 1,200 kcal women).
 *  - Protein 1.6 g/kg (1.8 when building muscle) of the goal weight when
 *    losing, so larger bodies don't get excessive targets; fat ~28 % of
 *    calories; carbs the rest; fiber 14 g per 1,000 kcal.
 *
 * These are starting estimates. The weekly check-in adjusts the plan from
 * real weigh-ins, and the targets stay editable in Profile.
 */
import { addMonths } from "@/lib/date";
import { CM_PER_IN, LB_PER_KG } from "@/lib/units";
import type { ActivityLevel, Avoid, Diet, Experience, GoalType, HealthFlag, Limitation, NutritionTargets, Pace, PlanPrefs, Profile, Settings, Sex, TrainingLocation } from "@/lib/types";

/* ------------------------------- labels ------------------------------- */

export const GOAL_LABEL: Record<GoalType, string> = { lose: "Lose fat", maintain: "Maintain & tone", gain: "Build muscle" };
export const PACE_LABEL: Record<Pace, string> = { relaxed: "Relaxed", steady: "Steady (recommended)", faster: "Faster" };
export const ACTIVITY_LABEL: Record<ActivityLevel, { label: string; hint: string }> = {
  sedentary: { label: "Mostly sitting", hint: "Desk job, under ~5,000 steps a day" },
  light: { label: "Lightly active", hint: "Some walking, 5,000–7,500 steps" },
  moderate: { label: "Active", hint: "On your feet a lot, 7,500–10,000 steps" },
  active: { label: "Very active", hint: "Physical job or 10,000+ steps" },
};
export const EXPERIENCE_LABEL: Record<Experience, { label: string; hint: string }> = {
  beginner: { label: "New to strength training", hint: "Never or not in the last year" },
  intermediate: { label: "Some experience", hint: "Trained regularly for a few months" },
  advanced: { label: "Experienced", hint: "A year or more of consistent training" },
};
export const LOCATION_LABEL: Record<TrainingLocation, { label: string; hint: string }> = {
  gym: { label: "Gym", hint: "Machines, cables and dumbbells" },
  home: { label: "Home with dumbbells", hint: "A pair of dumbbells, a chair or bench" },
  bodyweight: { label: "No equipment", hint: "Bodyweight only, anywhere" },
};
export const DIET_LABEL: Record<Diet, { label: string; hint: string }> = {
  nonveg: { label: "Everything", hint: "Meat, fish, eggs, dairy, plants" },
  pescatarian: { label: "Pescatarian", hint: "Fish, eggs and dairy; no meat" },
  eggetarian: { label: "Eggetarian", hint: "Vegetarian plus eggs" },
  vegetarian: { label: "Vegetarian", hint: "Dairy, no meat, fish or eggs" },
  vegan: { label: "Vegan", hint: "Plants only" },
};
export const AVOID_LABEL: Record<Avoid, string> = { dairy: "Dairy / lactose", gluten: "Gluten (wheat)", nuts: "Nuts", soy: "Soy", eggs: "Eggs" };
export const LIMITATION_LABEL: Record<Limitation, string> = { knees: "Knees", lowerBack: "Lower back", shoulders: "Shoulders" };
export const HEALTH_LABEL: Record<HealthFlag, string> = {
  heart: "A heart condition or high blood pressure diagnosed by a doctor",
  chestPain: "Chest pain at rest or during activity",
  dizziness: "Dizziness or fainting in the last year",
  bloodPressure: "Very high blood pressure (or unsure, and never checked)",
  diabetes: "Diabetes or another metabolic condition",
  pregnant: "Pregnant or gave birth in the last 6 months",
  jointOrBone: "A bone, joint or muscle problem that activity could make worse",
  medication: "Taking prescribed medicine for a chronic condition",
};

/* ----------------------------- calculation ----------------------------- */

const ACTIVITY_FACTOR: Record<ActivityLevel, number> = { sedentary: 1.2, light: 1.375, moderate: 1.55, active: 1.725 };
const LOSS_PCT: Record<Pace, number> = { relaxed: 0.25, steady: 0.5, faster: 0.75 };
const GAIN_KCAL: Record<Pace, number> = { relaxed: 150, steady: 250, faster: 350 };
const STEPS: Record<ActivityLevel, number> = { sedentary: 6000, light: 7000, moderate: 8000, active: 10000 };

export const minCalories = (sex: Sex) => (sex === "male" ? 1500 : sex === "female" ? 1200 : 1350);

const round = (n: number, step: number) => Math.round(n / step) * step;

export type Body = { sex: Sex; age: number; heightIn: number; weightLb: number };

export function bmr({ sex, age, heightIn, weightLb }: Body): number {
  const kg = weightLb / LB_PER_KG;
  const cm = heightIn * CM_PER_IN;
  const s = sex === "male" ? 5 : sex === "female" ? -161 : -78;
  return 10 * kg + 6.25 * cm - 5 * age + s;
}

export const bmi = (weightLb: number, heightIn: number) => (weightLb / LB_PER_KG) / (heightIn * CM_PER_IN / 100) ** 2;

export type PlanResult = {
  bmr: number;
  maintenance: number;
  calories: number;
  /** Positive = deficit. */
  deficit: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  addedSugarMax: number;
  waterMl: number;
  steps: number;
  /** Expected change per week (lb, negative = loss). */
  weeklyChangeLb: number;
  /** Weeks to reach the target at this pace (null when maintaining). */
  weeksToTarget: number | null;
  /** Six-month range for the progress screens (lb). */
  sixMonthLow: number;
  sixMonthHigh: number;
  /** Notes worth showing the user (floors hit, very fast pace…). */
  notes: string[];
};

export function calculatePlan(body: Body, p: Pick<PlanPrefs, "goal" | "pace" | "targetWeightLb" | "activity" | "daysPerWeek" | "sessionMinutes">): PlanResult {
  const notes: string[] = [];
  const kg = body.weightLb / LB_PER_KG;
  const base = bmr(body);
  // Workouts: ~5 kcal/min of moderate training, averaged over the week.
  const exercise = (p.daysPerWeek * p.sessionMinutes * 5) / 7;
  const maintenance = base * ACTIVITY_FACTOR[p.activity] + exercise;

  let calories = maintenance;
  let weeklyChangeLb = 0;
  if (p.goal === "lose") {
    const pct = LOSS_PCT[p.pace];
    let deficit = ((pct / 100) * kg * 7700) / 7;
    const cap = Math.min(maintenance * 0.25, 1000);
    if (deficit > cap) {
      deficit = cap;
      notes.push("Your deficit is capped at 25% of maintenance (max 1,000 kcal/day) to protect muscle and energy.");
    }
    calories = maintenance - deficit;
  } else if (p.goal === "gain") {
    calories = maintenance + GAIN_KCAL[p.pace];
  }
  const floor = minCalories(body.sex);
  if (calories < floor) {
    calories = floor;
    notes.push(`Calories are set to the ${floor.toLocaleString()} kcal minimum; the extra comes from activity, not eating less.`);
  }
  calories = round(calories, 50);
  const deficit = Math.round(maintenance - calories);
  weeklyChangeLb = (-deficit * 7) / 7700 * LB_PER_KG;

  // Protein reference weight: the goal weight when losing (never below BMI 22 for the height), else current.
  const minRef = 22 * (body.heightIn * CM_PER_IN / 100) ** 2 * LB_PER_KG;
  const refLb = p.goal === "lose" ? Math.min(body.weightLb, Math.max(p.targetWeightLb, minRef)) : body.weightLb;
  const refKg = refLb / LB_PER_KG;
  const protein = round(refKg * (p.goal === "gain" ? 1.8 : 1.6), 5);
  const fat = round(Math.max((calories * 0.28) / 9, refKg * 0.6), 5);
  const carbs = round(Math.max(100, (calories - protein * 4 - fat * 9) / 4), 5);
  const fiber = Math.min(38, Math.max(25, Math.round((calories / 1000) * 14)));
  const waterMl = Math.min(4000, Math.max(2000, round(kg * 35, 250)));
  const steps = STEPS[p.activity];

  // Timeline.
  let weeksToTarget: number | null = null;
  let sixMonthLow: number;
  let sixMonthHigh: number;
  if (p.goal === "lose" && p.targetWeightLb < body.weightLb && weeklyChangeLb < 0) {
    const rate = -weeklyChangeLb / body.weightLb; // fraction per week at the start
    weeksToTarget = Math.ceil(Math.log(p.targetWeightLb / body.weightLb) / Math.log(1 - rate));
    const after26 = body.weightLb * (1 - rate) ** 26;
    sixMonthHigh = Math.max(p.targetWeightLb, after26);
    sixMonthLow = sixMonthHigh - 3 * LB_PER_KG;
    if (weeksToTarget > 26) notes.push(`At this pace your target takes about ${Math.round(weeksToTarget / 4.345)} months. The six-month plan aims for the first part of it.`);
  } else if (p.goal === "gain") {
    const gain = Math.min(26 * 0.0025 * body.weightLb, Math.max(0, p.targetWeightLb - body.weightLb) || 26 * 0.0025 * body.weightLb);
    sixMonthLow = body.weightLb + gain * 0.5;
    sixMonthHigh = body.weightLb + gain;
    weeksToTarget = p.targetWeightLb > body.weightLb ? Math.ceil((p.targetWeightLb - body.weightLb) / (0.0025 * body.weightLb)) : null;
  } else {
    sixMonthLow = body.weightLb - 1.5 * LB_PER_KG;
    sixMonthHigh = body.weightLb + 1.5 * LB_PER_KG;
  }

  return { bmr: Math.round(base), maintenance: Math.round(maintenance), calories, deficit, protein, carbs, fat, fiber, addedSugarMax: 25, waterMl, steps, weeklyChangeLb, weeksToTarget, sixMonthLow, sixMonthHigh, notes };
}

/** Everything the wizard writes when you finish (or update) your setup. */
export function applyPlan(
  body: Body & { name: string },
  prefs: PlanPrefs,
  today: string,
  keepStart?: string
): { profile: Partial<Profile>; targets: NutritionTargets; settings: Partial<Settings>; plan: PlanResult } {
  const plan = calculatePlan(body, prefs);
  const kg = (lb: number) => Math.round(lb / LB_PER_KG);
  const mainGoal =
    prefs.goal === "lose"
      ? `Reach ${kg(prefs.targetWeightLb)} kg (${Math.round(prefs.targetWeightLb)} lb): lose fat while keeping muscle and getting stronger.`
      : prefs.goal === "gain"
        ? `Build muscle and strength${prefs.targetWeightLb > body.weightLb ? `, toward ${kg(prefs.targetWeightLb)} kg (${Math.round(prefs.targetWeightLb)} lb)` : ""}.`
        : "Keep my weight steady while getting fitter and stronger.";
  const needsClearance = prefs.health.length > 0;
  return {
    plan,
    profile: {
      name: body.name,
      sex: body.sex,
      age: body.age,
      heightIn: body.heightIn,
      activity: ACTIVITY_LABEL[prefs.activity].label,
      mainGoal,
      programStart: keepStart ?? today,
      goalWeightLow: plan.sixMonthLow,
      goalWeightHigh: plan.sixMonthHigh,
      longTermGoalWeight: prefs.targetWeightLb,
      onboarded: true,
      prefs,
    },
    targets: {
      calories: plan.calories,
      protein: plan.protein,
      carbs: plan.carbs,
      fat: plan.fat,
      fiber: plan.fiber,
      addedSugarMax: plan.addedSugarMax,
      source: `Calculated from your setup (${fmtDate(today)}): Mifflin-St Jeor BMR ${plan.bmr.toLocaleString()} kcal, maintenance ≈ ${plan.maintenance.toLocaleString()} kcal. Review with your doctor or dietitian.`,
      reviewedByClinician: false,
    },
    settings: {
      waterGoalMl: plan.waterMl,
      stepGoal: plan.steps,
      setProgression: prefs.experience === "beginner" ? "auto" : "three",
      ...(needsClearance ? { medicalClearance: false } : {}),
    },
  };
}

const fmtDate = (iso: string) => new Date(iso + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

/** End of the six-month program. */
export const programEndFrom = (start: string) => addMonths(start, 6);
