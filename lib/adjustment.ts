import type { IsoDate, PlanAdjustment, Settings } from "@/lib/types";

/** The weekly plan adjustment in force on a date (latest one whose effectiveFrom ≤ date). */
export function activeAdjustment(adjs: PlanAdjustment[] | undefined, date: IsoDate): PlanAdjustment | undefined {
  let found: PlanAdjustment | undefined;
  for (const a of adjs ?? []) if (a.effectiveFrom <= date && (!found || a.effectiveFrom >= found.effectiveFrom)) found = a;
  return found;
}

export function effectiveStepGoal(settings: Settings, adjs: PlanAdjustment[] | undefined, date: IsoDate): number {
  return settings.stepGoal + (activeAdjustment(adjs, date)?.stepGoalDelta ?? 0);
}
