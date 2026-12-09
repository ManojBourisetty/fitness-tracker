/**
 * Adapts the base program to the setup answers, the way apps like Fitbod or
 * JEFIT do: weekly schedule from training days, exercise versions for your
 * equipment, gentler swaps for sore joints, and fewer exercises for short
 * sessions. With no setup answers (the original user) nothing changes.
 */
import { weeklySchedule, type TemplateItem, type WorkoutTemplate } from "@/lib/data/program";
import type { Limitation, PlanPrefs, TrainingLocation } from "@/lib/types";

/** Index = JS getDay() (0 = Sunday). Days per week counts strength + cardio sessions. */
const SCHEDULES: Record<number, string[]> = {
  2: ["rest", "strength-a", "rest", "rest", "strength-b", "rest", "active-recovery"],
  3: ["rest", "strength-a", "rest", "strength-b", "rest", "strength-a", "active-recovery"],
  4: ["rest", "strength-a", "cardio-mobility", "strength-b", "rest", "strength-a", "active-recovery"],
  5: weeklySchedule,
  6: ["rest", "strength-a", "cardio-mobility", "strength-b", "cardio-mobility", "strength-a", "strength-b"],
};

export function scheduleFor(prefs?: PlanPrefs): string[] {
  if (!prefs) return weeklySchedule;
  return SCHEDULES[Math.min(6, Math.max(2, Math.round(prefs.daysPerWeek)))];
}

const SWAP: Record<Exclude<TrainingLocation, "gym">, Record<string, string>> = {
  home: {
    "leg-press": "goblet-squat",
    "chest-press": "db-floor-press",
    "lat-pulldown": "db-row",
    "seated-leg-curl": "db-rdl",
    "seated-cable-row": "db-row",
    "incline-chest-press": "incline-push-up",
    "leg-extension": "split-squat",
    "treadmill-walk": "brisk-walk",
    "stationary-bike": "step-ups",
  },
  bodyweight: {
    "leg-press": "bodyweight-squat",
    "goblet-squat": "split-squat",
    "chest-press": "incline-push-up",
    "incline-chest-press": "incline-push-up",
    "lat-pulldown": "doorway-row",
    "seated-cable-row": "doorway-row",
    "seated-leg-curl": "glute-bridge",
    "hip-thrust": "glute-bridge",
    "leg-extension": "bodyweight-squat",
    "treadmill-walk": "brisk-walk",
    "stationary-bike": "step-ups",
  },
};

/** Gentler options for a sore joint: a swap (or null to drop it) and a note. */
const JOINT: Record<Limitation, { swap: Record<string, string | null>; note: Record<string, string> }> = {
  knees: {
    swap: { "leg-extension": null, "split-squat": null, "step-ups": "stationary-bike" },
    note: {
      "leg-press": "Knees: keep the range pain-free; don't lock out.",
      "goblet-squat": "Knees: squat only as deep as is pain-free (sit to a bench).",
      "bodyweight-squat": "Knees: use a higher chair if needed.",
    },
  },
  lowerBack: {
    swap: { "db-rdl": "glute-bridge" },
    note: {
      "leg-press": "Lower back: keep your hips on the seat; stop before your lower back lifts.",
      "goblet-squat": "Lower back: keep your chest up and the range comfortable.",
      "seated-cable-row": "Lower back: sit tall; don't rock.",
      "db-row": "Lower back: support yourself well on the chair.",
    },
  },
  shoulders: {
    swap: { "incline-chest-press": "chest-press" },
    note: {
      "chest-press": "Shoulders: lighter weight, elbows about 45° from your body, stop before pain.",
      "db-floor-press": "Shoulders: palms facing each other is easiest.",
      "incline-push-up": "Shoulders: use a higher surface.",
      "lat-pulldown": "Shoulders: pull to the upper chest only; never behind the neck.",
    },
  },
};

export type PersonalItem = TemplateItem & { note?: string };

/** The template's exercises for this person. */
export function personalizeTemplate(template: WorkoutTemplate, prefs?: PlanPrefs): WorkoutTemplate & { items: PersonalItem[] } {
  if (!prefs) return template;
  let items: PersonalItem[] = template.items.map((it) => {
    const id = prefs.location === "gym" ? it.exerciseId : (SWAP[prefs.location][it.exerciseId] ?? it.exerciseId);
    return { ...it, exerciseId: id };
  });
  // Shoulder swap to the gym chest press only makes sense in the gym.
  for (const lim of prefs.limitations) {
    const j = JOINT[lim];
    items = items.flatMap((it) => {
      if (!(it.exerciseId in j.swap)) return [it];
      const to = j.swap[it.exerciseId];
      if (to === null) return [];
      if (to === "chest-press" && prefs.location !== "gym") return [it];
      if (to === "stationary-bike" && prefs.location !== "gym") return [{ ...it, exerciseId: "brisk-walk" }];
      return [{ ...it, exerciseId: to }];
    });
    items = items.map((it) => (j.note[it.exerciseId] ? { ...it, note: [it.note, j.note[it.exerciseId]].filter(Boolean).join(" ") } : it));
  }
  // Drop duplicates created by swaps (keep the first).
  const seen = new Set<string>();
  items = items.filter((it) => (seen.has(it.exerciseId) ? false : (seen.add(it.exerciseId), true)));

  // Session length.
  if (prefs.sessionMinutes === 30) {
    if (template.kind === "strength") {
      const strength = items.filter((it) => !it.sets);
      const core = items.find((it) => it.sets);
      items = [...strength.slice(0, 3), ...(core ? [core] : [])];
    } else if (template.kind === "cardio") {
      items = items.filter((_, i) => i !== 1).map((it, i) => (i === 0 && it.minutes ? { ...it, minutes: (m) => Math.min(20, it.minutes!(m)), prescription: (m) => it.prescription!(m).replace(/^\d+ min/, `${Math.min(20, it.minutes!(m))} min`) } : it));
    }
  } else if (prefs.sessionMinutes === 60 && template.kind === "strength") {
    const cardio = prefs.location === "gym" ? "stationary-bike" : "brisk-walk";
    items = [...items, { exerciseId: cardio, sets: 1, minutes: () => 10, prescription: () => "10 min easy cardio finisher" }];
  }
  const noGym = (t: string) => (prefs.location === "gym" ? t : t.replace(/easy treadmill walk or bike|easy bike or treadmill walk|easy treadmill walk|slow treadmill walk( \([^)]*\))?/gi, "easy walk or marching in place"));
  return { ...template, items, warmup: template.warmup.map(noGym), cooldown: template.cooldown.map(noGym) };
}
