// Core data model for My Fitness Journey.
// Static plan content lives in lib/data/*; everything the user records lives
// in the persisted store (lib/store.ts) using these types.

export type IsoDate = string; // "YYYY-MM-DD" in the user's local time zone

/* ------------------------------------------------------------------ */
/* InBody scans                                                        */
/* ------------------------------------------------------------------ */

export type ScanValue = {
  value: number | null;
  unit: string;
  /** false = could not be read with confidence from the source; shown as "Unverified". */
  verified: boolean;
  note?: string;
};

export type InBodyScan = {
  id: string;
  date: IsoDate;
  time?: string;
  /** The first paper report the app was seeded from. Never overwritten by later scans. */
  isOriginal: boolean;
  source: "original-paper-report" | "manual-entry";
  /** Scan photos stored in IndexedDB (see lib/imageStore.ts). */
  imageIds: string[];
  values: Record<string, ScanValue>;
  notes?: string;
  createdAt: string;
};

/* ------------------------------------------------------------------ */
/* Measurements & labs                                                 */
/* ------------------------------------------------------------------ */

export type BodyMeasurement = {
  id: string;
  date: IsoDate;
  weightLb?: number;
  /** Waist at the navel, inches (kept as its own field for backward compatibility). */
  waistIn?: number;
  /** Other tape-measure sites, inches (see lib/data/measurements.ts). */
  sites?: Partial<Record<"neck" | "chest" | "hips" | "upperArm" | "forearm" | "thigh" | "calf", number>>;
  note?: string;
  createdAt: string;
};

export type LabResult = {
  id: string;
  date: IsoDate;
  /** "month" when only the month is known (e.g. the Feb 2026 baseline). */
  datePrecision: "day" | "month";
  triglycerides?: number; // mg/dL
  totalCholesterol?: number;
  ldl?: number;
  hdl?: number;
  fasting?: boolean;
  isBaseline?: boolean;
  note?: string;
  /** Uploaded report files (photos/PDFs) stored in IndexedDB. */
  fileIds?: string[];
  createdAt: string;
};

/** An uploaded health document (lab report, doctor's note, other scan) kept on the device. */
export type HealthReport = {
  id: string;
  date: IsoDate;
  title: string;
  kind: "lab" | "doctor" | "inbody" | "other";
  fileIds: string[];
  note?: string;
  createdAt: string;
};

/* ------------------------------------------------------------------ */
/* Workouts                                                            */
/* ------------------------------------------------------------------ */

export type WorkoutStatus = "planned" | "in-progress" | "completed" | "skipped" | "rescheduled";

export type SetLog = { weight?: number; reps?: number; minutes?: number; done: boolean };

export type ExerciseLog = {
  sets: SetLog[];
  difficulty?: "easy" | "right" | "hard";
  note?: string;
};

export type WorkoutLog = {
  date: IsoDate;
  templateId: string;
  status: WorkoutStatus;
  rescheduledTo?: IsoDate;
  startedAt?: string;
  /** Accumulated seconds from previous start/pause cycles. */
  elapsedSec: number;
  /** When running, the ISO timestamp the current segment started. */
  runningSince?: string;
  finishedAt?: string;
  exercises: Record<string, ExerciseLog>;
  warmupDone?: boolean;
  notes?: string;
};

export type ScheduleOverride = { templateId: string; fromDate?: IsoDate };

/* ------------------------------------------------------------------ */
/* Habits                                                              */
/* ------------------------------------------------------------------ */

export type HabitKey =
  | "workout"
  | "cardio"
  | "meals"
  | "protein"
  | "fiber"
  | "water"
  | "sleep"
  | "steps"
  | "weight"
  | "waist";

export type DailyHabits = {
  checks: Partial<Record<HabitKey, boolean>>;
  waterMl: number;
  steps?: number;
  sleepHours?: number;
  energy?: number; // 1-5
  hunger?: number; // 1-5
  soreness?: number; // 1-5
  difficulty?: number; // 1-5
  notes?: string;
};

/* ------------------------------------------------------------------ */
/* Nutrition                                                           */
/* ------------------------------------------------------------------ */

export type MealSlot = "breakfast" | "lunch" | "dinner" | "snack1" | "snack2";

export type MealItem = { foodId: string; grams: number };

export type NutritionTargets = {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  addedSugarMax: number;
  /** Who set these values — shown next to the targets. */
  source: string;
  reviewedByClinician: boolean;
};

/* ------------------------------------------------------------------ */
/* Profile & settings                                                  */
/* ------------------------------------------------------------------ */

export type Sex = "male" | "female" | "unspecified";
export type GoalType = "lose" | "maintain" | "gain";
export type Pace = "relaxed" | "steady" | "faster";
export type ActivityLevel = "sedentary" | "light" | "moderate" | "active";
export type Experience = "beginner" | "intermediate" | "advanced";
export type TrainingLocation = "gym" | "home" | "bodyweight";
export type Diet = "nonveg" | "pescatarian" | "eggetarian" | "vegetarian" | "vegan";
export type Avoid = "dairy" | "gluten" | "nuts" | "soy" | "eggs";
export type Limitation = "knees" | "lowerBack" | "shoulders";
/** Pre-exercise screening (PAR-Q+ style). Any answer means: get medical clearance first. */
export type HealthFlag = "heart" | "chestPain" | "dizziness" | "bloodPressure" | "diabetes" | "pregnant" | "jointOrBone" | "medication";

/** Answers from the setup wizard. They drive the calculated targets, meals and workouts. */
export type PlanPrefs = {
  goal: GoalType;
  pace: Pace;
  /** Long-term target weight (lb). */
  targetWeightLb: number;
  /** Weight at setup (lb): the start of the progress chart. */
  startWeightLb: number;
  activity: ActivityLevel;
  experience: Experience;
  location: TrainingLocation;
  daysPerWeek: number;
  sessionMinutes: 30 | 45 | 60;
  limitations: Limitation[];
  diet: Diet;
  avoid: Avoid[];
  /** 3 meals + 2 snacks (true) or 3 larger meals (false). */
  snacks: boolean;
  health: HealthFlag[];
  completedAt: string;
};

export type Profile = {
  name: string;
  age: number;
  sex: Sex;
  heightIn: number;
  gym: string;
  activity: string;
  mainGoal: string;
  medicalNotes: string;
  programStart: IsoDate;
  goalWeightLow: number;
  goalWeightHigh: number;
  longTermGoalWeight?: number;
  /** Set once the setup wizard is finished (or for data that existed before it). */
  onboarded?: boolean;
  prefs?: PlanPrefs;
};

export type Settings = {
  medicalClearance: boolean;
  clearanceNote: string;
  /** auto: 2 sets for 4 weeks, then 3 when sessions go well; three: 3 sets from the start; hold-two: always 2. */
  setProgression: "auto" | "hold-two" | "three";
  weightIncrementLb: number;
  waterGoalMl: number;
  stepGoal: number;
  sleepGoalHours: number;
  workoutTime: string;
  /** Display/input units. Data is always stored in lb and inches. */
  weightUnit: "lb" | "kg";
  lengthUnit: "in" | "cm";
  /** ISO timestamp of the last Export backup. */
  lastBackupAt?: string;
  /** ISO date until which the backup reminder is hidden. */
  backupReminderSnoozedUntil?: string;
};

/* ------------------------------------------------------------------ */
/* Adaptive plan                                                       */
/* ------------------------------------------------------------------ */

export type StrengthMode = "progress" | "hold" | "deload";

/**
 * A weekly plan change created from a weekly check-in. It applies from
 * `effectiveFrom` until a newer adjustment replaces it.
 */
export type PlanAdjustment = {
  id: string;
  /** Monday of the week that was analyzed. */
  reviewedWeek: IsoDate;
  /** First day the change applies (normally the Monday after the reviewed week). */
  effectiveFrom: IsoDate;
  /** Minutes added to (or removed from) the main cardio block on cardio and recovery days. */
  cardioDeltaMin: number;
  strengthMode: StrengthMode;
  stepGoalDelta: number;
  /** Daily kcal added to (or removed from) the planned meals via lunch/dinner grain portions. */
  calorieDelta: number;
  reasons: string[];
  appliedAt: string;
};
