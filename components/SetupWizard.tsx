"use client";

import { useMemo, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, Check, Dumbbell } from "lucide-react";
import { Button, Card, Field, Input, Notice, cn } from "@/components/ui";
import { todayIso } from "@/lib/date";
import {
  ACTIVITY_LABEL,
  AVOID_LABEL,
  DIET_LABEL,
  EXPERIENCE_LABEL,
  GOAL_LABEL,
  HEALTH_LABEL,
  LIMITATION_LABEL,
  LOCATION_LABEL,
  PACE_LABEL,
  applyPlan,
  bmi,
  calculatePlan,
} from "@/lib/plan";
import { startWeight } from "@/lib/progress";
import { useStore } from "@/lib/store";
import type { ActivityLevel, Avoid, Diet, Experience, GoalType, HealthFlag, Limitation, Pace, PlanPrefs, Sex, TrainingLocation } from "@/lib/types";
import { CM_PER_IN, LB_PER_KG, type Units } from "@/lib/units";

/* ------------------------------ choices ------------------------------ */

function Choice<T extends string | number>({
  label,
  value,
  onChange,
  options,
  columns = 1,
}: {
  label: string;
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string; hint?: string }[];
  columns?: 1 | 2 | 3;
}) {
  return (
    <div role="radiogroup" aria-label={label} className={cn("grid gap-2", columns === 2 && "sm:grid-cols-2", columns === 3 && "grid-cols-3")}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={String(o.value)}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.value)}
            className={cn(
              "flex min-h-12 items-center gap-3 rounded-xl border px-3 py-2 text-left transition",
              on ? "border-primary bg-primary-soft" : "border-border bg-surface hover:bg-surface-2"
            )}
          >
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">{o.label}</span>
              {o.hint && <span className="block text-xs text-muted">{o.hint}</span>}
            </span>
            {on && <Check className="h-5 w-5 shrink-0 text-primary" aria-hidden />}
          </button>
        );
      })}
    </div>
  );
}

function Multi<T extends string>({ label, values, onChange, options }: { label: string; values: T[]; onChange: (v: T[]) => void; options: { value: T; label: string }[] }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => {
        const on = values.includes(o.value);
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(on ? values.filter((v) => v !== o.value) : [...values, o.value])}
            className={cn("min-h-11 rounded-full border px-4 text-sm font-semibold", on ? "border-primary bg-primary-soft text-primary-strong" : "border-border bg-surface text-muted")}
          >
            {on && <Check className="-ml-1 mr-1 inline h-4 w-4" aria-hidden />}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

const entries = <K extends string, V>(r: Record<K, V>) => Object.entries(r) as [K, V][];

/* ------------------------------- state ------------------------------- */

type Draft = {
  name: string;
  sex: Sex | "";
  age: string;
  weightUnit: Units["weight"];
  lengthUnit: Units["length"];
  heightCm: string;
  heightFt: string;
  heightInch: string;
  weight: string;
  goal: GoalType;
  target: string;
  pace: Pace;
  activity: ActivityLevel;
  experience: Experience;
  location: TrainingLocation;
  daysPerWeek: number;
  sessionMinutes: 30 | 45 | 60;
  limitations: Limitation[];
  diet: Diet;
  avoid: Avoid[];
  snacks: boolean;
  health: HealthFlag[];
  noHealth: boolean;
};

const STEPS = ["About you", "Your goal", "Daily activity", "Training", "Food", "Health check", "Your plan"] as const;

const num = (s: string) => {
  const n = parseFloat(s.replace(",", "."));
  return Number.isFinite(n) ? n : NaN;
};
const r1 = (n: number) => Math.round(n * 10) / 10;

/**
 * The setup questionnaire (like MyFitnessPal / MacroFactor / HealthifyMe
 * onboarding). Answers build the calorie and macro targets, the meal plan
 * (diet, foods to avoid, snacks) and the workout plan (days, place, time,
 * experience, joints). Used for new accounts and from Profile → Update my plan.
 */
export function SetupWizard({ mode = "new", onDone }: { mode?: "new" | "update"; onDone?: () => void }) {
  const data = useStore();
  const { profile, settings } = data;
  const prev = profile.prefs;

  const [step, setStep] = useState(0);
  const [error, setError] = useState("");
  const [d, setD] = useState<Draft>(() => {
    const wu = settings.weightUnit ?? "kg";
    const lu = settings.lengthUnit ?? "cm";
    const w = (lb: number) => String(r1(wu === "kg" ? lb / LB_PER_KG : lb));
    const known = mode === "update";
    const latest = [...data.measurements].reverse().find((m) => m.weightLb != null)?.weightLb;
    const curLb = latest ?? (known ? startWeight(data) : 0);
    const h = profile.heightIn;
    return {
      name: known ? profile.name : profile.name === "You" ? "" : profile.name,
      sex: known ? profile.sex : "",
      age: known && profile.age ? String(profile.age) : "",
      weightUnit: mode === "new" && !prev ? "kg" : wu,
      lengthUnit: mode === "new" && !prev ? "cm" : lu,
      heightCm: known ? String(Math.round(h * CM_PER_IN)) : "",
      heightFt: known ? String(Math.floor(h / 12)) : "",
      heightInch: known ? String(Math.round(h % 12)) : "",
      weight: curLb ? w(curLb) : "",
      goal: prev?.goal ?? "lose",
      target: prev?.targetWeightLb ? w(prev.targetWeightLb) : known && profile.longTermGoalWeight ? w(profile.longTermGoalWeight) : known && profile.goalWeightHigh ? w(profile.goalWeightHigh) : "",
      pace: prev?.pace ?? "steady",
      activity: prev?.activity ?? "sedentary",
      experience: prev?.experience ?? "beginner",
      location: prev?.location ?? "gym",
      daysPerWeek: prev?.daysPerWeek ?? (known ? 5 : 3),
      sessionMinutes: prev?.sessionMinutes ?? (known ? 60 : 45),
      limitations: prev?.limitations ?? [],
      diet: prev?.diet ?? "nonveg",
      avoid: prev?.avoid ?? [],
      snacks: prev?.snacks ?? true,
      health: prev?.health ?? [],
      noHealth: prev ? prev.health.length === 0 : false,
    };
  });
  const set = (p: Partial<Draft>) => {
    setError("");
    setD((x) => ({ ...x, ...p }));
  };

  // Canonical values (lb / in).
  const toLb = (s: string) => (d.weightUnit === "kg" ? num(s) * LB_PER_KG : num(s));
  const heightIn = d.lengthUnit === "cm" ? num(d.heightCm) / CM_PER_IN : num(d.heightFt) * 12 + (num(d.heightInch) || 0);
  const weightLb = toLb(d.weight);
  const targetLb = d.goal === "maintain" ? weightLb : toLb(d.target);
  const sex: Sex = d.sex || "unspecified";
  const age = Math.round(num(d.age));

  const prefs: PlanPrefs = useMemo(
    () => ({
      goal: d.goal,
      pace: d.pace,
      targetWeightLb: targetLb,
      startWeightLb: mode === "update" && prev?.startWeightLb ? prev.startWeightLb : mode === "update" ? startWeight(data) : weightLb,
      activity: d.activity,
      experience: d.experience,
      location: d.location,
      daysPerWeek: d.daysPerWeek,
      sessionMinutes: d.sessionMinutes,
      limitations: d.limitations,
      diet: d.diet,
      avoid: d.avoid,
      snacks: d.snacks,
      health: d.health,
      completedAt: new Date().toISOString(),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [d, targetLb, weightLb, mode]
  );

  /** Validation for the current step: an error message, or "". */
  const check = (i: number): string => {
    if (i === 0) {
      if (!d.name.trim()) return "Please enter your name.";
      if (!d.sex) return "Please choose an option for sex — it changes the calorie formula.";
      if (!(age >= 18 && age <= 90)) return "Age must be between 18 and 90. This app's plans are designed for adults.";
      if (!(heightIn >= 48 && heightIn <= 90)) return d.lengthUnit === "cm" ? "Enter a height between 122 and 228 cm." : "Enter a height between 4 ft and 7 ft 6 in.";
    }
    if (i === 1) {
      const [lo, hi] = d.weightUnit === "kg" ? [30, 320] : [70, 700];
      if (!(num(d.weight) >= lo && num(d.weight) <= hi)) return `Enter your current weight (${lo}–${hi} ${d.weightUnit}).`;
      if (d.goal !== "maintain") {
        if (!Number.isFinite(targetLb)) return "Enter a target weight.";
        if (d.goal === "lose" && targetLb >= weightLb) return "For fat loss, the target should be below your current weight.";
        if (d.goal === "gain" && targetLb < weightLb) return "For muscle gain, the target should be at or above your current weight.";
        if (bmi(targetLb, heightIn) < 18.5) return `That target is below a healthy weight for your height (BMI under 18.5). Try ${Math.ceil((18.5 * (heightIn * CM_PER_IN / 100) ** 2) * (d.weightUnit === "kg" ? 1 : LB_PER_KG))} ${d.weightUnit} or more.`;
      }
    }
    if (i === 5 && !d.noHealth && d.health.length === 0) return 'Tick any that apply, or choose "None of these".';
    return "";
  };

  const next = () => {
    const e = check(step);
    if (e) return setError(e);
    setStep((s) => Math.min(STEPS.length - 1, s + 1));
    window.scrollTo?.({ top: 0 });
  };
  const back = () => {
    setError("");
    setStep((s) => Math.max(0, s - 1));
  };

  const plan = step === STEPS.length - 1 ? calculatePlan({ sex, age, heightIn, weightLb }, prefs) : null;
  const fmtW = (lb: number) => `${r1(d.weightUnit === "kg" ? lb / LB_PER_KG : lb)} ${d.weightUnit}`;

  const finish = () => {
    const today = todayIso();
    const res = applyPlan({ name: d.name.trim(), sex, age, heightIn, weightLb }, prefs, today, mode === "update" ? profile.programStart : undefined);
    const st = useStore.getState();
    st.updateProfile(res.profile);
    st.updateTargets(res.targets);
    st.updateSettings({ ...res.settings, weightUnit: d.weightUnit, lengthUnit: d.lengthUnit });
    const loggedToday = st.measurements.find((m) => m.date === today && m.weightLb != null);
    if (!loggedToday || Math.abs(loggedToday.weightLb! - weightLb) > 0.05) st.addMeasurement({ date: today, weightLb, note: mode === "new" ? "Starting weight (setup)" : "Plan update" });
    onDone?.();
  };

  let body: ReactNode = null;
  if (step === 0)
    body = (
      <div className="space-y-4">
        <Field label="First name">
          <Input value={d.name} onChange={(e) => set({ name: e.target.value })} autoComplete="given-name" data-testid="setup-name" />
        </Field>
        <div>
          <span className="mb-1 block text-sm font-medium text-muted">Sex</span>
          <Choice
            label="Sex"
            columns={3}
            value={d.sex}
            onChange={(v) => set({ sex: v })}
            options={[
              { value: "male" as const, label: "Male" },
              { value: "female" as const, label: "Female" },
              { value: "unspecified" as const, label: "Prefer not to say" },
            ]}
          />
          <span className="mt-1 block text-xs text-faint">Used only for the calorie formula (BMR) and minimum intake.</span>
        </div>
        <Field label="Age">
          <Input inputMode="numeric" value={d.age} onChange={(e) => set({ age: e.target.value })} data-testid="setup-age" />
        </Field>
        <div>
          <span className="mb-1 block text-sm font-medium text-muted">Units</span>
          <div className="grid grid-cols-2 gap-2">
            <Choice label="Weight unit" columns={2} value={d.weightUnit} onChange={(v) => set({ weightUnit: v })} options={[{ value: "kg" as const, label: "kg" }, { value: "lb" as const, label: "lb" }]} />
            <Choice label="Height unit" columns={2} value={d.lengthUnit} onChange={(v) => set({ lengthUnit: v })} options={[{ value: "cm" as const, label: "cm" }, { value: "in" as const, label: "ft / in" }]} />
          </div>
        </div>
        {d.lengthUnit === "cm" ? (
          <Field label="Height (cm)">
            <Input inputMode="decimal" value={d.heightCm} onChange={(e) => set({ heightCm: e.target.value })} data-testid="setup-height" />
          </Field>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            <Field label="Height (ft)">
              <Input inputMode="numeric" value={d.heightFt} onChange={(e) => set({ heightFt: e.target.value })} />
            </Field>
            <Field label="(in)">
              <Input inputMode="numeric" value={d.heightInch} onChange={(e) => set({ heightInch: e.target.value })} />
            </Field>
          </div>
        )}
      </div>
    );
  if (step === 1)
    body = (
      <div className="space-y-4">
        <Field label={`Current weight (${d.weightUnit})`} hint="Morning weight, after the bathroom, before eating.">
          <Input inputMode="decimal" value={d.weight} onChange={(e) => set({ weight: e.target.value })} data-testid="setup-weight" />
        </Field>
        <div>
          <span className="mb-1 block text-sm font-medium text-muted">Main goal</span>
          <Choice
            label="Main goal"
            value={d.goal}
            onChange={(v) => set({ goal: v })}
            options={[
              { value: "lose" as const, label: GOAL_LABEL.lose, hint: "Lose weight, keep muscle" },
              { value: "maintain" as const, label: GOAL_LABEL.maintain, hint: "Same weight, fitter and stronger" },
              { value: "gain" as const, label: GOAL_LABEL.gain, hint: "Small surplus, strength focus" },
            ]}
          />
        </div>
        {d.goal !== "maintain" && (
          <>
            <Field label={`Target weight (${d.weightUnit})`} hint="Your long-term goal. The six-month plan works toward it at a safe pace.">
              <Input inputMode="decimal" value={d.target} onChange={(e) => set({ target: e.target.value })} data-testid="setup-target" />
            </Field>
            <div>
              <span className="mb-1 block text-sm font-medium text-muted">Pace</span>
              <Choice
                label="Pace"
                value={d.pace}
                onChange={(v) => set({ pace: v })}
                options={(["relaxed", "steady", "faster"] as Pace[]).map((p) => ({
                  value: p,
                  label: PACE_LABEL[p],
                  hint:
                    d.goal === "lose"
                      ? { relaxed: "≈0.25% of body weight a week — easiest to stick to", steady: "≈0.5% a week — the usual sweet spot", faster: "≈0.75% a week — hungrier; best with plenty of weight to lose" }[p]
                      : { relaxed: "+150 kcal a day — least fat gain", steady: "+250 kcal a day", faster: "+350 kcal a day — for beginners gaining quickly" }[p],
                }))}
              />
            </div>
          </>
        )}
      </div>
    );
  if (step === 2)
    body = (
      <div className="space-y-2">
        <p className="text-sm text-muted">Outside of workouts, how active is a normal day?</p>
        <Choice label="Daily activity" value={d.activity} onChange={(v) => set({ activity: v })} options={entries(ACTIVITY_LABEL).map(([value, l]) => ({ value, ...l }))} />
      </div>
    );
  if (step === 3)
    body = (
      <div className="space-y-4">
        <div>
          <span className="mb-1 block text-sm font-medium text-muted">Experience</span>
          <Choice label="Experience" value={d.experience} onChange={(v) => set({ experience: v })} options={entries(EXPERIENCE_LABEL).map(([value, l]) => ({ value, ...l }))} />
        </div>
        <div>
          <span className="mb-1 block text-sm font-medium text-muted">Where you&apos;ll train</span>
          <Choice label="Where you'll train" value={d.location} onChange={(v) => set({ location: v })} options={entries(LOCATION_LABEL).map(([value, l]) => ({ value, ...l }))} />
        </div>
        <div>
          <span className="mb-1 block text-sm font-medium text-muted">Workouts per week</span>
          <Choice label="Workouts per week" columns={3} value={d.daysPerWeek} onChange={(v) => set({ daysPerWeek: v })} options={[2, 3, 4, 5, 6].map((n) => ({ value: n, label: `${n} days` }))} />
        </div>
        <div>
          <span className="mb-1 block text-sm font-medium text-muted">Time per workout</span>
          <Choice label="Time per workout" columns={3} value={d.sessionMinutes} onChange={(v) => set({ sessionMinutes: v })} options={([30, 45, 60] as const).map((n) => ({ value: n, label: `${n} min` }))} />
        </div>
        <div>
          <span className="mb-1 block text-sm font-medium text-muted">Joints to go easy on (optional)</span>
          <Multi label="Joints to go easy on" values={d.limitations} onChange={(v) => set({ limitations: v })} options={entries(LIMITATION_LABEL).map(([value, label]) => ({ value, label }))} />
          <span className="mt-1 block text-xs text-faint">Exercises are swapped for joint-friendly versions. See a physio for pain that persists.</span>
        </div>
      </div>
    );
  if (step === 4)
    body = (
      <div className="space-y-4">
        <div>
          <span className="mb-1 block text-sm font-medium text-muted">What you eat</span>
          <Choice label="Diet" columns={2} value={d.diet} onChange={(v) => set({ diet: v })} options={entries(DIET_LABEL).map(([value, l]) => ({ value, ...l }))} />
        </div>
        <div>
          <span className="mb-1 block text-sm font-medium text-muted">Allergies or foods to avoid (optional)</span>
          <Multi label="Foods to avoid" values={d.avoid} onChange={(v) => set({ avoid: v })} options={entries(AVOID_LABEL).map(([value, label]) => ({ value, label }))} />
          <span className="mt-1 block text-xs text-faint">Meals swap these out automatically. For a serious allergy, still check every label.</span>
        </div>
        <div>
          <span className="mb-1 block text-sm font-medium text-muted">Meals a day</span>
          <Choice
            label="Meals a day"
            columns={2}
            value={d.snacks ? "y" : "n"}
            onChange={(v) => set({ snacks: v === "y" })}
            options={[
              { value: "y", label: "3 meals + 2 snacks", hint: "Smaller meals, steadier hunger" },
              { value: "n", label: "3 meals", hint: "Bigger meals, no snacks" },
            ]}
          />
        </div>
      </div>
    );
  if (step === 5)
    body = (
      <div className="space-y-3">
        <p className="text-sm text-muted">A short safety screen, like the PAR-Q used by gyms. Tick any that apply to you.</p>
        <Multi
          label="Health screening"
          values={d.health}
          onChange={(v) => set({ health: v, noHealth: v.length ? false : d.noHealth })}
          options={entries(HEALTH_LABEL).map(([value, label]) => ({ value, label }))}
        />
        <button
          type="button"
          aria-pressed={d.noHealth}
          onClick={() => set({ noHealth: !d.noHealth, health: [] })}
          className={cn("min-h-11 rounded-full border px-4 text-sm font-semibold", d.noHealth ? "border-primary bg-primary-soft text-primary-strong" : "border-border bg-surface text-muted")}
        >
          {d.noHealth && <Check className="-ml-1 mr-1 inline h-4 w-4" aria-hidden />}
          None of these
        </button>
        {d.health.length > 0 && (
          <Notice tone="warn" title="Check with your doctor first">
            Please get your doctor&apos;s OK before starting. Your plan stays at moderate intensity until you record medical clearance in Profile → Safety.
            {d.health.includes("pregnant") && " During pregnancy or soon after birth, calorie deficits aren't advised — choose \"Maintain\" and follow your doctor's or midwife's advice."}
          </Notice>
        )}
      </div>
    );
  if (step === 6 && plan)
    body = (
      <div className="space-y-4" data-testid="setup-summary">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Big label="Calories" value={plan.calories.toLocaleString()} sub="kcal / day" testId="plan-calories" />
          <Big label="Protein" value={`${plan.protein} g`} sub="per day" />
          <Big label="Carbs" value={`${plan.carbs} g`} sub="per day" />
          <Big label="Fat" value={`${plan.fat} g`} sub="per day" />
        </div>
        <ul className="space-y-1.5 text-sm">
          <Row k="Maintenance (estimate)" v={`${plan.maintenance.toLocaleString()} kcal`} />
          {d.goal !== "maintain" && <Row k={d.goal === "lose" ? "Daily deficit" : "Daily surplus"} v={`${Math.abs(plan.deficit).toLocaleString()} kcal`} />}
          {d.goal !== "maintain" && <Row k="Expected change" v={`${plan.weeklyChangeLb < 0 ? "−" : "+"}${fmtW(Math.abs(plan.weeklyChangeLb))} / week`} />}
          <Row k="Six-month goal range" v={`${fmtW(plan.sixMonthLow)} – ${fmtW(plan.sixMonthHigh)}`} />
          {plan.weeksToTarget != null && d.goal !== "maintain" && <Row k="Time to target" v={`≈ ${plan.weeksToTarget <= 26 ? `${plan.weeksToTarget} weeks` : `${Math.round(plan.weeksToTarget / 4.345)} months`}`} />}
          <Row k="Workouts" v={`${d.daysPerWeek} × ${d.sessionMinutes} min, ${LOCATION_LABEL[d.location].label.toLowerCase()}`} />
          <Row k="Meals" v={`${DIET_LABEL[d.diet].label}${d.avoid.length ? `, no ${d.avoid.map((a) => AVOID_LABEL[a].split(" ")[0].toLowerCase()).join(", ")}` : ""}${d.snacks ? ", 3 meals + 2 snacks" : ", 3 meals"}`} />
          <Row k="Water / steps" v={`${(plan.waterMl / 1000).toFixed(plan.waterMl % 1000 ? 2 : 0)} L · ${plan.steps.toLocaleString()} steps`} />
          <Row k="Fiber" v={`${plan.fiber} g`} />
        </ul>
        {plan.notes.map((n) => (
          <Notice key={n} tone="info">
            {n}
          </Notice>
        ))}
        <p className="text-xs text-faint">
          Estimates from the Mifflin-St Jeor equation and your answers. The weekly check-in fine-tunes them from your real weigh-ins. This is a wellness tool, not medical advice — review targets with your
          doctor or dietitian if you have a health condition.
        </p>
      </div>
    );

  return (
    <div className="mx-auto max-w-xl px-4 py-6 md:py-10" data-testid="setup-wizard">
      {mode === "new" && (
        <div className="mb-5 flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary text-primary-fg">
            <Dumbbell className="h-6 w-6" aria-hidden />
          </span>
          <div>
            <h1 className="text-xl font-bold leading-tight">Let&apos;s build your plan</h1>
            <p className="text-sm text-muted">About 2 minutes. You can change any of this later in Profile.</p>
          </div>
        </div>
      )}
      <div className="mb-3">
        <div className="flex items-baseline justify-between">
          <h2 className="text-lg font-bold" data-testid="setup-step">
            {STEPS[step]}
          </h2>
          <span className="text-sm text-muted tabular-nums">
            {step + 1} / {STEPS.length}
          </span>
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-2" aria-hidden>
          <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} />
        </div>
      </div>
      <Card>
        {body}
        {error && (
          <p role="alert" className="mt-4 text-sm font-medium text-danger">
            {error}
          </p>
        )}
        <div className="mt-6 flex gap-2">
          {step > 0 && (
            <Button variant="secondary" onClick={back}>
              <ArrowLeft className="h-4 w-4" aria-hidden /> Back
            </Button>
          )}
          {step < STEPS.length - 1 ? (
            <Button className="flex-1" onClick={next} data-testid="setup-next">
              Continue <ArrowRight className="h-4 w-4" aria-hidden />
            </Button>
          ) : (
            <Button className="flex-1" onClick={finish} data-testid="setup-finish">
              {mode === "new" ? "Start my plan" : "Save my updated plan"}
            </Button>
          )}
        </div>
      </Card>
    </div>
  );
}

function Big({ label, value, sub, testId }: { label: string; value: string; sub: string; testId?: string }) {
  return (
    <div className="rounded-xl bg-surface-2 p-3">
      <div className="text-xs font-medium text-muted">{label}</div>
      <div className="text-xl font-bold tabular-nums" data-testid={testId}>
        {value}
      </div>
      <div className="text-xs text-faint">{sub}</div>
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <li className="flex justify-between gap-3 border-b border-border pb-1.5 last:border-0">
      <span className="text-muted">{k}</span>
      <span className="text-right font-semibold">{v}</span>
    </li>
  );
}
