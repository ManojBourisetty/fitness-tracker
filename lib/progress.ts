import { activeAdjustment, effectiveStepGoal } from "@/lib/adjustment";
import { FIELD_BY_KEY } from "@/lib/data/baseline";
import { fmtWDelta, unitsOf } from "@/lib/units";
import { addDays, daysBetween, startOfWeek, weekDates } from "@/lib/date";
import { mealContext, mealMacros, plannedMeals } from "@/lib/nutrition";
import { templateForDate } from "@/lib/schedule";
import type { AppData } from "@/lib/store";
import type { HabitKey, InBodyScan, IsoDate } from "@/lib/types";

export const HABITS: { key: HabitKey; label: string; hint: string }[] = [
  { key: "workout", label: "Workout done", hint: "Auto-checks when today's workout is marked complete" },
  { key: "cardio", label: "Cardio / walk done", hint: "Treadmill, bike or a brisk walk" },
  { key: "meals", label: "Meals followed", hint: "Auto-checks when all 5 meals are marked eaten" },
  { key: "protein", label: "Protein target", hint: "Roughly hit today's protein target" },
  { key: "fiber", label: "Fiber target", hint: "Vegetables, legumes, whole grains" },
  { key: "water", label: "Water goal", hint: "Auto-checks when you log your water goal" },
  { key: "sleep", label: "Sleep 7–8 h", hint: "Bed ~11:30 pm, up ~7:30 am" },
  { key: "steps", label: "Step goal", hint: "Auto-checks when logged steps reach your goal" },
  { key: "weight", label: "Weighed in", hint: "Auto-checks when you log a weight today" },
  { key: "waist", label: "Waist measured", hint: "Once a week is enough" },
];

/** Habits that don't apply on a given day (so they don't count against you). */
function applicable(data: AppData, date: IsoDate): HabitKey[] {
  const { template } = templateForDate(date, data.scheduleOverrides, data.profile.prefs);
  return HABITS.map((h) => h.key).filter((k) => {
    if (k === "workout") return template.kind === "strength";
    if (k === "cardio") return template.kind === "cardio" || template.kind === "recovery";
    if (k === "waist") return false; // weekly — shown but never required daily
    if (k === "weight") return false; // optional daily
    return true;
  });
}

export function autoChecks(data: AppData, date: IsoDate): Partial<Record<HabitKey, boolean>> {
  const h = data.habits[date];
  const log = data.workoutLogs[date];
  const eaten = data.mealsEaten[date] ?? {};
  const { template } = templateForDate(date, data.scheduleOverrides, data.profile.prefs);
  const m = data.measurements.filter((x) => x.date === date);
  return {
    workout: template.kind === "strength" && log?.status === "completed",
    cardio: (template.kind === "cardio" || template.kind === "recovery") && log?.status === "completed",
    meals: ["breakfast", "lunch", "dinner", "snack1", "snack2"].every((s) => eaten[s as keyof typeof eaten]),
    water: (h?.waterMl ?? 0) >= data.settings.waterGoalMl,
    steps: (h?.steps ?? 0) >= effectiveStepGoal(data.settings, data.planAdjustments, date),
    sleep: (h?.sleepHours ?? 0) >= 7,
    weight: m.some((x) => x.weightLb != null),
    waist: m.some((x) => x.waistIn != null),
  };
}

export function habitState(data: AppData, date: IsoDate) {
  const auto = autoChecks(data, date);
  const manual = data.habits[date]?.checks ?? {};
  const req = applicable(data, date);
  const checked = (k: HabitKey) => Boolean(manual[k] || auto[k]);
  const done = req.filter(checked).length;
  return { auto, manual, required: req, checked, pct: req.length ? Math.round((done / req.length) * 100) : 0 };
}

export function weekSummary(data: AppData, anyDateInWeek: IsoDate, today: IsoDate) {
  const days = weekDates(startOfWeek(anyDateInWeek)).filter((d) => d <= today && d >= data.profile.programStart);
  const pcts = days.map((d) => habitState(data, d).pct);
  const planned = days.filter((d) => {
    const k = templateForDate(d, data.scheduleOverrides, data.profile.prefs).template.kind;
    return (k === "strength" || k === "cardio") && data.workoutLogs[d]?.status !== "rescheduled";
  });
  const completed = planned.filter((d) => data.workoutLogs[d]?.status === "completed").length;
  const skipped = planned.filter((d) => data.workoutLogs[d]?.status === "skipped").length;
  const habitAvg = pcts.length ? Math.round(pcts.reduce((a, b) => a + b, 0) / pcts.length) : 0;
  const workoutPct = planned.length ? Math.round((completed / planned.length) * 100) : 0;
  return {
    days,
    habitAvg,
    planned: planned.length,
    completed,
    skipped,
    workoutPct,
    score: days.length ? Math.round(habitAvg * 0.5 + workoutPct * 0.5) : 0,
  };
}

/* ------------------------------ series ------------------------------ */

export type Point = { date: IsoDate; value: number; kind: "original-scan" | "scan" | "measured" | "lab"; label?: string };

export function weightSeries(data: AppData): Point[] {
  const pts: Point[] = [];
  for (const sc of data.scans) {
    const w = sc.values.weight?.value;
    if (w != null) pts.push({ date: sc.date, value: w, kind: sc.isOriginal ? "original-scan" : "scan", label: sc.isOriginal ? "Original InBody scan" : "InBody scan" });
  }
  for (const m of data.measurements) if (m.weightLb != null) pts.push({ date: m.date, value: m.weightLb, kind: "measured", label: "Scale" });
  return pts.sort((a, b) => a.date.localeCompare(b.date));
}

export function waistSeries(data: AppData): Point[] {
  return data.measurements.filter((m) => m.waistIn != null).map((m) => ({ date: m.date, value: m.waistIn!, kind: "measured" as const, label: "Tape measure" }));
}

/** Tape-measure series for any site (waist uses the dedicated waistIn field). Inches. */
export function siteSeries(data: AppData, key: string): Point[] {
  if (key === "waist") return waistSeries(data);
  return data.measurements
    .filter((m) => m.sites?.[key as keyof NonNullable<typeof m.sites>] != null)
    .map((m) => ({ date: m.date, value: m.sites![key as keyof NonNullable<typeof m.sites>]!, kind: "measured" as const, label: "Tape measure" }));
}

export function scanSeries(data: AppData, key: string): Point[] {
  return data.scans
    .filter((s) => s.values[key]?.value != null)
    .map((s) => ({ date: s.date, value: s.values[key].value!, kind: s.isOriginal ? ("original-scan" as const) : ("scan" as const), label: s.isOriginal ? "Original InBody scan" : "InBody scan" }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

export function trigSeries(data: AppData): Point[] {
  return data.labs
    .filter((l) => l.triglycerides != null)
    .map((l) => ({ date: l.date, value: l.triglycerides!, kind: "lab" as const, label: l.datePrecision === "month" ? "Lab (month only)" : l.fasting ? "Lab, fasting" : "Lab" }));
}

/** The baseline InBody scan, if any (new accounts may never add one). */
export function originalScan(data: AppData): InBodyScan | undefined {
  return data.scans.find((s) => s.isOriginal) ?? [...data.scans].sort((a, b) => a.date.localeCompare(b.date))[0];
}

export function latestScan(data: AppData): InBodyScan | undefined {
  return [...data.scans].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))[0];
}

export function currentWeight(data: AppData): { value: number; date: IsoDate; kind: Point["kind"] } | null {
  const s = weightSeries(data);
  return s.length ? s[s.length - 1] : null;
}

/** Weight at the start of the program: from setup, else the baseline scan, else the first weigh-in. */
export function startWeight(data: AppData): number {
  return data.profile.prefs?.startWeightLb ?? originalScan(data)?.values.weight?.value ?? weightSeries(data)[0]?.value ?? 0;
}

/** Where the start weight came from, for labels. */
export function startWeightSource(data: AppData): { label: string; date?: IsoDate } {
  if (data.profile.prefs) return { label: "at setup", date: data.profile.prefs.completedAt.slice(0, 10) };
  const s = originalScan(data);
  if (s) return { label: "scan", date: s.date };
  return { label: "first weigh-in", date: weightSeries(data)[0]?.date };
}

/** Top-set weight per completed session of an exercise. */
export function strengthSeries(data: AppData, exerciseId: string): { date: IsoDate; value: number }[] {
  return Object.values(data.workoutLogs)
    .filter((w) => w.status === "completed" && w.exercises[exerciseId])
    .map((w) => {
      const ws = w.exercises[exerciseId].sets.filter((s) => s.done && s.weight != null).map((s) => s.weight!);
      return { date: w.date, value: ws.length ? Math.max(...ws) : NaN };
    })
    .filter((p) => !Number.isNaN(p.value))
    .sort((a, b) => a.date.localeCompare(b.date));
}

export function consistencySeries(data: AppData, today: IsoDate) {
  const out: { week: IsoDate; workouts: number; planned: number; habits: number }[] = [];
  let w = startOfWeek(data.profile.programStart);
  while (w <= today) {
    const s = weekSummary(data, w, today);
    if (s.days.length) out.push({ week: w, workouts: s.completed, planned: s.planned, habits: s.habitAvg });
    w = addDays(w, 7);
  }
  return out;
}

export function fieldLabel(key: string) {
  return FIELD_BY_KEY[key]?.label ?? key;
}

/* --------------------------- weekly review --------------------------- */

export type Review = { title: string; stats: { label: string; value: string }[]; observations: string[]; suggestions: string[] };

export function weeklyReview(data: AppData, weekStart: IsoDate, today: IsoDate): Review {
  const s = weekSummary(data, weekStart, today);
  const end = addDays(weekStart, 6);
  const weights = data.measurements.filter((m) => m.weightLb != null);
  const inWeek = weights.filter((m) => m.date >= weekStart && m.date <= end);
  const prev = weights.filter((m) => m.date >= addDays(weekStart, -7) && m.date < weekStart);
  const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
  const habits = s.days.map((d) => data.habits[d]).filter(Boolean);
  const avgOf = (k: "energy" | "hunger" | "soreness" | "difficulty") => {
    const xs = habits.map((h) => h![k]).filter((x): x is number => typeof x === "number");
    return xs.length ? avg(xs) : null;
  };
  const energy = avgOf("energy");
  const hunger = avgOf("hunger");
  const stepsXs = habits.map((h) => h!.steps).filter((x): x is number => typeof x === "number");
  const plannedKcal = s.days.length ? Math.round(avg(s.days.map((d) => plannedMeals(d, data.mealOverrides, activeAdjustment(data.planAdjustments, d)?.calorieDelta ?? 0, mealContext(data)).reduce((a, p) => a + mealMacros(p.items).kcal, 0)))) : 0;

  const stats = [
    { label: "Workouts", value: `${s.completed} of ${s.planned} planned` },
    { label: "Daily checklist (avg)", value: `${s.habitAvg}%` },
    { label: "Consistency score", value: `${s.score}%` },
  ];
  if (stepsXs.length) stats.push({ label: "Avg steps (logged days)", value: Math.round(avg(stepsXs)).toLocaleString() });

  const obs: string[] = [];
  const sug: string[] = [];
  let weeklyChange: number | null = null;
  if (inWeek.length && prev.length) {
    weeklyChange = avg(inWeek.map((m) => m.weightLb!)) - avg(prev.map((m) => m.weightLb!));
    stats.push({ label: "Avg weight vs last week", value: fmtWDelta(weeklyChange, unitsOf(data.settings)) });
  } else {
    obs.push("Not enough weigh-ins to compare with last week (log at least one weight in each week).");
  }

  if (s.days.length === 0) {
    return { title: "No data for this week yet", stats, observations: ["This week is before your program start date or hasn't started."], suggestions: [] };
  }

  if (s.planned > 0 && s.workoutPct < 60) {
    obs.push(`You completed ${s.completed} of ${s.planned} planned workouts.`);
    sug.push("Keep the same plan next week — don't add extra sessions to make up. Aim to complete one more workout than this week.");
    sug.push("If time is the barrier, a shorter session (first 3 exercises only) still counts.");
  } else if (s.planned > 0) {
    obs.push(`Great consistency: ${s.completed} of ${s.planned} planned workouts completed.`);
  }

  // Training-load, weight-trend and hunger changes are handled by the weekly check-in (lib/adapt.ts).
  if (energy != null && energy <= 2) sug.push("Energy was low. Check sleep and that you're eating all planned meals; mention persistent fatigue to your doctor.");
  if (hunger != null && hunger >= 4) sug.push("Hunger was high. Fill up on vegetables/salad first at lunch and dinner; the check-in can add a little more grain if it continues.");
  if (s.habitAvg < 50) sug.push("Pick the 2–3 checklist items that matter most (workout, meals, sleep) and focus only on those next week.");
  if (!sug.length) sug.push("Keep doing what you're doing.");

  if (plannedKcal) obs.push(`The meal plan for these days averages ≈ ${plannedKcal.toLocaleString()} kcal (estimate). Your target is ${data.targets.calories.toLocaleString()} kcal.`);

  const lastLab = data.labs.filter((l) => l.triglycerides != null).sort((a, b) => b.date.localeCompare(a.date))[0];
  if (!lastLab || daysBetween(lastLab.date, today) > 90) sug.push("Reminder: get an updated fasting lipid panel and review it with your doctor.");

  return { title: `Week of ${weekStart}`, stats, observations: obs, suggestions: sug };
}
