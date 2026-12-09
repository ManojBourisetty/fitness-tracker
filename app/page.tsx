"use client";

import Link from "next/link";
import { CalendarDays, CheckCircle2, ChevronRight, Dumbbell, Flag, Scale, Utensils } from "lucide-react";
import { DailyChecklist, WaterTracker } from "@/components/DailyChecklist";
import { MedicalAlerts } from "@/components/MedicalAlerts";
import { BackupReminder } from "@/components/BackupReminder";
import { PlanBanner } from "@/components/PlanBanner";
import { QuickWeigh } from "@/components/QuickWeigh";
import { StatusBadge } from "@/components/StatusBadge";
import { Card, CardTitle, LinkButton, Loading, PageHeader, ProgressBar, Stat } from "@/components/ui";
import { activeAdjustment } from "@/lib/adjustment";
import { SLOT_LABEL } from "@/lib/data/meals";
import { daysBetween, fmt, fmtLong } from "@/lib/date";
import { useHydrated, useToday, useUnits } from "@/lib/hooks";
import { wOut } from "@/lib/units";
import { mealContext, mealMacros, plannedMeals, round, sumMacros } from "@/lib/nutrition";
import { currentWeight, startWeight, startWeightSource } from "@/lib/progress";
import { milestoneRange, neededPerWeek, onTrackWeight } from "@/lib/goal";
import { estimateMinutes, milestoneFor, planWorkout, programEnd, programMonth, programWeek, templateForDate } from "@/lib/schedule";
import { useStore } from "@/lib/store";

export default function TodayPage() {
  const hydrated = useHydrated();
  const today = useToday();
  const data = useStore();
  const u = useUnits();
  if (!hydrated || !today) return <Loading />;

  const { profile, settings } = data;
  const week = programWeek(profile.programStart, today);
  const month = programMonth(profile.programStart, today);
  const { template, override } = templateForDate(today, data.scheduleOverrides, data.profile.prefs);
  const adj = activeAdjustment(data.planAdjustments, today);
  const plan = planWorkout(today, profile.programStart, template, settings, data.workoutLogs, adj);
  const log = data.workoutLogs[today];
  const minutes = estimateMinutes(plan, template);

  const meals = plannedMeals(today, data.mealOverrides, adj?.calorieDelta ?? 0, mealContext(data));
  const eaten = data.mealsEaten[today] ?? {};
  const totals = sumMacros(meals.map((m) => mealMacros(m.items)));

  const start = startWeight(data);
  const startSrc = startWeightSource(data);
  const cur = currentWeight(data);
  const lost = cur ? start - cur.value : 0;
  const goal = profile.prefs?.goal ?? "lose";
  // Lose: 100% = at or below the top of the goal range (e.g. under 100 kg).
  // Gain: 100% = at or above the bottom of the range. Maintain: inside the range.
  const toGoalPct = !cur
    ? 0
    : goal === "gain"
      ? profile.goalWeightLow > start ? Math.max(0, Math.min(100, ((cur.value - start) / (profile.goalWeightLow - start)) * 100)) : 100
      : goal === "maintain"
        ? cur.value >= profile.goalWeightLow - 2 && cur.value <= profile.goalWeightHigh + 2 ? 100 : 0
        : start > profile.goalWeightHigh ? Math.max(0, Math.min(100, ((start - cur.value) / (start - profile.goalWeightHigh)) * 100)) : 0;
  const ms = milestoneFor(profile.programStart, today);
  const msRange = milestoneRange(profile, start, ms.month);
  const onTrack = onTrackWeight(profile, start, today);
  const pace = cur ? neededPerWeek(profile, cur.value, today) : null;
  const gap = cur ? cur.value - onTrack : 0;
  const end = programEnd(profile.programStart);
  const timePct = Math.max(0, Math.min(100, (daysBetween(profile.programStart, today) / daysBetween(profile.programStart, end)) * 100));

  return (
    <div className="space-y-4">
      <PageHeader
        title="Today"
        subtitle={
          <>
            {fmtLong(today)}
            <span className="mx-1.5 text-faint">·</span>
            {week === 0 ? `Program starts ${fmt(profile.programStart)}` : week > 26 ? "Six-month program complete" : `Week ${week} of 26 · Month ${month}`}
          </>
        }
      />

      <MedicalAlerts today={today} />
      <PlanBanner date={today} today={today} />
      <BackupReminder today={today} />

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Workout */}
        <Card>
          <CardTitle icon={Dumbbell} action={<StatusBadge status={log?.status} />}>
            Today&apos;s workout
          </CardTitle>
          <p className="text-xl font-bold">{template.name}</p>
          <p className="text-sm text-muted">
            {template.focus}
            {minutes > 0 && ` · about ${minutes} min`}
          </p>
          {override?.fromDate && <p className="mt-1 text-sm text-accent">Rescheduled from {fmt(override.fromDate, { weekday: "long", month: "short", day: "numeric" })}</p>}
          {plan.length > 0 ? (
            <ul className="mt-3 divide-y divide-border">
              {plan.map((p) => {
                const done = log?.exercises[p.exercise.id]?.sets.filter((s) => s.done).length ?? 0;
                return (
                  <li key={p.exercise.id} className="flex items-center justify-between gap-2 py-2 text-[15px]">
                    <span className="flex min-w-0 items-center gap-2">
                      {done >= p.sets ? <CheckCircle2 className="h-5 w-5 shrink-0 text-success" aria-label="Done" /> : <span className="h-5 w-5 shrink-0 rounded-full border-2 border-border" aria-hidden />}
                      <span className="truncate">{p.exercise.name}</span>
                    </span>
                    <span className="max-w-[55%] text-right text-sm text-muted">{p.prescription}</span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="mt-3 rounded-xl bg-surface-2 p-3 text-[15px] text-muted">Rest day. Optional gentle walk, stretch, sleep well, and prep meals for the week.</p>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            {plan.length > 0 && (
              <LinkButton href={`/workout?date=${today}`} variant="primary" className="flex-1">
                {log?.status === "completed" ? "View workout" : log?.status === "in-progress" ? "Continue workout" : "Start workout"}
                <ChevronRight className="h-4 w-4" aria-hidden />
              </LinkButton>
            )}
            <LinkButton href="/workout/calendar">
              <CalendarDays className="h-4 w-4" aria-hidden /> Calendar
            </LinkButton>
          </div>
        </Card>

        {/* Meals */}
        <Card>
          <CardTitle icon={Utensils} action={<Link href={`/nutrition?date=${today}`} className="text-sm font-semibold text-primary">Details</Link>}>
            Today&apos;s meals
          </CardTitle>
          <ul className="divide-y divide-border">
            {meals.map((m) => {
              const mm = mealMacros(m.items);
              return (
                <li key={m.slot} className="flex items-center gap-3 py-2">
                  <input
                    type="checkbox"
                    checked={Boolean(eaten[m.slot])}
                    onChange={(e) => data.setMealEaten(today, m.slot, e.target.checked)}
                    className="h-6 w-6 shrink-0 accent-[var(--primary)]"
                    aria-label={`Mark ${SLOT_LABEL[m.slot]} as eaten`}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs font-semibold uppercase tracking-wide text-faint">{SLOT_LABEL[m.slot]}</span>
                    <span className={`block truncate text-[15px] ${eaten[m.slot] ? "text-muted line-through" : ""}`}>{m.meal.name}</span>
                  </span>
                  <span className="shrink-0 text-right text-xs tabular-nums text-muted">
                    ≈{round(mm.kcal)} kcal
                    <br />
                    {round(mm.protein)} g protein
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="mt-2 text-sm text-muted">
            Plan total ≈ <strong className="text-text">{round(totals.kcal).toLocaleString()} kcal</strong>, {round(totals.protein)} g protein, {round(totals.fiber)} g fiber
            <span className="text-faint"> (estimates)</span> · target {data.targets.calories.toLocaleString()} kcal
          </p>
        </Card>

        {/* Weight + six-month progress */}
        <Card>
          <CardTitle icon={Scale} action={<Link href="/progress" className="text-sm font-semibold text-primary">Progress</Link>}>
            Weight & six-month progress
          </CardTitle>
          <div className="grid grid-cols-3 gap-2">
            <Stat label="Start" value={`${wOut(start, u)}`} sub={`${u.weight} · ${startSrc.label}${startSrc.date ? ` ${fmt(startSrc.date)}` : ""}`} />
            <Stat label="Current" value={cur ? `${wOut(cur.value, u)}` : "—"} sub={cur ? `${u.weight} · ${fmt(cur.date)}` : "Log a weigh-in"} />
            {goal === "lose" ? (
              <Stat label="Lost" value={cur ? `${wOut(lost, u)}` : "—"} sub={cur && start ? `${u.weight} · ${round((lost / start) * 100, 1)}%` : ""} tone={lost > 0 ? "good" : "neutral"} />
            ) : (
              <Stat label="Change" value={cur ? `${lost > 0 ? "−" : "+"}${wOut(Math.abs(lost), u)}` : "—"} sub={u.weight} tone={goal === "gain" ? (lost < 0 ? "good" : "neutral") : Math.abs(lost) <= 2 ? "good" : "neutral"} />
            )}
          </div>
          <div className="mt-4 space-y-1">
            <div className="flex justify-between text-sm">
              <span className="text-muted">
                Goal {wOut(profile.goalWeightLow, u, 0)}–{wOut(profile.goalWeightHigh, u, 0)} {u.weight} by {fmt(end)}
              </span>
              <span className="font-semibold tabular-nums">{Math.round(toGoalPct)}%</span>
            </div>
            <ProgressBar value={toGoalPct} label="Progress toward the six-month weight goal" />
            {goal === "lose" && cur && pace && week >= 1 && week <= 26 && (
              <p className="pt-1 text-sm text-muted" data-testid="goal-pace">
                {cur.value <= profile.goalWeightHigh
                  ? "You're in the goal range. Keep it steady."
                  : `On-track weight today ≈ ${wOut(onTrack, u)} ${u.weight} — ${Math.abs(gap) < 1 ? "right on pace" : gap < 0 ? `${wOut(-gap, u)} ${u.weight} ahead` : `${wOut(gap, u)} ${u.weight} behind`}. Needed from here: ≈ ${wOut(pace.lbPerWeek, u)} ${u.weight}/week.`}
              </p>
            )}
            <div className="flex justify-between pt-2 text-sm">
              <span className="text-muted">Program time elapsed</span>
              <span className="font-semibold tabular-nums">{Math.round(timePct)}%</span>
            </div>
            <ProgressBar value={timePct} label="Six-month program time elapsed" />
          </div>
          <div className="mt-4">
            <QuickWeigh date={today} />
          </div>
        </Card>

        {/* Milestone */}
        <Card>
          <CardTitle icon={Flag} action={<Link href="/progress/timeline" className="text-sm font-semibold text-primary">Timeline</Link>}>
            Current milestone
          </CardTitle>
          <p className="text-lg font-bold">
            Month {ms.month}: {ms.title}
          </p>
          <p className="text-sm text-muted">
            {fmt(ms.startDate)} – {fmt(ms.endDate)} · month-end guide: about {wOut(msRange[0], u, 0)}–{wOut(msRange[1], u, 0)} {u.weight}
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-[15px]">
            {ms.goals.map((g) => (
              <li key={g}>{g}</li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-faint">Milestones are guides, not deadlines. Results vary.</p>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
        <Card>
          <CardTitle action={<Link href={`/today/notes?date=${today}`} className="text-sm font-semibold text-primary">Add notes</Link>}>Today&apos;s checklist</CardTitle>
          <DailyChecklist date={today} />
        </Card>
        <Card>
          <WaterTracker date={today} />
          <div className="mt-4 border-t border-border pt-3">
            <Link href="/progress/review" className="flex items-center justify-between text-[15px] font-semibold text-primary">
              Weekly review <ChevronRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>
        </Card>
      </div>
    </div>
  );
}
