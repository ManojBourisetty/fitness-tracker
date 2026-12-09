"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import {
  BASELINE_TRIGLYCERIDES,
  DEFAULT_PROFILE,
  LEGACY_PROFILE,
  DEFAULT_SETTINGS,
  DEFAULT_TARGETS,
  MAIN_GOAL,
  OLD_MAIN_GOAL,
  ORIGINAL_SCAN,
} from "@/lib/data/baseline";
import { uid } from "@/lib/date";
import { storageAdapter } from "@/lib/storageAdapter";
import type {
  BodyMeasurement,
  DailyHabits,
  ExerciseLog,
  HabitKey,
  HealthReport,
  InBodyScan,
  IsoDate,
  LabResult,
  MealItem,
  MealSlot,
  NutritionTargets,
  PlanAdjustment,
  Profile,
  ScanValue,
  ScheduleOverride,
  Settings,
  WorkoutLog,
} from "@/lib/types";

/**
 * 2: six-month goal changed to under 100 kg (96–99 kg). Data saved by version 1
 * gets the new goal when it loads (also backups and synced copies).
 * 3: new accounts start blank and go through the setup wizard. Data saved
 * before that belongs to the original user: it keeps their profile, InBody
 * scan and lab baseline and is marked as already set up.
 */
export const DATA_VERSION = 3;
export const STORE_NAME = "my-fitness-journey";

export type AppData = {
  version: number;
  profile: Profile;
  targets: NutritionTargets;
  settings: Settings;
  scans: InBodyScan[];
  measurements: BodyMeasurement[];
  labs: LabResult[];
  workoutLogs: Record<IsoDate, WorkoutLog>;
  scheduleOverrides: Record<IsoDate, ScheduleOverride>;
  habits: Record<IsoDate, DailyHabits>;
  mealsEaten: Record<IsoDate, Partial<Record<MealSlot, boolean>>>;
  mealOverrides: Record<string, MealItem[]>;
  groceryChecks: Record<IsoDate, Record<string, boolean>>;
  prepChecks: Record<IsoDate, Record<string, boolean>>;
  videoOverrides: Record<string, string>;
  reports: HealthReport[];
  planAdjustments: PlanAdjustment[];
  dismissedLipidReminderOn?: IsoDate;
};

export function initialData(): AppData {
  return {
    version: DATA_VERSION,
    profile: DEFAULT_PROFILE,
    targets: DEFAULT_TARGETS,
    settings: DEFAULT_SETTINGS,
    scans: [],
    measurements: [],
    labs: [],
    workoutLogs: {},
    scheduleOverrides: {},
    habits: {},
    mealsEaten: {},
    mealOverrides: {},
    groceryChecks: {},
    prepChecks: {},
    videoOverrides: {},
    reports: [],
    planAdjustments: [],
  };
}

const emptyHabits = (): DailyHabits => ({ checks: {}, waterMl: 0 });

type Actions = {
  updateProfile: (p: Partial<Profile>) => void;
  updateTargets: (t: Partial<NutritionTargets>) => void;
  updateSettings: (s: Partial<Settings>) => void;

  addScan: (scan: Omit<InBodyScan, "id" | "createdAt" | "isOriginal">) => string;
  updateScanValue: (scanId: string, key: string, v: Partial<ScanValue>) => void;
  updateScan: (scanId: string, patch: Partial<Pick<InBodyScan, "date" | "time" | "notes" | "imageIds">>) => void;
  deleteScan: (scanId: string) => void;

  addMeasurement: (m: Omit<BodyMeasurement, "id" | "createdAt">) => void;
  deleteMeasurement: (id: string) => void;
  addLab: (l: Omit<LabResult, "id" | "createdAt">) => void;
  deleteLab: (id: string) => void;
  addReport: (r: Omit<HealthReport, "id" | "createdAt">) => void;
  deleteReport: (id: string) => void;
  applyAdjustment: (a: Omit<PlanAdjustment, "id" | "appliedAt">) => void;
  removeAdjustment: (id: string) => void;

  putWorkoutLog: (log: WorkoutLog) => void;
  updateWorkoutLog: (date: IsoDate, patch: Partial<WorkoutLog>) => void;
  updateExerciseLog: (date: IsoDate, exerciseId: string, patch: Partial<ExerciseLog>) => void;
  updateSet: (date: IsoDate, exerciseId: string, index: number, patch: Partial<ExerciseLog["sets"][number]>) => void;
  reschedule: (from: IsoDate, to: IsoDate, templateId: string) => void;
  clearOverride: (date: IsoDate) => void;

  updateHabits: (date: IsoDate, patch: Partial<DailyHabits>) => void;
  setCheck: (date: IsoDate, key: HabitKey, value: boolean) => void;

  setMealEaten: (date: IsoDate, slot: MealSlot, value: boolean) => void;
  setMealOverride: (mealId: string, items: MealItem[] | null) => void;
  setGroceryCheck: (week: IsoDate, id: string, v: boolean) => void;
  setPrepCheck: (week: IsoDate, id: string, v: boolean) => void;
  setVideoOverride: (exerciseId: string, videoId: string | null) => void;
  dismissLipidReminder: (date: IsoDate) => void;

  importData: (d: AppData) => void;
  resetAll: () => void;
};

export type Store = AppData & Actions;

export const useStore = create<Store>()(
  persist(
    (set, get) => ({
      ...initialData(),

      updateProfile: (p) => set((s) => ({ profile: { ...s.profile, ...p } })),
      updateTargets: (t) => set((s) => ({ targets: { ...s.targets, ...t } })),
      updateSettings: (x) => set((s) => ({ settings: { ...s.settings, ...x } })),

      addScan: (scan) => {
        const id = uid();
        set((s) => ({ scans: [...s.scans, { ...scan, id, isOriginal: false, createdAt: new Date().toISOString() }] }));
        return id;
      },
      updateScanValue: (scanId, key, v) =>
        set((s) => ({
          scans: s.scans.map((sc) =>
            sc.id !== scanId
              ? sc
              : { ...sc, values: { ...sc.values, [key]: { ...(sc.values[key] ?? { value: null, unit: "", verified: false }), ...v } } }
          ),
        })),
      updateScan: (scanId, patch) => set((s) => ({ scans: s.scans.map((sc) => (sc.id === scanId ? { ...sc, ...patch } : sc)) })),
      deleteScan: (scanId) => set((s) => ({ scans: s.scans.filter((sc) => sc.id !== scanId || sc.isOriginal) })),

      addMeasurement: (m) =>
        set((s) => ({ measurements: [...s.measurements, { ...m, id: uid(), createdAt: new Date().toISOString() }].sort((a, b) => a.date.localeCompare(b.date)) })),
      deleteMeasurement: (id) => set((s) => ({ measurements: s.measurements.filter((m) => m.id !== id) })),
      addLab: (l) => set((s) => ({ labs: [...s.labs, { ...l, id: uid(), createdAt: new Date().toISOString() }].sort((a, b) => a.date.localeCompare(b.date)) })),
      deleteLab: (id) => set((s) => ({ labs: s.labs.filter((l) => l.id !== id || l.isBaseline) })),
      addReport: (r) => set((s) => ({ reports: [...s.reports, { ...r, id: uid(), createdAt: new Date().toISOString() }].sort((a, b) => a.date.localeCompare(b.date)) })),
      deleteReport: (id) => set((s) => ({ reports: s.reports.filter((r) => r.id !== id) })),
      applyAdjustment: (a) =>
        set((s) => ({
          // One adjustment per effective week: re-applying replaces it.
          planAdjustments: [...s.planAdjustments.filter((x) => x.effectiveFrom !== a.effectiveFrom), { ...a, id: uid(), appliedAt: new Date().toISOString() }].sort((x, y) =>
            x.effectiveFrom.localeCompare(y.effectiveFrom)
          ),
        })),
      removeAdjustment: (id) => set((s) => ({ planAdjustments: s.planAdjustments.filter((x) => x.id !== id) })),

      putWorkoutLog: (log) => set((s) => ({ workoutLogs: { ...s.workoutLogs, [log.date]: log } })),
      updateWorkoutLog: (date, patch) =>
        set((s) => (s.workoutLogs[date] ? { workoutLogs: { ...s.workoutLogs, [date]: { ...s.workoutLogs[date], ...patch } } } : {})),
      updateExerciseLog: (date, exerciseId, patch) =>
        set((s) => {
          const w = s.workoutLogs[date];
          if (!w) return {};
          const ex = w.exercises[exerciseId] ?? { sets: [] };
          return { workoutLogs: { ...s.workoutLogs, [date]: { ...w, exercises: { ...w.exercises, [exerciseId]: { ...ex, ...patch } } } } };
        }),
      updateSet: (date, exerciseId, index, patch) => {
        const w = get().workoutLogs[date];
        if (!w) return;
        const ex = w.exercises[exerciseId] ?? { sets: [] };
        const sets = ex.sets.map((st, i) => (i === index ? { ...st, ...patch } : st));
        get().updateExerciseLog(date, exerciseId, { sets });
      },
      reschedule: (from, to, templateId) =>
        set((s) => {
          const fromLog = s.workoutLogs[from];
          const logs = { ...s.workoutLogs };
          logs[from] = { ...(fromLog ?? { date: from, templateId, elapsedSec: 0, exercises: {} }), status: "rescheduled", rescheduledTo: to };
          // The target day's own log (if any) no longer matches its new workout.
          if (logs[to] && logs[to].status !== "completed") delete logs[to];
          return { workoutLogs: logs, scheduleOverrides: { ...s.scheduleOverrides, [to]: { templateId, fromDate: from } } };
        }),
      clearOverride: (date) =>
        set((s) => {
          const o = { ...s.scheduleOverrides };
          const fromDate = o[date]?.fromDate;
          delete o[date];
          const logs = { ...s.workoutLogs };
          if (logs[date]?.status !== "completed") delete logs[date];
          if (fromDate && logs[fromDate]?.status === "rescheduled") delete logs[fromDate];
          return { scheduleOverrides: o, workoutLogs: logs };
        }),

      updateHabits: (date, patch) => set((s) => ({ habits: { ...s.habits, [date]: { ...(s.habits[date] ?? emptyHabits()), ...patch } } })),
      setCheck: (date, key, value) =>
        set((s) => {
          const h = s.habits[date] ?? emptyHabits();
          return { habits: { ...s.habits, [date]: { ...h, checks: { ...h.checks, [key]: value } } } };
        }),

      setMealEaten: (date, slot, value) => set((s) => ({ mealsEaten: { ...s.mealsEaten, [date]: { ...(s.mealsEaten[date] ?? {}), [slot]: value } } })),
      setMealOverride: (mealId, items) =>
        set((s) => {
          const o = { ...s.mealOverrides };
          if (items) o[mealId] = items;
          else delete o[mealId];
          return { mealOverrides: o };
        }),
      setGroceryCheck: (week, id, v) => set((s) => ({ groceryChecks: { ...s.groceryChecks, [week]: { ...(s.groceryChecks[week] ?? {}), [id]: v } } })),
      setPrepCheck: (week, id, v) => set((s) => ({ prepChecks: { ...s.prepChecks, [week]: { ...(s.prepChecks[week] ?? {}), [id]: v } } })),
      setVideoOverride: (exerciseId, videoId) =>
        set((s) => {
          const o = { ...s.videoOverrides };
          if (videoId) o[exerciseId] = videoId;
          else delete o[exerciseId];
          return { videoOverrides: o };
        }),
      dismissLipidReminder: (date) => set({ dismissedLipidReminderOn: date }),

      importData: (d) => set(withDefaults(d)),
      resetAll: () => set(initialData()),
    }),
    {
      name: STORE_NAME,
      // Loaded explicitly by startSync() once we know whose data to load.
      skipHydration: true,
      version: DATA_VERSION,
      // Upgrades happen in withDefaults (via merge), which sees the saved data's own version.
      migrate: (persisted) => persisted as Store,
      storage: createJSONStorage(() => storageAdapter),
      // Deep-merge nested objects so settings added in later versions get defaults.
      // Nothing saved yet → a brand-new user (not pre-versioning legacy data).
      merge: (persisted, current) => (persisted ? { ...current, ...withDefaults(persisted as Partial<AppData>) } : { ...current, ...initialData() }),
      partialize: (s) => {
        // Persist data only (no functions).
        const data: Partial<AppData> = {};
        for (const k of Object.keys(initialData()) as (keyof AppData)[]) (data as Record<string, unknown>)[k] = s[k];
        data.dismissedLipidReminderOn = s.dismissedLipidReminderOn;
        return data as AppData;
      },
    }
  )
);

/** Fill in any fields missing from older saved data or backups. */
export function withDefaults(d: Partial<AppData>): AppData {
  const base = initialData();
  const version = d.version ?? 1;
  const legacy = version < 3;
  const profile = { ...(legacy ? LEGACY_PROFILE : base.profile), ...d.profile };
  if (version < 2) {
    // v2: new six-month goal (under 100 kg).
    profile.goalWeightLow = LEGACY_PROFILE.goalWeightLow;
    profile.goalWeightHigh = LEGACY_PROFILE.goalWeightHigh;
    if (!profile.mainGoal || profile.mainGoal === OLD_MAIN_GOAL) profile.mainGoal = MAIN_GOAL;
  }
  if (legacy) profile.onboarded = true;
  return {
    ...base,
    ...(legacy ? { scans: [structuredClone(ORIGINAL_SCAN)], labs: [BASELINE_TRIGLYCERIDES] } : {}),
    ...d,
    profile,
    targets: { ...base.targets, ...d.targets },
    settings: { ...base.settings, ...d.settings },
    version: DATA_VERSION,
  };
}

export function exportData(): AppData {
  const s = useStore.getState();
  const data: Partial<AppData> = {};
  for (const k of Object.keys(initialData()) as (keyof AppData)[]) (data as Record<string, unknown>)[k] = s[k];
  data.dismissedLipidReminderOn = s.dismissedLipidReminderOn;
  return data as AppData;
}

export function isAppData(x: unknown): x is AppData {
  if (!x || typeof x !== "object") return false;
  const o = x as Record<string, unknown>;
  return typeof o.version === "number" && typeof o.profile === "object" && Array.isArray(o.scans) && Array.isArray(o.measurements);
}
