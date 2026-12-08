import { exerciseById, type Exercise } from "@/lib/data/exercises";
import { milestones, templates, weeklySchedule, type WorkoutTemplate } from "@/lib/data/program";
import { addDays, addMonths, daysBetween, weekday } from "@/lib/date";
import type { ExerciseLog, IsoDate, ScheduleOverride, Settings, WorkoutLog } from "@/lib/types";

export const PROGRAM_WEEKS = 26;

/** 1-based program week (0 = before start). */
export function programWeek(start: IsoDate, date: IsoDate): number {
  const d = daysBetween(start, date);
  if (d < 0) return 0;
  return Math.floor(d / 7) + 1;
}

/** 1-based calendar month of the program, clamped to 1..6 (0 before start). */
export function programMonth(start: IsoDate, date: IsoDate): number {
  if (date < start) return 0;
  for (let m = 1; m <= 6; m++) if (date < addMonths(start, m)) return m;
  return 6;
}

export function programEnd(start: IsoDate): IsoDate {
  return addMonths(start, 6);
}

export function milestoneFor(start: IsoDate, date: IsoDate) {
  const m = Math.max(1, programMonth(start, date));
  return { ...milestones[m - 1], startDate: addMonths(start, m - 1), endDate: addDays(addMonths(start, m), -1) };
}

export function templateForDate(date: IsoDate, overrides: Record<IsoDate, ScheduleOverride>): { template: WorkoutTemplate; override?: ScheduleOverride } {
  const o = overrides[date];
  if (o && templates[o.templateId]) return { template: templates[o.templateId], override: o };
  return { template: templates[weeklySchedule[weekday(date)]] };
}

export type PlannedExercise = {
  exercise: Exercise;
  sets: number;
  prescription: string;
  minutes?: number;
  restSec: number;
  estimatedSec: number;
  suggestion: string;
  suggestedWeight?: number;
};

/** Most recent completed logs for an exercise before `date`, newest first. */
export function historyFor(exerciseId: string, logs: Record<IsoDate, WorkoutLog>, before: IsoDate): { date: IsoDate; log: ExerciseLog }[] {
  return Object.values(logs)
    .filter((w) => w.date < before && w.exercises[exerciseId] && w.exercises[exerciseId].sets.some((s) => s.done))
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((w) => ({ date: w.date, log: w.exercises[exerciseId] }));
}

function strengthSets(week: number, settings: Settings, hist: { log: ExerciseLog }[]): number {
  if (settings.setProgression === "hold-two" || week < 5) return 2;
  // From week 5: move to 3 sets only if the last two sessions weren't rated "hard".
  const recent = hist.slice(0, 2);
  if (recent.length < 2 || recent.some((h) => h.log.difficulty === "hard")) return 2;
  return 3;
}

function weightSuggestion(ex: Exercise, hist: { date: IsoDate; log: ExerciseLog }[], settings: Settings): { text: string; weight?: number } {
  if (ex.log !== "weight-reps") return { text: "" };
  const last = hist[0];
  if (!last) return { text: "First time: pick a weight you could lift about 15 times, and do 10–12 with good form. Record it." };
  const done = last.log.sets.filter((s) => s.done);
  const w = Math.max(...done.map((s) => s.weight ?? 0));
  const allTop = done.length > 0 && done.every((s) => (s.reps ?? 0) >= ex.repTop);
  if (allTop && last.log.difficulty !== "hard") {
    const next = w + settings.weightIncrementLb;
    return { text: `Last time you hit ${ex.repTop} reps on every set at ${w} lb. Try ${next} lb (or the next pin).`, weight: next };
  }
  if (last.log.difficulty === "hard") return { text: `Last time ${w} lb felt hard. Stay at ${w} lb (or go lighter) and focus on form.`, weight: w };
  return { text: `Stay at ${w} lb and aim for ${ex.repTop} reps on every set before adding weight.`, weight: w };
}

export function planWorkout(
  date: IsoDate,
  start: IsoDate,
  template: WorkoutTemplate,
  settings: Settings,
  logs: Record<IsoDate, WorkoutLog>
): PlannedExercise[] {
  const week = Math.max(1, programWeek(start, date));
  const month = Math.max(1, programMonth(start, date));
  return template.items.map((item) => {
    const ex = exerciseById[item.exerciseId];
    const hist = historyFor(ex.id, logs, date);
    const sets = item.sets ?? strengthSets(week, settings, hist);
    const minutes = item.minutes?.(month);
    const prescription = item.prescription?.(month) ?? `${sets} × ${ex.reps}`;
    const sug = weightSuggestion(ex, hist, settings);
    const estimatedSec = minutes ? minutes * 60 : sets * ex.workSec + Math.max(0, sets - 1) * ex.restSec + 60;
    return { exercise: ex, sets, prescription, minutes, restSec: ex.restSec, estimatedSec, suggestion: sug.text, suggestedWeight: sug.weight };
  });
}

export function estimateMinutes(plan: PlannedExercise[], template: WorkoutTemplate): number {
  if (template.kind === "rest") return 0;
  const warm = template.warmup.length ? 8 : 0;
  const cool = template.cooldown.length ? 7 : 0;
  return Math.round(plan.reduce((a, p) => a + p.estimatedSec, 0) / 60 + warm + cool);
}

export function emptyLog(date: IsoDate, templateId: string, plan: PlannedExercise[]): WorkoutLog {
  return {
    date,
    templateId,
    status: "planned",
    elapsedSec: 0,
    exercises: Object.fromEntries(
      plan.map((p) => [
        p.exercise.id,
        {
          sets: Array.from({ length: p.sets }, () => ({
            done: false,
            weight: p.suggestedWeight,
            minutes: p.minutes,
          })),
        },
      ])
    ),
  };
}
