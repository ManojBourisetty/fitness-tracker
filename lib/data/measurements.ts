/**
 * Tape-measure sites. These follow common clinical / fitness-assessment
 * practice (WHO waist protocol, ACSM circumference sites). Measure the same
 * side, at the same time of day, with the tape snug but not compressing skin.
 */
export type SiteKey = "neck" | "chest" | "waist" | "hips" | "upperArm" | "forearm" | "thigh" | "calf";

export type MeasurementSite = {
  key: SiteKey;
  label: string;
  how: string;
  /** Plausible range in inches, for input validation. */
  range: [number, number];
  /** Recommended weekly (core) vs monthly (extra). */
  frequency: "weekly" | "monthly";
};

export const SITES: MeasurementSite[] = [
  { key: "waist", label: "Waist", how: "Level with your belly button, standing relaxed, at the end of a normal breath out. Don't suck in.", range: [15, 90], frequency: "weekly" },
  { key: "hips", label: "Hips", how: "Around the widest part of your buttocks, feet together, tape level all the way round.", range: [20, 90], frequency: "weekly" },
  { key: "chest", label: "Chest", how: "Across the nipples / fullest part of the chest, arms relaxed at your sides, after breathing out.", range: [20, 90], frequency: "monthly" },
  { key: "neck", label: "Neck", how: "Just below the Adam's apple, tape level and slightly angled down at the front. Look straight ahead.", range: [8, 35], frequency: "monthly" },
  { key: "upperArm", label: "Upper arm (right)", how: "Halfway between the tip of the shoulder and the elbow, arm hanging relaxed.", range: [6, 40], frequency: "monthly" },
  { key: "forearm", label: "Forearm (right)", how: "Widest part just below the elbow, arm relaxed, palm up.", range: [5, 30], frequency: "monthly" },
  { key: "thigh", label: "Thigh (right)", how: "Halfway between the hip crease and the top of the kneecap, standing with weight on both feet.", range: [10, 50], frequency: "monthly" },
  { key: "calf", label: "Calf (right)", how: "Widest part of the calf, standing with weight on both feet.", range: [6, 30], frequency: "monthly" },
];

export const SITE_BY_KEY = Object.fromEntries(SITES.map((s) => [s.key, s])) as Record<SiteKey, MeasurementSite>;
