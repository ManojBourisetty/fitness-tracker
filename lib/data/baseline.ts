import { DEFAULT_GOAL_HIGH_LB, DEFAULT_GOAL_LOW_LB } from "@/lib/goal";
import type { InBodyScan, LabResult, NutritionTargets, Profile, ScanValue, Settings } from "@/lib/types";

/**
 * Values transcribed from the three photos of the original InBody paper report
 * (test date printed as "12.05.2026 08:12"). Rules used:
 *  - Clearly legible numbers -> verified: true.
 *  - Partly hidden / cut off / tiny print -> verified: false, with a note.
 *  - Numbers that could not be read at all -> value: null (never estimated).
 * Every unverified value can be corrected on the InBody History page.
 */

export const ORIGINAL_SCAN_ID = "inbody-original-2026-12-05";

export type ScanFieldDef = {
  key: string;
  label: string;
  unit: string;
  group: "Body composition" | "Obesity analysis" | "Body composition control" | "Segmental lean" | "Segmental fat" | "Research" | "Impedance";
  /** Shown in the original-vs-current comparison and charts. */
  headline?: boolean;
  /** InBody body-composition figures are bioelectrical-impedance estimates. */
  estimate?: boolean;
};

const seg = [
  ["RA", "Right arm"],
  ["LA", "Left arm"],
  ["TR", "Trunk"],
  ["RL", "Right leg"],
  ["LL", "Left leg"],
] as const;

export const SCAN_FIELDS: ScanFieldDef[] = [
  { key: "weight", label: "Weight", unit: "lb", group: "Body composition", headline: true },
  { key: "percentBodyFat", label: "Percent body fat (PBF)", unit: "%", group: "Obesity analysis", headline: true, estimate: true },
  { key: "bodyFatMass", label: "Body fat mass", unit: "lb", group: "Body composition", headline: true, estimate: true },
  { key: "skeletalMuscleMass", label: "Skeletal muscle mass (SMM)", unit: "lb", group: "Body composition", headline: true, estimate: true },
  { key: "leanBodyMass", label: "Lean body mass", unit: "lb", group: "Body composition", headline: true, estimate: true },
  { key: "visceralFatLevel", label: "Visceral fat level", unit: "level", group: "Research", headline: true, estimate: true },
  { key: "bmi", label: "BMI", unit: "kg/m²", group: "Obesity analysis", headline: true },
  { key: "totalBodyWater", label: "Total body water", unit: "lb", group: "Body composition", estimate: true },
  { key: "intracellularWater", label: "Intracellular water", unit: "lb", group: "Body composition", estimate: true },
  { key: "extracellularWater", label: "Extracellular water", unit: "lb", group: "Body composition", estimate: true },
  { key: "dryLeanMass", label: "Dry lean mass", unit: "lb", group: "Body composition", estimate: true },
  { key: "ecwTbw", label: "ECW/TBW ratio", unit: "ratio", group: "Body composition", estimate: true },
  { key: "fatControl", label: "Body fat mass control", unit: "lb", group: "Body composition control", estimate: true },
  { key: "leanControl", label: "Lean body mass control", unit: "lb", group: "Body composition control", estimate: true },
  ...seg.flatMap(([k, l]) => [
    { key: `lean${k}_lb`, label: `${l} lean`, unit: "lb", group: "Segmental lean" as const, estimate: true },
    { key: `lean${k}_pct`, label: `${l} lean (vs ideal)`, unit: "%", group: "Segmental lean" as const, estimate: true },
  ]),
  ...seg.flatMap(([k, l]) => [
    { key: `fat${k}_lb`, label: `${l} fat`, unit: "lb", group: "Segmental fat" as const, estimate: true },
    { key: `fat${k}_pct`, label: `${l} fat (vs ideal)`, unit: "%", group: "Segmental fat" as const, estimate: true },
  ]),
  { key: "bmr", label: "Basal metabolic rate", unit: "kcal", group: "Research", headline: true, estimate: true },
  { key: "armCircumference", label: "Arm circumference", unit: "in", group: "Research" },
  ...(["5", "50", "500"] as const).flatMap((f) =>
    seg.map(([k, l]) => ({ key: `z${k}_${f}k`, label: `${l} impedance @ ${f} kHz`, unit: "Ω", group: "Impedance" as const }))
  ),
];

export const FIELD_BY_KEY: Record<string, ScanFieldDef> = Object.fromEntries(SCAN_FIELDS.map((f) => [f.key, f]));

const v = (value: number | null, unit: string, verified = true, note?: string): ScanValue => ({ value, unit, verified, note });
const SMALL_PRINT = "Small print on the photo — please confirm against the paper report.";

const originalValues: Record<string, ScanValue> = {
  weight: v(261.2, "lb"),
  totalBodyWater: v(118.4, "lb"),
  intracellularWater: v(74.5, "lb"),
  extracellularWater: v(43.9, "lb"),
  dryLeanMass: v(43.7, "lb"),
  leanBodyMass: v(162.0, "lb"),
  bodyFatMass: v(99.2, "lb"),
  skeletalMuscleMass: v(92.8, "lb"),
  bmi: v(35.4, "kg/m²"),
  percentBodyFat: v(38.0, "%"),
  ecwTbw: v(0.371, "ratio"),
  visceralFatLevel: v(21, "level"),
  bmr: v(1958, "kcal"),
  armCircumference: v(16.4, "in", false, "The unit is cut off at the edge of the photo; inches assumed."),
  fatControl: v(-70.5, "lb"),
  leanControl: v(0.0, "lb"),

  leanRA_lb: v(9.74, "lb"),
  leanRA_pct: v(null, "%", false, "Partly hidden by pen marks: reads '108.?'. Enter the exact value."),
  leanLA_lb: v(9.59, "lb"),
  leanLA_pct: v(null, "%", false, "Partly hidden by pen marks: reads '106.?'. Enter the exact value."),
  leanTR_lb: v(73.2, "lb"),
  leanTR_pct: v(102.5, "%"),
  leanRL_lb: v(24.34, "lb"),
  leanRL_pct: v(97.5, "%"),
  leanLL_lb: v(24.67, "lb"),
  leanLL_pct: v(98.7, "%"),

  fatRA_lb: v(9.0, "lb"),
  fatRA_pct: v(null, "%", false, "Cut off at the edge of the photo."),
  fatLA_lb: v(9.3, "lb"),
  fatLA_pct: v(null, "%", false, "Cut off at the edge of the photo."),
  fatTR_lb: v(52.0, "lb"),
  fatTR_pct: v(null, "%", false, "Cut off at the edge of the photo."),
  fatRL_lb: v(12.3, "lb"),
  fatRL_pct: v(293.7, "%", false, "Partly cut off at the photo edge; reads '293.7'."),
  fatLL_lb: v(12.3, "lb"),
  fatLL_pct: v(293.0, "%", false, SMALL_PRINT),

  zRA_5k: v(308.6, "Ω", false, SMALL_PRINT),
  zLA_5k: v(314.5, "Ω", false, SMALL_PRINT),
  zTR_5k: v(25.1, "Ω", false, SMALL_PRINT),
  zRL_5k: v(272.2, "Ω", false, SMALL_PRINT),
  zLL_5k: v(262.6, "Ω", false, SMALL_PRINT),
  zRA_50k: v(268.1, "Ω", false, SMALL_PRINT),
  zLA_50k: v(273.7, "Ω", false, SMALL_PRINT),
  zTR_50k: v(21.7, "Ω", false, SMALL_PRINT),
  zRL_50k: v(228.8, "Ω", false, SMALL_PRINT),
  zLL_50k: v(220.2, "Ω", false, SMALL_PRINT),
  zRA_500k: v(226.9, "Ω", false, SMALL_PRINT),
  zLA_500k: v(233.7, "Ω", false, SMALL_PRINT),
  zTR_500k: v(16.4, "Ω", false, SMALL_PRINT),
  zRL_500k: v(198.8, "Ω", false, SMALL_PRINT),
  zLL_500k: v(191.6, "Ω", false, SMALL_PRINT),
};

export const ORIGINAL_SCAN: InBodyScan = {
  id: ORIGINAL_SCAN_ID,
  date: "2026-12-05",
  time: "08:12",
  isOriginal: true,
  source: "original-paper-report",
  imageIds: [],
  values: originalValues,
  notes:
    "Transcribed from the original paper report (height 6 ft 0.0 in, age 30, male). The test date is printed as " +
    "12.05.2026 and is read as December 5, 2026 (US month.day format). Handwritten notes on the report: " +
    "BMR 1,958 + ~300 ≈ 2,200 kcal; protein 220 g, carbs 165 g, fats 73 g; bed 11:30 pm, wake 7:30 am; " +
    "workout in the morning; priorities split into thirds: recovery (sleep, steps, stress), diet, type of exercise.",
  createdAt: "2026-12-05T08:12:00",
};

export const BASELINE_TRIGLYCERIDES: LabResult = {
  id: "lab-baseline-2026-02",
  date: "2026-02-01",
  datePrecision: "month",
  triglycerides: 500,
  isBaseline: true,
  note: "Last reported value (February 2026; exact day and fasting status not recorded). Not assumed to be current.",
  createdAt: "2026-12-05T00:00:00",
};

export const OLD_MAIN_GOAL = "Lose body fat, look leaner, maintain muscle, improve strength, and become healthier.";
export const MAIN_GOAL = "Get below 100 kg (220 lb) in six months: lose body fat, maintain muscle, improve strength, and become healthier.";

/** The original user's profile (from their InBody scan). Used for data saved before the setup wizard existed. */
export const LEGACY_PROFILE: Profile = {
  name: "",
  age: 30,
  sex: "male",
  heightIn: 72,
  gym: "Crunch Fitness",
  activity: "Some walking, no established regular gym routine",
  mainGoal: MAIN_GOAL,
  medicalNotes:
    "Last reported triglycerides 500 mg/dL (February 2026). No medications currently reported. No exercise limitations reported.",
  programStart: "2026-12-07",
  goalWeightLow: DEFAULT_GOAL_LOW_LB,
  goalWeightHigh: DEFAULT_GOAL_HIGH_LB,
  onboarded: true,
};

/** A new account: blank until the setup wizard fills it in. */
export const DEFAULT_PROFILE: Profile = {
  name: "",
  age: 30,
  sex: "unspecified",
  heightIn: 67,
  gym: "",
  activity: "",
  mainGoal: "",
  medicalNotes: "",
  programStart: "2026-12-07",
  goalWeightLow: 0,
  goalWeightHigh: 0,
  onboarded: false,
};

/**
 * Default targets. Calories follow the handwritten note on the scan (≈2,200).
 * Protein is set lower than the note's 220 g (≈1.6 g/kg of the ~99 kg goal weight)
 * so the plan doesn't default to very high protein; both are editable, and the
 * Profile page has a one-tap "use scan-sheet values" option.
 */
export const DEFAULT_TARGETS: NutritionTargets = {
  calories: 2200,
  protein: 160,
  carbs: 240,
  fat: 65,
  fiber: 30,
  addedSugarMax: 25,
  source: "App starting estimate (calories from the note on your InBody report). Review with your clinician.",
  reviewedByClinician: false,
};

export const SCAN_SHEET_TARGETS = { calories: 2200, protein: 220, carbs: 165, fat: 73 };

export const DEFAULT_SETTINGS: Settings = {
  medicalClearance: false,
  clearanceNote: "",
  setProgression: "auto",
  weightIncrementLb: 5,
  waterGoalMl: 3000,
  stepGoal: 7000,
  sleepGoalHours: 8,
  workoutTime: "Morning",
  weightUnit: "lb",
  lengthUnit: "in",
};
