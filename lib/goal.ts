/**
 * Six-month weight goal: monthly guide ranges and the on-track pace, all
 * derived from the goal in Profile (so editing the goal updates everything).
 * Weights are in stored lb.
 */
import { addMonths, daysBetween } from "@/lib/date";
import { LB_PER_KG } from "@/lib/units";
import type { IsoDate, Profile } from "@/lib/types";

/** Default goal: under 100 kg — a 96–99 kg range at six months. */
export const DEFAULT_GOAL_LOW_LB = 96 * LB_PER_KG;
export const DEFAULT_GOAL_HIGH_LB = 99 * LB_PER_KG;

type GoalProfile = Pick<Profile, "programStart" | "goalWeightLow" | "goalWeightHigh">;

/** Guide range for the END of program month `month` (1–6): a straight line from the start weight to the goal. */
export function milestoneRange(p: GoalProfile, startLb: number, month: number): [number, number] {
  const m = Math.min(6, Math.max(1, month));
  const hi = startLb - (startLb - p.goalWeightHigh) * (m / 6);
  const band = Math.max(0, p.goalWeightHigh - p.goalWeightLow);
  return [hi - band, hi];
}

/** Weight you'd be at on `date` if you lost evenly from the start weight to the top of the goal range. */
export function onTrackWeight(p: GoalProfile, startLb: number, date: IsoDate): number {
  const end = addMonths(p.programStart, 6);
  const total = daysBetween(p.programStart, end);
  const t = Math.min(1, Math.max(0, daysBetween(p.programStart, date) / total));
  return startLb - (startLb - p.goalWeightHigh) * t;
}

/** Weekly loss needed from `weightLb` on `date` to reach the top of the goal range by the program end. */
export function neededPerWeek(p: GoalProfile, weightLb: number, date: IsoDate): { lbPerWeek: number; weeksLeft: number; pctPerWeek: number } {
  const weeksLeft = Math.max(0, daysBetween(date, addMonths(p.programStart, 6)) / 7);
  const remaining = Math.max(0, weightLb - p.goalWeightHigh);
  const lbPerWeek = weeksLeft >= 1 ? remaining / weeksLeft : remaining;
  return { lbPerWeek, weeksLeft, pctPerWeek: weightLb > 0 ? (lbPerWeek / weightLb) * 100 : 0 };
}
