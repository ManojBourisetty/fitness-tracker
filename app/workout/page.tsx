"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { BookOpen, CalendarDays, CalendarClock, Check, ChevronLeft, ChevronRight, Pause, Play, Flag, SkipForward, Undo2 } from "lucide-react";
import { ExerciseGuide } from "@/components/ExerciseGuide";
import { ExerciseIllustration } from "@/components/illustrations/ExerciseIllustration";
import { PlanBanner } from "@/components/PlanBanner";
import { RestTimer } from "@/components/RestTimer";
import { StatusBadge } from "@/components/StatusBadge";
import { Badge, Button, Card, Checkbox, Input, LinkButton, Loading, Notice, PageHeader } from "@/components/ui";
import { activeAdjustment } from "@/lib/adjustment";
import { templates } from "@/lib/data/program";
import { addDays, fmt, fmtClock, fmtLong, isValidIso } from "@/lib/date";
import { useHydrated, useNow, useToday, useUnits } from "@/lib/hooks";
import { emptyLog, estimateMinutes, planWorkout, programWeek, templateForDate, type PlannedExercise } from "@/lib/schedule";
import { useStore } from "@/lib/store";
import type { SetLog, WorkoutLog } from "@/lib/types";
import { wIn, wOut } from "@/lib/units";

export default function WorkoutPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Workout />
    </Suspense>
  );
}

function Workout() {
  const hydrated = useHydrated();
  const today = useToday();
  const params = useSearchParams();
  const router = useRouter();
  const data = useStore();
  const [rest, setRest] = useState<{ endsAt: number; label: string } | null>(null);
  const [rescheduling, setRescheduling] = useState(false);
  const log0 = hydrated ? data.workoutLogs[params.get("date") ?? today] : undefined;
  const now = useNow(Boolean(log0?.runningSince), 1000);

  if (!hydrated || !today) return <Loading />;
  const qd = params.get("date");
  const date = qd && isValidIso(qd) ? qd : today;
  const go = (d: string) => router.replace(d === today ? "/workout" : `/workout?date=${d}`, { scroll: false });

  const { template, override } = templateForDate(date, data.scheduleOverrides, data.profile.prefs);
  const plan = planWorkout(date, data.profile.programStart, template, data.settings, data.workoutLogs, activeAdjustment(data.planAdjustments, date));
  const log = data.workoutLogs[date];
  const isFuture = date > today;
  const minutes = estimateMinutes(plan, template);
  const week = programWeek(data.profile.programStart, date);

  const ensureLog = (): WorkoutLog => {
    const fresh = useStore.getState().workoutLogs[date];
    if (fresh) return fresh;
    const l = emptyLog(date, template.id, plan);
    data.putWorkoutLog(l);
    return l;
  };
  const elapsed = log ? log.elapsedSec + (log.runningSince ? Math.max(0, (now - new Date(log.runningSince).getTime()) / 1000) : 0) : 0;

  const startTimer = () => {
    const l = ensureLog();
    data.putWorkoutLog({ ...l, status: "in-progress", startedAt: l.startedAt ?? new Date().toISOString(), runningSince: new Date().toISOString() });
  };
  const pauseTimer = () => {
    if (!log?.runningSince) return;
    data.updateWorkoutLog(date, { elapsedSec: elapsed, runningSince: undefined });
  };
  const finish = () => {
    const l = ensureLog();
    data.putWorkoutLog({ ...l, status: "completed", elapsedSec: elapsed, runningSince: undefined, finishedAt: new Date().toISOString() });
    setRest(null);
  };
  const skip = () => {
    const l = ensureLog();
    data.putWorkoutLog({ ...l, status: "skipped", runningSince: undefined, elapsedSec: elapsed });
    setRest(null);
  };
  const undoStatus = () => data.updateWorkoutLog(date, { status: log && Object.values(log.exercises).some((e) => e.sets.some((s) => s.done)) ? "in-progress" : "planned", finishedAt: undefined });

  const totalSets = plan.reduce((a, p) => a + (log?.exercises[p.exercise.id]?.sets.length ?? p.sets), 0);
  const doneSets = plan.reduce((a, p) => a + (log?.exercises[p.exercise.id]?.sets.filter((s) => s.done).length ?? 0), 0);

  return (
    <div className="space-y-4">
      <PageHeader
        title="Workout"
        subtitle={fmtLong(date)}
        action={
          <div className="flex gap-2">
            <LinkButton href="/workout/calendar">
              <CalendarDays className="h-4 w-4" aria-hidden />
              <span className="hidden sm:inline">Calendar</span>
            </LinkButton>
            <LinkButton href="/workout/exercises">
              <BookOpen className="h-4 w-4" aria-hidden />
              <span className="hidden sm:inline">Exercise guide</span>
            </LinkButton>
          </div>
        }
      />

      <div className="flex items-center gap-2">
        <Button variant="secondary" onClick={() => go(addDays(date, -1))} aria-label="Previous day">
          <ChevronLeft className="h-5 w-5" />
        </Button>
        <div className="flex-1 text-center text-[15px] font-semibold">{date === today ? "Today" : fmt(date, { weekday: "short", month: "short", day: "numeric" })}</div>
        <Button variant="secondary" onClick={() => go(addDays(date, 1))} aria-label="Next day">
          <ChevronRight className="h-5 w-5" />
        </Button>
        {date !== today && (
          <Button variant="ghost" onClick={() => go(today)}>
            Today
          </Button>
        )}
      </div>

      <Card>
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-xl font-bold">{template.name}</h2>
            <p className="text-sm text-muted">
              {template.focus}
              {minutes > 0 && ` · about ${minutes} min`}
              {week > 0 && week <= 26 && ` · week ${week}`}
            </p>
            {override?.fromDate && <p className="mt-1 text-sm text-accent">Moved here from {fmt(override.fromDate, { weekday: "long", month: "short", day: "numeric" })}</p>}
            {log?.status === "rescheduled" && log.rescheduledTo && (
              <p className="mt-1 text-sm text-accent">
                Rescheduled to <Link className="underline" href={`/workout?date=${log.rescheduledTo}`}>{fmt(log.rescheduledTo, { weekday: "long", month: "short", day: "numeric" })}</Link>
              </p>
            )}
          </div>
          <StatusBadge status={log?.status} />
        </div>

        {plan.length > 0 && !isFuture && log?.status !== "rescheduled" && (
          <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl bg-surface-2 p-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">Workout timer</p>
              <p className="text-3xl font-bold tabular-nums" role="timer">{fmtClock(elapsed)}</p>
            </div>
            <div className="ml-auto flex flex-wrap gap-2">
              {log?.status !== "completed" &&
                (log?.runningSince ? (
                  <Button variant="secondary" onClick={pauseTimer}>
                    <Pause className="h-4 w-4" aria-hidden /> Pause
                  </Button>
                ) : (
                  <Button onClick={startTimer}>
                    <Play className="h-4 w-4" aria-hidden /> {log?.startedAt ? "Resume" : "Start workout"}
                  </Button>
                ))}
              {log?.status !== "completed" && (
                <Button variant="secondary" onClick={finish}>
                  <Flag className="h-4 w-4" aria-hidden /> Finish
                </Button>
              )}
            </div>
            <p className="w-full text-sm text-muted">
              {doneSets} of {totalSets} sets done
            </p>
          </div>
        )}

        {plan.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {(log?.status === "completed" || log?.status === "skipped") && (
              <Button size="sm" variant="secondary" onClick={undoStatus}>
                <Undo2 className="h-4 w-4" aria-hidden /> Undo {log.status === "completed" ? "complete" : "skip"}
              </Button>
            )}
            {log?.status !== "completed" && log?.status !== "skipped" && log?.status !== "rescheduled" && !isFuture && (
              <Button size="sm" variant="secondary" onClick={skip}>
                <SkipForward className="h-4 w-4" aria-hidden /> Mark skipped
              </Button>
            )}
            {log?.status !== "completed" && log?.status !== "rescheduled" && (
              <Button size="sm" variant="secondary" onClick={() => setRescheduling(!rescheduling)}>
                <CalendarClock className="h-4 w-4" aria-hidden /> Reschedule
              </Button>
            )}
            {override && (
              <Button size="sm" variant="ghost" onClick={() => data.clearOverride(date)}>
                Restore original plan for this day
              </Button>
            )}
          </div>
        )}
        {rescheduling && <Reschedule date={date} templateId={template.id} onDone={() => setRescheduling(false)} />}

        {log?.status === "skipped" && (
          <p className="mt-3 text-sm text-muted">Skipped. That&apos;s okay — just pick up with the next planned workout. Don&apos;t double up to make up for it.</p>
        )}
      </Card>

      {!data.settings.medicalClearance && plan.length > 0 && (
        <Notice tone="warn" title="Keep it moderate">
          Until you have medical clearance, work at an effort where you could still say a short sentence (about 5–7 out of 10). Stop if you feel chest pain, dizziness,
          unusual shortness of breath or severe pain. <Link href="/profile/safety" className="font-semibold text-primary">Safety</Link>
        </Notice>
      )}

      {plan.length > 0 && <PlanBanner date={date} compact />}

      {isFuture && plan.length > 0 && <Notice>This is a preview. You can log this workout on the day.</Notice>}

      {plan.length === 0 ? (
        <Card>
          <p className="text-[15px]">{template.focus}</p>
          <p className="mt-2 text-sm text-muted">Optional: a relaxed 15–20 minute walk. No extra workouts are added to make up for missed ones.</p>
        </Card>
      ) : (
        <>
          {template.warmup.length > 0 && (
            <Card>
              <h3 className="mb-2 font-semibold">Warm-up (about 8 min)</h3>
              <ul className="list-disc space-y-1 pl-5 text-[15px]">
                {template.warmup.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
              {!isFuture && log?.status !== "rescheduled" && (
                <div className="mt-2">
                  <Checkbox
                    checked={Boolean(log?.warmupDone)}
                    onChange={(v) => {
                      ensureLog();
                      data.updateWorkoutLog(date, { warmupDone: v });
                    }}
                    label="Warm-up done"
                  />
                </div>
              )}
            </Card>
          )}

          {plan.map((p, i) => (
            <ExerciseBlock
              key={p.exercise.id}
              index={i + 1}
              p={p}
              date={date}
              log={log}
              disabled={isFuture || log?.status === "rescheduled"}
              ensureLog={ensureLog}
              onSetDone={(label) => {
                if (!log?.runningSince && log?.status !== "completed") startTimer();
                if (p.restSec > 0) setRest({ endsAt: Date.now() + p.restSec * 1000, label });
              }}
            />
          ))}

          <Card>
            <h3 className="mb-2 font-semibold">Cool-down</h3>
            <ul className="list-disc space-y-1 pl-5 text-[15px]">
              {template.cooldown.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
            {!isFuture && log?.status !== "completed" && log?.status !== "rescheduled" && (
              <Button className="mt-3 w-full" size="lg" onClick={finish}>
                <Check className="h-5 w-5" aria-hidden /> Mark workout complete
              </Button>
            )}
            {log?.status === "completed" && log.finishedAt && (
              <p className="mt-3 text-sm text-success">
                Completed in {fmtClock(log.elapsedSec)} · {doneSets}/{totalSets} sets. Nice work!
              </p>
            )}
          </Card>
        </>
      )}

      {rest && <RestTimer endsAt={rest.endsAt} label={rest.label} onAdd={(s) => setRest({ ...rest, endsAt: rest.endsAt + s * 1000 })} onClose={() => setRest(null)} />}
    </div>
  );
}

function Reschedule({ date, templateId, onDone }: { date: string; templateId: string; onDone: () => void }) {
  const data = useStore();
  const [to, setTo] = useState(addDays(date, 1));
  const target = templateForDate(to, data.scheduleOverrides, data.profile.prefs).template;
  const valid = isValidIso(to) && to !== date;
  return (
    <div className="mt-3 space-y-2 rounded-xl border border-border p-3">
      <label className="block">
        <span className="mb-1 block text-sm font-medium text-muted">Move this workout to</span>
        <Input type="date" value={to} min={addDays(date, -7)} max={addDays(date, 14)} onChange={(e) => setTo(e.target.value)} />
      </label>
      {valid && target.kind !== "rest" && target.kind !== "recovery" && (
        <Notice tone="warn">
          {fmt(to, { weekday: "long" })} already has <strong>{target.name}</strong>. It will be <strong>replaced</strong> (workouts are never doubled up).
        </Notice>
      )}
      {valid && templates[templateId].kind === "strength" && target.kind === "strength" && (
        <p className="text-xs text-muted">Tip: try to leave a day between strength sessions.</p>
      )}
      <div className="flex gap-2">
        <Button
          disabled={!valid}
          onClick={() => {
            data.reschedule(date, to, templateId);
            onDone();
          }}
        >
          Move workout
        </Button>
        <Button variant="secondary" onClick={onDone}>
          Cancel
        </Button>
      </div>
    </div>
  );
}

function ExerciseBlock({
  index,
  p,
  date,
  log,
  disabled,
  ensureLog,
  onSetDone,
}: {
  index: number;
  p: PlannedExercise;
  date: string;
  log?: WorkoutLog;
  disabled: boolean;
  ensureLog: () => WorkoutLog;
  onSetDone: (label: string) => void;
}) {
  const data = useStore();
  const [open, setOpen] = useState(false);
  const ex = p.exercise;
  const exLog = log?.exercises[ex.id];
  const sets: SetLog[] = exLog?.sets ?? Array.from({ length: p.sets }, () => ({ done: false, weight: p.suggestedWeight, minutes: p.minutes }));
  const allDone = sets.length > 0 && sets.every((s) => s.done);

  const writeSet = (i: number, patch: Partial<SetLog>) => {
    const l = ensureLog();
    const cur = l.exercises[ex.id] ?? { sets };
    const next = cur.sets.map((s, k) => (k === i ? { ...s, ...patch } : s));
    data.updateExerciseLog(date, ex.id, { ...cur, sets: next });
  };
  const addSet = () => {
    const l = ensureLog();
    const cur = l.exercises[ex.id] ?? { sets };
    const last = cur.sets[cur.sets.length - 1];
    data.updateExerciseLog(date, ex.id, { ...cur, sets: [...cur.sets, { done: false, weight: last?.weight, minutes: last?.minutes }] });
  };

  return (
    <Card as="article" className={allDone ? "border-success/60" : undefined}>
      <div className="flex items-start gap-3">
        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold ${allDone ? "bg-success text-white" : "bg-primary-soft text-primary-strong"}`}>
          {allDone ? <Check className="h-5 w-5" aria-label="Completed" /> : index}
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="text-lg font-bold leading-tight">{ex.name}</h3>
          <p className="text-sm text-muted">{ex.equipment}</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            <Badge tone="primary">{p.prescription}</Badge>
            {p.adjustNote && <Badge tone="accent">{p.adjustNote}</Badge>}
            {p.restSec > 0 && <Badge>Rest {p.restSec}s</Badge>}
            <Badge>≈{Math.round(p.estimatedSec / 60)} min</Badge>
            {ex.primaryMuscles.map((m) => (
              <Badge key={m} tone="danger">
                {m}
              </Badge>
            ))}
          </div>
          {p.note && <p className="mt-1.5 text-sm text-warn">{p.note}</p>}
        </div>
      </div>

      <div className="mt-3">
        <ExerciseIllustration exerciseId={ex.id} name={ex.name} compact />
      </div>

      {p.suggestion && <p className="mt-3 rounded-xl bg-surface-2 p-2.5 text-sm">{p.suggestion}</p>}

      <div className="mt-3 space-y-2">
        {sets.map((s, i) => (
          <div key={i} className={`flex items-center gap-2 rounded-xl border p-2 ${s.done ? "border-success/50 bg-success-soft" : "border-border"}`}>
            <span className="w-12 shrink-0 text-sm font-semibold text-muted">Set {i + 1}</span>
            {ex.log === "weight-reps" && (
              <label className="flex min-w-0 flex-1 items-center gap-1">
                <span className="sr-only">Weight for set {i + 1}</span>
                <LoadInput lb={s.weight} disabled={disabled} onChange={(lb) => writeSet(i, { weight: lb })} />
              </label>
            )}
            {ex.log !== "minutes" ? (
              <label className="flex min-w-0 flex-1 items-center gap-1">
                <span className="sr-only">Reps for set {i + 1}</span>
                <Input type="number" inputMode="numeric" min={0} disabled={disabled} value={s.reps ?? ""} placeholder={String(ex.repTop)} onChange={(e) => writeSet(i, { reps: e.target.value === "" ? undefined : parseInt(e.target.value) })} className="text-center" />
                <span className="text-xs text-faint">reps</span>
              </label>
            ) : (
              <label className="flex min-w-0 flex-1 items-center gap-1">
                <span className="sr-only">Minutes</span>
                <Input type="number" inputMode="numeric" min={0} disabled={disabled} value={s.minutes ?? ""} placeholder={String(p.minutes ?? "")} onChange={(e) => writeSet(i, { minutes: e.target.value === "" ? undefined : parseFloat(e.target.value) })} className="text-center" />
                <span className="text-xs text-faint">min</span>
              </label>
            )}
            <Button
              size="md"
              variant={s.done ? "secondary" : "primary"}
              disabled={disabled}
              aria-pressed={s.done}
              onClick={() => {
                const becomingDone = !s.done;
                writeSet(i, { done: becomingDone, reps: becomingDone && s.reps == null && ex.log !== "minutes" ? ex.repTop : s.reps });
                if (becomingDone && i < sets.length - 1) onSetDone(`${ex.name}: set ${i + 2} next`);
                else if (becomingDone) onSetDone(`${ex.name} done — next exercise`);
              }}
              className="w-20 shrink-0"
            >
              {s.done ? "Undo" : "Done"}
            </Button>
          </div>
        ))}
        {!disabled && ex.kind !== "cardio" && (
          <button onClick={addSet} className="text-sm font-semibold text-primary">
            + Add a set
          </button>
        )}
      </div>

      {!disabled && (
        <div className="mt-3">
          <p className="mb-1 text-sm font-medium text-muted">How did it feel?</p>
          <div className="flex gap-2">
            {(["easy", "right", "hard"] as const).map((d) => (
              <button
                key={d}
                onClick={() => {
                  ensureLog();
                  data.updateExerciseLog(date, ex.id, { sets: exLog?.sets ?? sets, difficulty: exLog?.difficulty === d ? undefined : d });
                }}
                aria-pressed={exLog?.difficulty === d}
                className={`min-h-10 flex-1 rounded-xl border text-sm font-semibold ${exLog?.difficulty === d ? "border-primary bg-primary text-primary-fg" : "border-border"}`}
              >
                {d === "easy" ? "Easy" : d === "right" ? "Just right" : "Hard"}
              </button>
            ))}
          </div>
          <Input
            className="mt-2"
            placeholder="Technique / difficulty notes (seat setting, pin number…)"
            defaultValue={exLog?.note ?? ""}
            onBlur={(e) => {
              if ((exLog?.note ?? "") === e.target.value) return;
              ensureLog();
              data.updateExerciseLog(date, ex.id, { sets: exLog?.sets ?? sets, note: e.target.value });
            }}
            aria-label={`Notes for ${ex.name}`}
          />
        </div>
      )}

      <button onClick={() => setOpen(!open)} className="mt-3 flex items-center gap-1 text-sm font-semibold text-primary" aria-expanded={open}>
        <BookOpen className="h-4 w-4" aria-hidden /> {open ? "Hide" : "Show"} full instructions, machine setup & video
      </button>
      {open && (
        <div className="mt-3 border-t border-border pt-3">
          <ExerciseGuide exercise={ex} />
        </div>
      )}
    </Card>
  );
}

/** Weight input in the user's unit; keeps the typed text while editing so decimals aren't lost to conversion. */
function LoadInput({ lb, disabled, onChange }: { lb?: number; disabled?: boolean; onChange: (lb: number | undefined) => void }) {
  const u = useUnits();
  const [draft, setDraft] = useState<string | null>(null);
  const shown = lb == null ? "" : String(wOut(lb, u, 1));
  return (
    <>
      <Input
        type="number"
        inputMode="decimal"
        min={0}
        step={u.weight === "kg" ? 0.5 : 2.5}
        disabled={disabled}
        value={draft ?? shown}
        placeholder={u.weight}
        onChange={(e) => {
          setDraft(e.target.value);
          const n = parseFloat(e.target.value);
          onChange(e.target.value === "" || !Number.isFinite(n) ? undefined : wIn(n, u));
        }}
        onBlur={() => setDraft(null)}
        className="text-center"
      />
      <span className="text-xs text-faint">{u.weight}</span>
    </>
  );
}
