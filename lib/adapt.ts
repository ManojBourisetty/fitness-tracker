/**
 * Weekly adaptive plan.
 *
 * Looks at one week of data (weigh-ins, waist, the newest InBody scan, the
 * newest lab result, workout completion, difficulty, soreness, hunger) and
 * proposes small, capped changes for the following week. Nothing changes until
 * the user taps "Apply"; every change lists the reason it was made.
 *
 * Guard rails (deliberately conservative — this is not medical advice):
 * - cardio changes in 5-minute steps, total -10 … +10 min vs the base program
 * - step goal changes in 1,000-step steps, total 0 … +3,000
 * - meal changes in ~100–150 kcal steps, total -150 … +250 kcal/day, and the
 *   planned day never drops below the 1,800 kcal floor
 * - strength: progress / hold (no weight increases, 2 sets) / deload (-10%, 2 sets)
 * - never adds sessions or make-up workouts
 */
import { activeAdjustment } from "@/lib/adjustment";
import { addDays, daysBetween, fmt } from "@/lib/date";
import { fmtL, fmtLDelta, fmtW, fmtWDelta, unitsOf } from "@/lib/units";
import { mealContext, mealMacros, plannedMeals } from "@/lib/nutrition";
import { startWeight, weekSummary, weightSeries } from "@/lib/progress";
import { neededPerWeek, onTrackWeight } from "@/lib/goal";
import { minCalories } from "@/lib/plan";
import type { AppData } from "@/lib/store";
import type { InBodyScan, IsoDate, PlanAdjustment, StrengthMode } from "@/lib/types";

export const LIMITS = {
  cardioMin: -10,
  cardioMax: 10,
  stepsMax: 3000,
  kcalMin: -150,
  kcalMax: 250,
  kcalFloor: 1800,
};

export type Proposal = Pick<PlanAdjustment, "cardioDeltaMin" | "strengthMode" | "stepGoalDelta" | "calorieDelta">;

export const BASE: Proposal = { cardioDeltaMin: 0, strengthMode: "progress", stepGoalDelta: 0, calorieDelta: 0 };

export type Metric = { label: string; value: string; detail?: string; tone?: "good" | "warn" | "neutral" };

export type WeekAnalysis = {
  weekStart: IsoDate;
  weekEnd: IsoDate;
  effectiveFrom: IsoDate;
  metrics: Metric[];
  /** Plan changes (each one is reflected in `proposal`). */
  changes: string[];
  /** Observations that don't change the plan. */
  notes: string[];
  current: Proposal;
  proposal: Proposal;
  changed: boolean;
  enoughData: boolean;
};

export const STRENGTH_LABEL: Record<StrengthMode, string> = {
  progress: "Normal progression",
  hold: "Hold weights, 2 sets",
  deload: "Lighter week (−10%, 2 sets)",
};

export function describe(p: Proposal): string[] {
  const out: string[] = [];
  if (p.cardioDeltaMin) out.push(`Cardio ${p.cardioDeltaMin > 0 ? "+" : ""}${p.cardioDeltaMin} min`);
  if (p.strengthMode !== "progress") out.push(STRENGTH_LABEL[p.strengthMode]);
  if (p.stepGoalDelta) out.push(`Steps +${p.stepGoalDelta.toLocaleString()}`);
  if (p.calorieDelta) out.push(`Meals ${p.calorieDelta > 0 ? "+" : ""}${p.calorieDelta} kcal/day`);
  return out.length ? out : ["Base program"];
}

const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const signed = (n: number, d = 1) => `${n > 0 ? "+" : ""}${n.toFixed(d)}`;

function weekAvgWeight(data: AppData, start: IsoDate): number | null {
  const end = addDays(start, 6);
  const xs = weightSeries(data)
    .filter((p) => p.date >= start && p.date <= end)
    .map((p) => p.value);
  return xs.length ? avg(xs) : null;
}

function scansUpTo(data: AppData, end: IsoDate): InBodyScan[] {
  return data.scans.filter((s) => s.date <= end).sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt));
}

const sv = (s: InBodyScan | undefined, k: string) => s?.values[k]?.value ?? null;

export function analyzeWeek(data: AppData, weekStart: IsoDate, today: IsoDate): WeekAnalysis {
  const weekEnd = addDays(weekStart, 6);
  const effectiveFrom = addDays(weekStart, 7);
  const cur = activeAdjustment(data.planAdjustments, weekEnd);
  const current: Proposal = cur ? { cardioDeltaMin: cur.cardioDeltaMin, strengthMode: cur.strengthMode, stepGoalDelta: cur.stepGoalDelta, calorieDelta: cur.calorieDelta ?? 0 } : BASE;
  const p: Proposal = { ...current, strengthMode: "progress" };
  const u = unitsOf(data.settings);
  const metrics: Metric[] = [];
  const changes: string[] = [];
  const notes: string[] = [];

  const s = weekSummary(data, weekStart, today);
  const days = s.days;
  const habits = days.map((d) => data.habits[d]).filter(Boolean);
  const avgOf = (k: "energy" | "hunger" | "soreness" | "difficulty") => {
    const xs = habits.map((h) => h![k]).filter((x): x is number => typeof x === "number");
    return xs.length ? avg(xs) : null;
  };
  const difficulty = avgOf("difficulty");
  const soreness = avgOf("soreness");
  const hunger = avgOf("hunger");
  const energy = avgOf("energy");

  // Exercise ratings from this week's logs.
  let hard = 0;
  let easy = 0;
  for (const d of days) {
    const w = data.workoutLogs[d];
    if (w?.status !== "completed") continue;
    for (const e of Object.values(w.exercises)) {
      if (e.difficulty === "hard") hard++;
      if (e.difficulty === "easy") easy++;
    }
  }

  /* ----------------------------- metrics ----------------------------- */
  if (s.planned) metrics.push({ label: "Workouts", value: `${s.completed}/${s.planned}`, detail: `${s.workoutPct}% done`, tone: s.workoutPct >= 75 ? "good" : s.workoutPct < 60 ? "warn" : "neutral" });

  const w0 = weekAvgWeight(data, weekStart);
  const w1 = weekAvgWeight(data, addDays(weekStart, -7));
  const w2 = weekAvgWeight(data, addDays(weekStart, -14));
  const weekly = w0 != null && w1 != null ? w0 - w1 : null;
  const prevWeekly = w1 != null && w2 != null ? w1 - w2 : null;
  const twoWeek = w0 != null && w2 != null ? w0 - w2 : null;
  if (w0 != null)
    metrics.push({
      label: "Avg weight",
      value: fmtW(w0, u),
      detail: weekly != null ? `${fmtWDelta(weekly, u)} vs last week` : "No weigh-in last week to compare",
      tone: weekly == null ? "neutral" : weekly < 0 ? "good" : "neutral",
    });

  // Pace toward the six-month goal (top of the goal range, e.g. under 100 kg).
  const prof = data.profile;
  const goal = prof.prefs?.goal ?? "lose";
  let behindPace = false;
  let pacePct = 0;
  if (goal === "maintain" && w0 != null && prof.goalWeightHigh > 0) {
    const inRange = w0 >= prof.goalWeightLow - 2 && w0 <= prof.goalWeightHigh + 2;
    metrics.push({ label: "Goal range", value: inRange ? "In range" : w0 > prof.goalWeightHigh ? "Above range" : "Below range", detail: `${fmtW(prof.goalWeightLow, u, 0)}–${fmtW(prof.goalWeightHigh, u, 0)}`, tone: inRange ? "good" : "warn" });
  }
  if (goal === "lose" && w0 != null && prof.goalWeightHigh > 0) {
    const onTrack = onTrackWeight(prof, startWeight(data), weekEnd);
    const gap = w0 - onTrack;
    const need = neededPerWeek(prof, w0, weekEnd);
    pacePct = need.pctPerWeek;
    const reached = w0 <= prof.goalWeightHigh;
    behindPace = !reached && gap > 2.2; // more than ~1 kg behind the even path
    metrics.push({
      label: "Goal pace",
      value: reached ? "Goal reached" : Math.abs(gap) < 1 ? "On pace" : gap < 0 ? `${fmtW(-gap, u)} ahead` : `${fmtW(gap, u)} behind`,
      detail: reached ? `Under ${fmtW(prof.goalWeightHigh, u, 0)}` : `Need ≈ ${fmtW(need.lbPerWeek, u)}/week to reach ${fmtW(prof.goalWeightHigh, u, 0)}`,
      tone: reached || gap <= 1 ? "good" : behindPace ? "warn" : "neutral",
    });
  }

  const waists = data.measurements.filter((m) => m.waistIn != null && m.date <= weekEnd);
  const waistNow = waists.filter((m) => m.date >= weekStart).at(-1);
  const waistBefore = waists.filter((m) => m.date < weekStart).at(-1);
  const waistChange = waistNow && waistBefore ? waistNow.waistIn! - waistBefore.waistIn! : null;
  if (waistNow) metrics.push({ label: "Waist", value: fmtL(waistNow.waistIn, u), detail: waistChange != null ? `${fmtLDelta(waistChange, u)} vs ${fmt(waistBefore!.date)}` : undefined, tone: waistChange != null && waistChange < 0 ? "good" : "neutral" });

  // Newest InBody scan vs the one before it (only if the newest is ≤ 6 weeks old).
  const scans = scansUpTo(data, weekEnd);
  const newest = scans.at(-1);
  const prior = scans.length > 1 ? scans.at(-2) : undefined;
  const scanFresh = newest && daysBetween(newest.date, weekEnd) <= 42;
  let smmChange: number | null = null;
  if (newest && prior && scanFresh) {
    const smm0 = sv(newest, "skeletalMuscleMass");
    const smm1 = sv(prior, "skeletalMuscleMass");
    const pbf0 = sv(newest, "percentBodyFat");
    const pbf1 = sv(prior, "percentBodyFat");
    const bfm0 = sv(newest, "bodyFatMass");
    const bfm1 = sv(prior, "bodyFatMass");
    if (smm0 != null && smm1 != null) {
      smmChange = smm0 - smm1;
      metrics.push({ label: "Muscle (SMM)", value: fmtW(smm0, u), detail: `${fmtWDelta(smmChange, u)} since ${fmt(prior.date)} scan`, tone: smmChange >= -0.5 ? "good" : "warn" });
    }
    if (pbf0 != null && pbf1 != null) metrics.push({ label: "Body fat %", value: `${pbf0}%`, detail: `${signed(pbf0 - pbf1)} pts since ${fmt(prior.date)}`, tone: pbf0 <= pbf1 ? "good" : "neutral" });
    if (bfm0 != null && bfm1 != null && bfm0 < bfm1) notes.push(`InBody ${fmt(newest.date)}: body fat mass ${fmtWDelta(bfm0 - bfm1, u)} vs the previous scan. (InBody values are estimates.)`);
    const ecw = sv(newest, "ecwTbw");
    if (ecw != null && ecw >= 0.39) notes.push(`ECW/TBW on the newest scan is ${ecw}. A high ratio can reflect swelling or fluid shifts — mention it to your doctor.`);
  } else if (newest && !newest.isOriginal && scanFresh) {
    notes.push(`Newest InBody scan: ${fmt(newest.date)}.`);
  } else {
    notes.push("No InBody scan in the last 6 weeks — a new scan every 4–6 weeks helps the check-in see muscle vs fat changes.");
  }

  // Newest lab.
  const labs = data.labs.filter((l) => l.triglycerides != null && l.date <= weekEnd).sort((a, b) => a.date.localeCompare(b.date));
  const lab = labs.at(-1);
  const labPrev = labs.length > 1 ? labs.at(-2) : undefined;
  const tgHigh = lab ? lab.triglycerides! >= 500 : false;
  if (lab) {
    metrics.push({
      label: "Triglycerides",
      value: `${lab.triglycerides} mg/dL`,
      detail: `${lab.datePrecision === "month" ? fmt(lab.date, { month: "short", year: "numeric" }) : fmt(lab.date)}${labPrev ? ` · ${signed(lab.triglycerides! - labPrev.triglycerides!, 0)} vs previous` : ""}`,
      tone: lab.triglycerides! >= 500 ? "warn" : lab.triglycerides! < 150 ? "good" : "neutral",
    });
    if (labPrev && lab.triglycerides! < labPrev.triglycerides!) notes.push("Triglycerides are lower than the previous test — keep the low-added-sugar, no-alcohol approach.");
  }

  const kcalFloor = data.profile.prefs ? minCalories(data.profile.sex) : LIMITS.kcalFloor;
  const plannedKcal = days.length ? avg(days.map((d) => plannedMeals(d, data.mealOverrides, current.calorieDelta, mealContext(data)).reduce((a, m) => a + mealMacros(m.items).kcal, 0))) : 0;

  const enoughData = days.length >= 3;
  if (!enoughData) {
    notes.unshift(days.length === 0 ? "This week is before your program start." : "Only a few days logged so far — the check-in works best at the end of the week (Sunday or Monday).");
    return { weekStart, weekEnd, effectiveFrom, metrics, changes, notes, current, proposal: current, changed: false, enoughData };
  }

  /* ------------------------------ rules ------------------------------ */
  const recoveryFlag = (difficulty != null && difficulty >= 4) || (soreness != null && soreness >= 4) || hard >= 3;
  const lowAdherence = s.planned > 0 && s.workoutPct < 60;
  let blockCardioIncrease = false;

  // 1. Recovery
  if (recoveryFlag) {
    p.strengthMode = current.strengthMode === "deload" ? "hold" : "deload";
    blockCardioIncrease = true;
    changes.push(
      p.strengthMode === "deload"
        ? `Lighter strength week: weights about 10% lower and 2 sets, because workouts felt hard${hard >= 3 ? ` (${hard} exercises rated "hard")` : ""}${soreness != null && soreness >= 4 ? " and soreness was high" : ""}.`
        : "Coming off a lighter week: hold weights at 2 sets before progressing again."
    );
  }

  // 2. Adherence
  if (lowAdherence) {
    if (p.strengthMode === "progress") p.strengthMode = "hold";
    blockCardioIncrease = true;
    if (p.cardioDeltaMin > 0) {
      p.cardioDeltaMin -= 5;
      changes.push(`Only ${s.completed} of ${s.planned} workouts done — cardio back by 5 min to make the plan easier to complete. No make-up sessions.`);
    } else {
      changes.push(`Only ${s.completed} of ${s.planned} workouts done — holding weights so the plan stays doable. No make-up sessions.`);
    }
  }

  // 3. Muscle trend from InBody
  if (smmChange != null && smmChange <= -1.5) {
    blockCardioIncrease = true;
    if (p.calorieDelta < 0) {
      p.calorieDelta = 0;
      changes.push(`Muscle mass dropped ${fmtW(Math.abs(smmChange), u)} on the newest scan — meal portions restored to the full plan.`);
    } else {
      notes.push(`Muscle mass dropped ${fmtW(Math.abs(smmChange), u)} on the newest scan. Prioritise the strength days and hitting protein; cardio won't be increased this week.`);
    }
  } else if (smmChange != null && smmChange >= 0) {
    notes.push("Muscle mass held or increased on the newest scan — the strength work is paying off.");
  }

  // 4. Triglycerides without clearance → keep intensity moderate.
  const tgCap = tgHigh && !data.settings.medicalClearance;
  if (tgCap) notes.push("Last triglyceride result was ≥ 500 mg/dL and medical clearance isn't recorded: intensity stays moderate and cardio is capped at +5 min. Please follow up with your doctor.");

  // 5. Weight trend
  const bodyWeight = w0 ?? 0;
  const fast = (x: number | null) => x != null && bodyWeight > 0 && (x / bodyWeight) * 100 < -1.2;
  if (fast(weekly) && fast(prevWeekly)) {
    if (p.cardioDeltaMin > 0) {
      p.cardioDeltaMin -= 5;
      changes.push("Weight has dropped faster than ~1.2% per week for 2 weeks — cardio back by 5 min.");
    }
    const next = clamp(p.calorieDelta + 150, LIMITS.kcalMin, LIMITS.kcalMax);
    if (next !== p.calorieDelta) {
      changes.push(`Weight has dropped faster than ~1.2% per week for 2 weeks — meals +${next - p.calorieDelta} kcal/day (a little more rice/roti/quinoa at lunch & dinner) to slow the rate of loss.`);
      p.calorieDelta = next;
    }
  } else if (
    goal === "lose" &&
    s.workoutPct >= 75 &&
    !recoveryFlag &&
    ((twoWeek != null && Math.abs(twoWeek) <= 0.6) || (behindPace && twoWeek != null && twoWeek > -(w0 ?? 0) * 0.005 * 2))
  ) {
    // Plateau, or behind the goal pace and losing less than ~0.5%/week, with good consistency.
    const why = twoWeek != null && Math.abs(twoWeek) <= 0.6 ? `Weight flat for 2 weeks (${fmtWDelta(twoWeek, u)})` : `Behind the pace for your goal (${fmtWDelta(twoWeek ?? 0, u)} in 2 weeks)`;
    if (waistChange != null && waistChange <= -0.5) {
      notes.push(`Weight is flat but waist is down ${fmtL(Math.abs(waistChange), u)} — likely fat loss with muscle gain. No change needed.`);
    } else if (!blockCardioIncrease && p.cardioDeltaMin < (tgCap ? 5 : LIMITS.cardioMax)) {
      p.cardioDeltaMin += 5;
      changes.push(`${why} with good consistency — cardio +5 min on cardio & recovery days.`);
    } else if (p.stepGoalDelta < LIMITS.stepsMax) {
      p.stepGoalDelta += 1000;
      changes.push(`${why} — step goal +1,000/day.`);
    } else if (p.calorieDelta > LIMITS.kcalMin && plannedKcal - 100 >= kcalFloor && (hunger == null || hunger < 4)) {
      p.calorieDelta = Math.max(LIMITS.kcalMin, p.calorieDelta - 100);
      changes.push(`${why}, with cardio and steps already increased — meals −100 kcal/day (slightly smaller grain portions).`);
    } else {
      notes.push(`${why}, but the plan is already at its safety limits. Discuss next steps with your doctor or dietitian, or give the goal more time.`);
    }
  } else if (goal === "gain" && twoWeek != null && twoWeek <= 0 && s.workoutPct >= 75 && p.calorieDelta < LIMITS.kcalMax) {
    p.calorieDelta = clamp(p.calorieDelta + 150, LIMITS.kcalMin, LIMITS.kcalMax);
    changes.push(`No weight gain in 2 weeks (${fmtWDelta(twoWeek, u)}) with good training consistency — meals +150 kcal/day.`);
  } else if (goal === "maintain" && w0 != null && prof.goalWeightHigh > 0 && w0 > prof.goalWeightHigh + 2) {
    notes.push("Weight has drifted above your maintenance range — check portions and oil measurements; re-run plan setup if your goal has changed.");
  } else if (goal === "lose" && weekly != null && weekly >= 1 && s.workoutPct >= 75) {
    notes.push(`Average weight is up ${fmtW(weekly, u)}. One week is often water/salt — check portions and oil measurements; no plan change yet.`);
  } else if (goal === "lose" && weekly != null && weekly < 0) {
    notes.push(`Average weight down ${fmtW(Math.abs(weekly), u)} vs last week — on track.`);
  } else if (w0 == null) {
    notes.push("No weigh-ins this week — log at least 2–3 so the check-in can track your trend.");
  }

  if (pacePct > 1) notes.push(`Reaching the goal on time now needs about ${pacePct.toFixed(1)}% of body weight per week — faster than the ~1%/week the plan will push for. It won't cut further than its limits; giving the goal a few extra weeks is the safer option.`);

  // 6. Hunger / energy
  if (hunger != null && hunger >= 4 && p.calorieDelta < LIMITS.kcalMax && !changes.some((c) => c.includes("meals +"))) {
    p.calorieDelta = clamp(p.calorieDelta + 100, LIMITS.kcalMin, LIMITS.kcalMax);
    changes.push("Hunger was high — meals +100 kcal/day (a little more grain at lunch & dinner). Load up on vegetables first.");
  }
  if (energy != null && energy <= 2) notes.push("Energy was low. Check sleep and that you're eating all planned meals; mention persistent fatigue to your doctor.");

  // 7. Easy + consistent → normal progression note
  if (p.strengthMode === "progress" && easy >= 3 && s.workoutPct >= 80) notes.push(`${easy} exercises felt easy — the workout screen will suggest a small weight increase where you hit the top of the rep range.`);

  // Safety floor for meals.
  const baseKcal = plannedKcal - current.calorieDelta;
  if (baseKcal + p.calorieDelta < kcalFloor) p.calorieDelta = Math.min(0, Math.round(kcalFloor - baseKcal));
  p.cardioDeltaMin = clamp(p.cardioDeltaMin, LIMITS.cardioMin, tgCap ? Math.min(5, LIMITS.cardioMax) : LIMITS.cardioMax);
  p.stepGoalDelta = clamp(p.stepGoalDelta, 0, LIMITS.stepsMax);

  const changed = p.cardioDeltaMin !== current.cardioDeltaMin || p.strengthMode !== current.strengthMode || p.stepGoalDelta !== current.stepGoalDelta || p.calorieDelta !== current.calorieDelta;
  if (!changed && !changes.length) notes.push("Everything is on track — no plan changes needed for next week.");
  if (current.strengthMode !== "progress" && p.strengthMode === "progress") changes.push("Back to normal strength progression.");

  return { weekStart, weekEnd, effectiveFrom, metrics, changes, notes, current, proposal: p, changed, enoughData };
}
