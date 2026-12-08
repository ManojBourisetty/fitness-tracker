/**
 * Units. Everything is STORED in pounds and inches (the original InBody report
 * is in lb), and converted only for display and input. Switching units never
 * rewrites data, so values can't drift from repeated conversion.
 */
import type { Settings } from "@/lib/types";

export type WeightUnit = "lb" | "kg";
export type LengthUnit = "in" | "cm";
export type Units = { weight: WeightUnit; length: LengthUnit };

export const LB_PER_KG = 2.20462262;
export const CM_PER_IN = 2.54;

export const unitsOf = (s: Pick<Settings, "weightUnit" | "lengthUnit">): Units => ({ weight: s.weightUnit ?? "lb", length: s.lengthUnit ?? "in" });

const r = (n: number, d: number) => {
  const p = 10 ** d;
  return Math.round(n * p) / p;
};

/* ------------------------------ weight ------------------------------ */

/** Stored lb → number in the chosen unit. */
export const wOut = (lb: number, u: Units, d = 1) => r(u.weight === "kg" ? lb / LB_PER_KG : lb, d);
/** Number typed in the chosen unit → stored lb (kept at full precision). */
export const wIn = (v: number, u: Units) => (u.weight === "kg" ? v * LB_PER_KG : v);
/** "115.3 kg" / "254.2 lb" */
export const fmtW = (lb: number | null | undefined, u: Units, d = 1) => (lb == null ? "—" : `${wOut(lb, u, d)} ${u.weight}`);
/** Signed difference, e.g. "−1.2 kg". */
export const fmtWDelta = (lbDelta: number, u: Units, d = 1) => {
  const v = wOut(lbDelta, u, d);
  return `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v)} ${u.weight}`;
};

/** Plausible body-weight range for validation, in the chosen unit. */
export const bodyWeightRange = (u: Units): [number, number] => (u.weight === "kg" ? [30, 320] : [70, 700]);

/* ------------------------------ length ------------------------------ */

export const lOut = (inches: number, u: Units, d = 1) => r(u.length === "cm" ? inches * CM_PER_IN : inches, d);
export const lIn = (v: number, u: Units) => (u.length === "cm" ? v / CM_PER_IN : v);
export const fmtL = (inches: number | null | undefined, u: Units, d = 1) => (inches == null ? "—" : `${lOut(inches, u, d)} ${u.length}`);
export const fmtLDelta = (inDelta: number, u: Units, d = 1) => {
  const v = lOut(inDelta, u, d);
  return `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v)} ${u.length}`;
};

export const fmtHeight = (inches: number, u: Units) =>
  u.length === "cm" ? `${Math.round(inches * CM_PER_IN)} cm` : `${Math.floor(inches / 12)} ft ${r(inches % 12, 1)} in`;

/* --------------------------- lifting loads --------------------------- */

/**
 * Round a suggested load to something you can actually set: 2.5 lb steps, or
 * 0.5 kg steps (returned in stored lb).
 */
export function roundLoad(lb: number, u: Units): number {
  if (u.weight === "kg") return Math.round((lb / LB_PER_KG) * 2) / 2 * LB_PER_KG;
  return Math.round(lb / 2.5) * 2.5;
}

/** Lifting loads: lb shown whole/half, kg to 0.5. */
export const fmtLoad = (lb: number, u: Units) => (u.weight === "kg" ? `${r(lb / LB_PER_KG, 1)} kg` : `${r(lb, 1)} lb`);

/* ------------------------- InBody / scan units ------------------------- */

/** Convert a stored value whose unit is lb or in to the chosen unit. Other units pass through. */
export function scanOut(value: number, unit: string, u: Units): { value: number; unit: string } {
  if (unit === "lb") return { value: wOut(value, u, 1), unit: u.weight };
  if (unit === "in") return { value: lOut(value, u, 1), unit: u.length };
  return { value, unit };
}
/** Typed value (in the chosen unit) → stored value in the field's base unit. */
export function scanIn(value: number, unit: string, u: Units): number {
  if (unit === "lb") return wIn(value, u);
  if (unit === "in") return lIn(value, u);
  return value;
}
export const displayUnit = (unit: string, u: Units) => (unit === "lb" ? u.weight : unit === "in" ? u.length : unit);
