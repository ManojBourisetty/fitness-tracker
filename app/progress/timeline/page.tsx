"use client";

import Link from "next/link";
import { CheckCircle2, ChevronLeft, Circle, CircleDot } from "lucide-react";
import { Card, Loading, PageHeader } from "@/components/ui";
import { milestones } from "@/lib/data/program";
import { addDays, addMonths, fmt } from "@/lib/date";
import { useHydrated, useToday, useUnits } from "@/lib/hooks";
import { fmtW, wOut } from "@/lib/units";
import { startWeight, weightSeries } from "@/lib/progress";
import { milestoneRange } from "@/lib/goal";
import { programMonth } from "@/lib/schedule";
import { useStore } from "@/lib/store";

export default function TimelinePage() {
  const hydrated = useHydrated();
  const today = useToday();
  const data = useStore();
  const u = useUnits();
  if (!hydrated || !today) return <Loading />;
  const start = data.profile.programStart;
  const cur = programMonth(start, today);
  const ws = weightSeries(data);
  const startLb = startWeight(data);

  return (
    <div className="space-y-4">
      <Link href="/progress" className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-primary">
        <ChevronLeft className="h-4 w-4" aria-hidden /> Progress
      </Link>
      <PageHeader
        title="Six-month timeline"
        subtitle={`${fmt(start, { month: "short", day: "numeric", year: "numeric" })} – ${fmt(addDays(addMonths(start, 6), -1), { month: "short", day: "numeric", year: "numeric" })} · goal ${wOut(data.profile.goalWeightLow, u, 0)}–${wOut(data.profile.goalWeightHigh, u, 0)} ${u.weight}`}
      />
      <ol className="relative space-y-3 border-l-2 border-border pl-6">
        {milestones.map((m) => {
          const s = addMonths(start, m.month - 1);
          const e = addDays(addMonths(start, m.month), -1);
          const state = m.month < cur ? "past" : m.month === cur ? "current" : "future";
          const inMonth = ws.filter((p) => p.date >= s && p.date <= e);
          const last = inMonth[inMonth.length - 1];
          const range = milestoneRange(data.profile, startLb, m.month);
          const Icon = state === "past" ? CheckCircle2 : state === "current" ? CircleDot : Circle;
          return (
            <li key={m.month} className="relative">
              <Icon className={`absolute -left-[35px] top-4 h-5 w-5 bg-bg ${state === "future" ? "text-faint" : state === "current" ? "text-primary" : "text-success"}`} aria-hidden />
              <Card className={state === "current" ? "border-primary" : undefined}>
                <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                  Month {m.month} · {fmt(s)} – {fmt(e)} {state === "current" && <span className="text-primary">· you are here</span>}
                </p>
                <h2 className="text-lg font-bold">{m.title}</h2>
                <p className="text-sm text-muted">
                  Month-end weight guide: about {wOut(range[0], u, 0)}–{wOut(range[1], u, 0)} {u.weight}
                  {last && ` · your latest this month: ${fmtW(last.value, u)}`}
                </p>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-[15px]">
                  {m.goals.map((g) => (
                    <li key={g}>{g}</li>
                  ))}
                </ul>
              </Card>
            </li>
          );
        })}
      </ol>
      <p className="text-sm text-muted">
        These ranges assume roughly 0.5–1% of body weight per week early on, slowing over time. They are guides, not guarantees — adjust with your doctor based on your labs and how
        you feel. Longer-term goals (for example {fmtW(190, u, 0)}) are not a six-month deadline.
      </p>
    </div>
  );
}
