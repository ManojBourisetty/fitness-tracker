import { exerciseById, type Exercise } from "@/lib/data/exercises";
import { milestones, templates, type WorkoutTemplate } from "@/lib/data/program";
import { personalizeTemplate, scheduleFor, type PersonalItem } from "@/lib/personalizeWorkout";
import { addDays, addMonths, daysBetween, weekday } from "@/lib/date";
import { fmtLoad, roundLoad, unitsOf } from "@/lib/units";
import type { ExerciseLog, IsoDate, PlanAdjustment, PlanPrefs, ScheduleOverride, Settings, StrengthMode, WorkoutLog } from "@/lib/types";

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
  const m = Math.min(6, Math.max(1, programMonth(start, date)));
  return { ...milestones[m - 1], startDate: addMonths(start, m - 1), endDate: addDays(addMonths(start, m), -1) };
}

export function templateForDate(date: IsoDate, overrides: Record<IsoDate, ScheduleOverride>, prefs?: PlanPrefs): { template: WorkoutTemplate; override?: ScheduleOverride } {
  const o = overrides[date];
  if (o && templates[o.templateId]) return { template: personalizeTemplate(templates[o.templateId], prefs), override: o };
  return { template: personalizeTemplate(templates[scheduleFor(prefs)[weekday(date)]], prefs) };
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
  /** Set when this week's plan adjustment changed this exercise. */
  adjustNote?: string;
  /** From your setup, e.g. a joint-friendly tip. */
  note?: string;
};

/** Most recent completed logs for an exercise before `date`, newest first. */
export function historyFor(exerciseId: string, logs: Record<IsoDate, WorkoutLog>, before: IsoDate): { date: IsoDate; log: ExerciseLog }[] {
  return Object.values(logs)
    .filter((w) => w.date < before && w.exercises[exerciseId] && w.exercises[exerciseId].sets.some((s) => s.done))
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((w) => ({ date: w.date, log: w.exercises[exerciseId] }));
}

function strengthSets(week: number, settings: Settings, hist: { log: ExerciseLog }[], mode: StrengthMode): number {
  if (mode !== "progress") return 2;
  if (settings.setProgression === "hold-two") return 2;
  if (settings.setProgression === "three") return hist[0]?.log.difficulty === "hard" ? 2 : 3;
  if (week < 5) return 2;
  // From week 5: move to 3 sets only if the last two sessions weren't rated "hard".
  const recent = hist.slice(0, 2);
  if (recent.length < 2 || recent.some((h) => h.log.difficulty === "hard")) return 2;
  return 3;
}

function weightSuggestion(ex: Exercise, hist: { date: IsoDate; log: ExerciseLog }[], settings: Settings, mode: StrengthMode): { text: string; weight?: number } {
  if (ex.log !== "weight-reps") return { text: "" };
  const last = hist[0];
  if (!last) return { text: "First time: pick a weight you could lift about 15 times, and do 10–12 with good form. Record it." };
  const done = last.log.sets.filter((s) => s.done);
  const w = Math.max(...done.map((s) => s.weight ?? 0));
  const u = unitsOf(settings);
  const L = (lb: number) => fmtLoad(lb, u);
  if (w > 0 && mode === "deload") {
    const light = Math.max(roundLoad(settings.weightIncrementLb || 5, u), roundLoad(w * 0.9, u));
    return { text: `Lighter week (from your weekly check-in): use about ${L(light)} instead of ${L(w)}, 2 sets, smooth reps.`, weight: light };
  }
  if (w > 0 && mode === "hold") return { text: `Hold week (from your weekly check-in): stay at ${L(w)} for 2 sets — no increases this week.`, weight: w };
  const allTop = done.length > 0 && done.every((s) => (s.reps ?? 0) >= ex.repTop);
  if (allTop && last.log.difficulty !== "hard") {
    const next = roundLoad(w + settings.weightIncrementLb, u);
    return { text: `Last time you hit ${ex.repTop} reps on every set at ${L(w)}. Try ${L(next)} (or the next pin).`, weight: next };
  }
  if (last.log.difficulty === "hard") return { text: `Last time ${L(w)} felt hard. Stay at ${L(w)} (or go lighter) and focus on form.`, weight: w };
  return { text: `Stay at ${L(w)} and aim for ${ex.repTop} reps on every set before adding weight.`, weight: w };
}

export function planWorkout(
  date: IsoDate,
  start: IsoDate,
  template: WorkoutTemplate,
  settings: Settings,
  logs: Record<IsoDate, WorkoutLog>,
  adj?: PlanAdjustment
): PlannedExercise[] {
  const week = Math.max(1, programWeek(start, date));
  const month = Math.max(1, programMonth(start, date));
  const mode: StrengthMode = adj?.strengthMode ?? "progress";
  const cardioDelta = adj?.cardioDeltaMin ?? 0;
  let cardioAdjusted = false;
  return template.items.map((item) => {
    const ex = exerciseById[item.exerciseId];
    const hist = historyFor(ex.id, logs, date);
    const sets = item.sets ?? strengthSets(week, settings, hist, mode);
    let minutes = item.minutes?.(month);
    let prescription = item.prescription?.(month) ?? `${sets} × ${ex.reps}`;
    let adjustNote: string | undefined;
    // The weekly check-in's cardio change goes on the first timed block (the main walk).
    if (minutes != null && cardioDelta && !cardioAdjusted) {
      const base = minutes;
      minutes = Math.max(10, base + cardioDelta);
      cardioAdjusted = true;
      prescription = prescription.replace(/^\d+ min/, `${minutes} min`);
      adjustNote = `${cardioDelta > 0 ? "+" : ""}${minutes - base} min from your weekly check-in`;
    }
    const sug = weightSuggestion(ex, hist, settings, item.sets ? "progress" : mode);
    if (!item.sets && mode !== "progress") adjustNote = mode === "deload" ? "Lighter week from your weekly check-in" : "Hold week from your weekly check-in";
    const estimatedSec = minutes ? minutes * 60 : sets * ex.workSec + Math.max(0, sets - 1) * ex.restSec + 60;
    return { exercise: ex, sets, prescription, minutes, restSec: ex.restSec, estimatedSec, suggestion: sug.text, suggestedWeight: sug.weight, adjustNote, note: (item as PersonalItem).note };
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
