export type TemplateItem = {
  exerciseId: string;
  /** Fixed set count for core/cardio; strength uses the program-week rule. */
  sets?: number;
  /** Override prescription text (e.g. cardio minutes by month). */
  prescription?: (month: number) => string;
  minutes?: (month: number) => number;
};

export type WorkoutTemplate = {
  id: string;
  name: string;
  short: string;
  kind: "strength" | "cardio" | "recovery" | "rest";
  focus: string;
  warmup: string[];
  cooldown: string[];
  items: TemplateItem[];
};

const cardioMinutes = (m: number) => (m <= 1 ? 20 : m === 2 ? 25 : 30);

const strengthWarmup = [
  "5 min easy treadmill walk or bike (easy pace, you can chat).",
  "10 bodyweight squats to a bench, slow.",
  "10 arm circles forward + 10 backward.",
  "First exercise: 1 light warm-up set of 10 at about half your working weight.",
];

export const templates: Record<string, WorkoutTemplate> = {
  "strength-a": {
    id: "strength-a",
    name: "Full-Body Strength A",
    short: "Strength A",
    kind: "strength",
    focus: "Legs, chest, back, hamstrings, core",
    warmup: strengthWarmup,
    cooldown: ["5–10 min easy treadmill walk.", "Gentle stretches for thighs, chest and back, 20–30 seconds each."],
    items: [
      { exerciseId: "leg-press" },
      { exerciseId: "chest-press" },
      { exerciseId: "lat-pulldown" },
      { exerciseId: "seated-leg-curl" },
      { exerciseId: "dead-bug", sets: 2 },
    ],
  },
  "strength-b": {
    id: "strength-b",
    name: "Full-Body Strength B",
    short: "Strength B",
    kind: "strength",
    focus: "Squat, upper chest, mid-back, glutes, quads, core",
    warmup: strengthWarmup,
    cooldown: ["5–10 min easy bike or treadmill walk.", "Gentle stretches for hips, glutes and chest, 20–30 seconds each."],
    items: [
      { exerciseId: "goblet-squat" },
      { exerciseId: "incline-chest-press" },
      { exerciseId: "seated-cable-row" },
      { exerciseId: "hip-thrust" },
      { exerciseId: "leg-extension" },
      { exerciseId: "bird-dog", sets: 2 },
    ],
  },
  "cardio-mobility": {
    id: "cardio-mobility",
    name: "Cardio & Mobility",
    short: "Cardio",
    kind: "cardio",
    focus: "Steady moderate cardio + core control",
    warmup: ["3–5 min slow treadmill walk (about 2.0–2.5 mph, 0% incline).", "Ankle circles and hip circles, 30 seconds each."],
    cooldown: ["3 min slow walk.", "Gentle calf, hip-flexor and hamstring stretches, 30 seconds each."],
    items: [
      {
        exerciseId: "treadmill-walk",
        sets: 1,
        minutes: cardioMinutes,
        prescription: (m) => `${cardioMinutes(m)} min brisk walk, incline ${m <= 1 ? "1–2" : m <= 3 ? "2–4" : "3–6"}%`,
      },
      { exerciseId: "stationary-bike", sets: 1, minutes: () => 10, prescription: () => "10 min steady, low–moderate resistance" },
      { exerciseId: "dead-bug", sets: 2 },
      { exerciseId: "bird-dog", sets: 2 },
    ],
  },
  "active-recovery": {
    id: "active-recovery",
    name: "Active Recovery",
    short: "Recovery",
    kind: "recovery",
    focus: "Easy movement to help you recover",
    warmup: ["Start slowly for the first 5 minutes."],
    cooldown: ["5–10 min of gentle stretching for whatever feels tight."],
    items: [
      {
        exerciseId: "treadmill-walk",
        sets: 1,
        minutes: (m) => (m <= 1 ? 30 : 40),
        prescription: (m) => `${m <= 1 ? 30 : 40} min easy walk (outdoors or treadmill, 0–2% incline)`,
      },
      { exerciseId: "bird-dog", sets: 1 },
    ],
  },
  rest: {
    id: "rest",
    name: "Rest & Recovery",
    short: "Rest",
    kind: "rest",
    focus: "Full rest. Sleep, hydrate, prepare meals for the week.",
    warmup: [],
    cooldown: [],
    items: [],
  },
};

/** Index = JS getDay() (0 = Sunday). */
export const weeklySchedule: string[] = [
  "rest", // Sun
  "strength-a", // Mon
  "cardio-mobility", // Tue
  "strength-b", // Wed
  "cardio-mobility", // Thu
  "strength-a", // Fri
  "active-recovery", // Sat
];

export type Milestone = {
  month: number;
  title: string;
  weightRange: [number, number];
  goals: string[];
};

/**
 * Flexible milestones (about 0.5–1% of body weight per week early on, tapering).
 * These are guides, not deadlines.
 */
export const milestones: Milestone[] = [
  {
    month: 1,
    title: "Foundations",
    weightRange: [252, 257],
    goals: [
      "Get an updated fasting lipid panel and discuss results with your doctor.",
      "Learn every machine with 2 sets per exercise at an easy–moderate effort.",
      "Hit 3 strength days + 2 cardio days most weeks.",
      "Follow the breakfast + meal rotation 5+ days a week.",
    ],
  },
  {
    month: 2,
    title: "Consistency",
    weightRange: [248, 253],
    goals: [
      "Move to 3 sets on exercises that feel comfortable.",
      "Cardio walks up to 25 minutes.",
      "Average 7,000+ steps a day.",
      "Weigh in 3× per week, measure waist weekly.",
    ],
  },
  {
    month: 3,
    title: "Building strength",
    weightRange: [244, 250],
    goals: ["Repeat the InBody scan (same time of day, same prep).", "Add weight on most machines vs. week 1.", "Cardio walks up to 30 minutes."],
  },
  {
    month: 4,
    title: "Momentum",
    weightRange: [241, 248],
    goals: ["Repeat lipid testing if your doctor recommends it.", "Keep protein and fiber targets most days.", "Sleep 7–8 hours most nights."],
  },
  {
    month: 5,
    title: "Refine",
    weightRange: [238, 246],
    goals: ["Review the plan with your doctor/trainer before increasing intensity.", "Waist measurement trending down.", "Strength still improving."],
  },
  {
    month: 6,
    title: "Six-month check-in",
    weightRange: [235, 245],
    goals: ["InBody re-scan and compare with your original scan.", "Updated labs with your doctor.", "Plan the next 6 months."],
  },
];
