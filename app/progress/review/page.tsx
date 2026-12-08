"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, CheckCircle2, ChevronLeft, ChevronRight, RotateCcw, SlidersHorizontal, Trash2 } from "lucide-react";
import { Badge, Button, Card, CardTitle, Loading, Notice, PageHeader, Stat } from "@/components/ui";
import { analyzeWeek, BASE, describe, type WeekAnalysis } from "@/lib/adapt";
import { addDays, fmt, startOfWeek, weekday } from "@/lib/date";
import { useHydrated, useToday } from "@/lib/hooks";
import { weeklyReview } from "@/lib/progress";
import { useStore } from "@/lib/store";

export default function ReviewPage() {
  const hydrated = useHydrated();
  const today = useToday();
  const data = useStore();
  const [offsetState, setOffset] = useState<number | null>(null);
  if (!hydrated || !today) return <Loading />;
  // On Mondays the week worth reviewing is the one that just ended.
  const offset = offsetState ?? (weekday(today) === 1 ? -1 : 0);
  const week = addDays(startOfWeek(today), offset * 7);
  const r = weeklyReview(data, week, today);
  const a = analyzeWeek(data, week, today);

  return (
    <div className="space-y-4">
      <Link href="/progress" className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-primary">
        <ChevronLeft className="h-4 w-4" aria-hidden /> Progress
      </Link>
      <PageHeader title="Weekly review & check-in" subtitle="Pick a week. The check-in reads that week's weigh-ins, waist, newest InBody scan and lab result, workouts and how they felt, and proposes changes for the following week." />
      <div className="flex items-center gap-2">
        <Button variant="secondary" onClick={() => setOffset(offset - 1)} aria-label="Previous week">
          <ChevronLeft className="h-5 w-5" />
        </Button>
        <p className="flex-1 text-center font-semibold">
          {fmt(week)} – {fmt(addDays(week, 6))}
          {offset === 0 && " (this week)"}
          {offset === -1 && " (last week)"}
        </p>
        <Button variant="secondary" onClick={() => setOffset(Math.min(0, offset + 1))} disabled={offset === 0} aria-label="Next week">
          <ChevronRight className="h-5 w-5" />
        </Button>
      </div>

      <CheckIn a={a} />

      <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
        {r.stats.map((s) => (
          <Stat key={s.label} label={s.label} value={s.value} />
        ))}
      </div>
      {r.observations.length > 0 && (
        <Card>
          <CardTitle>What happened</CardTitle>
          <ul className="list-disc space-y-1 pl-5 text-[15px]">
            {r.observations.map((o) => (
              <li key={o}>{o}</li>
            ))}
          </ul>
        </Card>
      )}
      {r.suggestions.length > 0 && (
        <Card>
          <CardTitle>Habit tips</CardTitle>
          <ul className="list-disc space-y-1 pl-5 text-[15px]">
            {r.suggestions.map((o) => (
              <li key={o}>{o}</li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-faint">General wellness suggestions only — not medical advice. Check with your doctor before changing calories substantially or increasing intensity.</p>
        </Card>
      )}

      <History />
    </div>
  );
}

function CheckIn({ a }: { a: WeekAnalysis }) {
  const adjs = useStore((s) => s.planAdjustments);
  const apply = useStore((s) => s.applyAdjustment);
  const remove = useStore((s) => s.removeAdjustment);
  const existing = adjs.find((x) => x.effectiveFrom === a.effectiveFrom);
  const isBase = (p: typeof BASE) => p.cardioDeltaMin === 0 && p.strengthMode === "progress" && p.stepGoalDelta === 0 && p.calorieDelta === 0;

  const doApply = (p: typeof BASE, reasons: string[]) =>
    apply({ reviewedWeek: a.weekStart, effectiveFrom: a.effectiveFrom, ...p, reasons: reasons.length ? reasons : ["Reviewed — no changes needed."] });

  return (
    <Card>
      <CardTitle icon={SlidersHorizontal}>Check-in → plan for week of {fmt(a.effectiveFrom)}</CardTitle>

      {a.metrics.length > 0 ? (
        <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
          {a.metrics.map((m) => (
            <div key={m.label} className="rounded-xl bg-surface-2 p-3">
              <p className="text-xs font-medium uppercase tracking-wide text-muted">{m.label}</p>
              <p className={`mt-1 text-lg font-bold tabular-nums ${m.tone === "good" ? "text-success" : m.tone === "warn" ? "text-warn" : ""}`}>{m.value}</p>
              {m.detail && <p className="mt-0.5 text-xs text-muted">{m.detail}</p>}
            </div>
          ))}
        </div>
      ) : (
        <p className="text-[15px] text-muted">No measurements for this week yet.</p>
      )}
      <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
        <Link href="/progress/log" className="font-semibold text-primary">Log weight / waist</Link>
        <Link href="/progress/inbody?tab=add" className="font-semibold text-primary">Add InBody scan</Link>
        <Link href="/progress/log#labs" className="font-semibold text-primary">Add lab / report</Link>
      </p>

      {a.changes.length > 0 && (
        <>
          <h3 className="mb-1 mt-4 text-sm font-semibold uppercase tracking-wide text-muted">Proposed changes</h3>
          <ul className="space-y-1.5 text-[15px]">
            {a.changes.map((c) => (
              <li key={c} className="flex gap-2">
                <ArrowRight className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
                <span>{c}</span>
              </li>
            ))}
          </ul>
        </>
      )}
      {a.notes.length > 0 && (
        <>
          <h3 className="mb-1 mt-4 text-sm font-semibold uppercase tracking-wide text-muted">Notes</h3>
          <ul className="list-disc space-y-1 pl-5 text-[15px] text-muted">
            {a.notes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        </>
      )}

      <div className="mt-4 rounded-xl border border-border p-3 text-sm">
        <p className="flex flex-wrap items-center gap-1.5">
          <span className="text-muted">Now:</span>
          {describe(a.current).map((d) => (
            <Badge key={d}>{d}</Badge>
          ))}
        </p>
        <p className="mt-1.5 flex flex-wrap items-center gap-1.5">
          <span className="text-muted">Week of {fmt(a.effectiveFrom)}:</span>
          {describe(a.proposal).map((d) => (
            <Badge key={d} tone={a.changed ? "primary" : "neutral"}>
              {d}
            </Badge>
          ))}
        </p>
      </div>

      {!a.enoughData ? null : existing ? (
        <div className="mt-3 space-y-2">
          <Notice tone="success">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4" aria-hidden /> Applied {fmt(existing.appliedAt.slice(0, 10))}: {describe(existing).join(" · ")}
            </span>
          </Notice>
          <div className="flex flex-wrap gap-2">
            {(existing.cardioDeltaMin !== a.proposal.cardioDeltaMin ||
              existing.strengthMode !== a.proposal.strengthMode ||
              existing.stepGoalDelta !== a.proposal.stepGoalDelta ||
              existing.calorieDelta !== a.proposal.calorieDelta) && (
              <Button onClick={() => doApply(a.proposal, a.changes)}>Re-apply with latest data</Button>
            )}
            <Button variant="secondary" onClick={() => remove(existing.id)}>
              <RotateCcw className="h-4 w-4" aria-hidden /> Undo
            </Button>
          </div>
        </div>
      ) : (
        <div className="mt-3 flex flex-wrap gap-2">
          {a.changed ? (
            <>
              <Button onClick={() => doApply(a.proposal, a.changes)}>Apply changes from {fmt(a.effectiveFrom)}</Button>
              <Button variant="secondary" onClick={() => doApply(a.current, ["Reviewed — kept the current plan."])}>
                Keep current plan
              </Button>
            </>
          ) : (
            <Button onClick={() => doApply(a.proposal, a.changes)}>Confirm plan for week of {fmt(a.effectiveFrom)}</Button>
          )}
          {!isBase(a.current) && (
            <Button variant="ghost" onClick={() => doApply(BASE, ["Reset to the base program."])}>
              Reset to base program
            </Button>
          )}
        </div>
      )}
      <p className="mt-3 text-xs text-faint">
        Changes are small and capped (cardio ±10 min, steps up to +3,000, meals −150 to +250 kcal/day, never under 1,800 kcal) and never add sessions. They appear on the Workout and Nutrition screens from the date shown. Not medical advice.
      </p>
    </Card>
  );
}

function History() {
  const adjs = useStore((s) => s.planAdjustments);
  const remove = useStore((s) => s.removeAdjustment);
  if (!adjs.length) return null;
  return (
    <Card>
      <CardTitle>Plan change history</CardTitle>
      <ul className="divide-y divide-border">
        {[...adjs].reverse().map((x) => (
          <li key={x.id} className="flex items-start gap-2 py-2 text-[15px]">
            <div className="min-w-0 flex-1">
              <p className="font-semibold">From {fmt(x.effectiveFrom, { month: "short", day: "numeric", year: "numeric" })}</p>
              <p className="text-sm text-muted">{describe(x).join(" · ")}</p>
              {x.reasons.length > 0 && (
                <ul className="mt-1 list-disc pl-5 text-xs text-muted">
                  {x.reasons.map((r) => (
                    <li key={r}>{r}</li>
                  ))}
                </ul>
              )}
            </div>
            <Button size="sm" variant="ghost" onClick={() => confirm("Remove this plan change?") && remove(x.id)} aria-label="Remove plan change">
              <Trash2 className="h-4 w-4" />
            </Button>
          </li>
        ))}
      </ul>
    </Card>
  );
}
