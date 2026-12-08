"use client";

import { useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ClipboardList, Flag, History, NotebookPen } from "lucide-react";
import { ChartKey, TrendChart } from "@/components/TrendChart";
import { Card, CardTitle, Empty, Loading, PageHeader, RowLink, Stat } from "@/components/ui";
import { exercises } from "@/lib/data/exercises";
import { fmt } from "@/lib/date";
import { SITES } from "@/lib/data/measurements";
import { useHydrated, useToday, useUnits } from "@/lib/hooks";
import { fmtL, fmtLDelta, fmtW, fmtWDelta, lOut, wOut } from "@/lib/units";
import { round } from "@/lib/nutrition";
import { consistencySeries, currentWeight, type Point, scanSeries, siteSeries, startWeight, strengthSeries, trigSeries, waistSeries, weightSeries } from "@/lib/progress";
import { milestoneFor } from "@/lib/schedule";
import { useStore } from "@/lib/store";

const strengthExercises = exercises.filter((e) => e.log === "weight-reps");

export default function ProgressPage() {
  const hydrated = useHydrated();
  const today = useToday();
  const data = useStore();
  const [exId, setExId] = useState(strengthExercises[0].id);
  const [site, setSite] = useState<string>("waist");
  const u = useUnits();
  if (!hydrated || !today) return <Loading />;
  const asW = (pts: Point[]) => pts.map((p) => ({ ...p, value: wOut(p.value, u) }));
  const asL = (pts: Point[]) => pts.map((p) => ({ ...p, value: lOut(p.value, u) }));

  const ws = weightSeries(data);
  const waist = waistSeries(data);
  const pbf = scanSeries(data, "percentBodyFat");
  const smm = scanSeries(data, "skeletalMuscleMass");
  const trig = trigSeries(data);
  const strength = strengthSeries(data, exId);
  const cons = consistencySeries(data, today);
  const start = startWeight(data);
  const cur = currentWeight(data);
  const lost = cur ? start - cur.value : 0;
  const ms = milestoneFor(data.profile.programStart, today);

  return (
    <div className="space-y-4">
      <PageHeader title="Progress" subtitle="Measured values (scale, tape, labs) are shown separately from InBody estimates." />

      <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
        <Stat label="Starting weight" value={fmtW(start, u)} sub="Original InBody scan" />
        <Stat label="Current weight" value={cur ? fmtW(cur.value, u) : "—"} sub={cur ? fmt(cur.date) : "No weigh-ins yet"} />
        <Stat label="Weight lost" value={cur ? fmtW(lost, u) : "—"} sub={cur ? `${round((lost / start) * 100, 1)}% of start` : ""} tone={lost > 0 ? "good" : "neutral"} />
        <Stat label="Waist" value={waist.length ? fmtL(waist[waist.length - 1].value, u) : "—"} sub={waist.length > 1 ? `${fmtLDelta(waist[waist.length - 1].value - waist[0].value, u)} since first` : "Measure weekly"} />
        <Stat label="Body fat (InBody)" value={pbf.length ? `${pbf[pbf.length - 1].value}%` : "—"} sub={pbf.length > 1 ? `${round(pbf[pbf.length - 1].value - pbf[0].value, 1)} pts vs original` : "Estimate · rescan to see trend"} />
        <Stat label="Muscle (SMM)" value={smm.length ? fmtW(smm[smm.length - 1].value, u) : "—"} sub={smm.length > 1 ? `${fmtWDelta(smm[smm.length - 1].value - smm[0].value, u)} vs original` : "Estimate"} />
        <Stat label="Milestone" value={`Month ${ms.month}`} sub={ms.title} />
        <Stat label="Workouts done" value={Object.values(data.workoutLogs).filter((w) => w.status === "completed").length} sub="Since start" />
      </div>

      <Card className="divide-y divide-border p-2 md:p-2">
        <RowLink href="/progress/inbody" icon={History} title="InBody history" subtitle="Original scan vs current, upload future scans, fix unverified values" />
        <RowLink href="/progress/log" icon={NotebookPen} title="Log measurements, labs & reports" subtitle="Weight, waist, lipid panel, upload health reports (photo/PDF)" />
        <RowLink href="/progress/review" icon={ClipboardList} title="Weekly review & check-in" subtitle="Analyze any week and update next week's workouts and meals" />
        <RowLink href="/progress/timeline" icon={Flag} title="Six-month timeline" subtitle="Monthly milestones" />
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardTitle>Weight ({u.weight})</CardTitle>
          <TrendChart points={asW(ws)} unit={u.weight} goalBand={[wOut(data.profile.goalWeightLow, u), wOut(data.profile.goalWeightHigh, u)]} goalLabel="6-month range" />
          <ChartKey kinds={ws.map((p) => p.kind)} />
        </Card>
        <Card>
          <CardTitle
            action={
              <select value={site} onChange={(e) => setSite(e.target.value)} className="min-h-10 rounded-xl border border-border bg-surface px-2 text-sm" aria-label="Body measurement site">
                {SITES.map((x) => (
                  <option key={x.key} value={x.key}>
                    {x.label}
                  </option>
                ))}
              </select>
            }
          >
            Body measurements ({u.length})
          </CardTitle>
          <TrendChart points={asL(siteSeries(data, site))} unit={u.length} emptyText="No entries for this site yet — add one in Log measurements" />
          {siteSeries(data, site).length > 0 && <ChartKey kinds={["measured"]} />}
        </Card>
        <Card>
          <CardTitle>Body-fat percentage (InBody estimate)</CardTitle>
          <TrendChart points={pbf} unit="%" />
          <ChartKey kinds={pbf.map((p) => p.kind)} />
          <p className="mt-1 text-xs text-faint">Bioelectrical impedance estimates vary with hydration, food and time of day.</p>
        </Card>
        <Card>
          <CardTitle>Skeletal muscle mass (InBody estimate, {u.weight})</CardTitle>
          <TrendChart points={asW(smm)} unit={u.weight} />
          <ChartKey kinds={smm.map((p) => p.kind)} />
        </Card>
        <Card>
          <CardTitle>Workout consistency (completed per week)</CardTitle>
          {cons.length ? (
            <div className="h-[220px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={cons.map((c) => ({ ...c, label: fmt(c.week) }))} margin={{ top: 8, right: 8, bottom: 0, left: -20 }}>
                  <CartesianGrid stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="label" tick={{ fill: "var(--text-muted)", fontSize: 12 }} stroke="var(--border)" />
                  <YAxis allowDecimals={false} domain={[0, 5]} tick={{ fill: "var(--text-muted)", fontSize: 12 }} stroke="var(--border)" />
                  <Tooltip
                    cursor={{ fill: "var(--surface-2)" }}
                    content={({ active, payload }) =>
                      active && payload?.length ? (
                        <div className="rounded-lg border border-border bg-surface px-3 py-2 text-sm shadow-md">
                          <p className="font-semibold">Week of {payload[0].payload.label}</p>
                          <p className="text-muted">
                            {payload[0].payload.workouts} of {payload[0].payload.planned} workouts
                          </p>
                          <p className="text-muted">Checklist avg {payload[0].payload.habits}%</p>
                        </div>
                      ) : null
                    }
                  />
                  <Bar dataKey="workouts" fill="var(--series-1)" radius={[4, 4, 0, 0]} maxBarSize={36} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <Empty title="No weeks yet">Your program starts {fmt(data.profile.programStart)}.</Empty>
          )}
        </Card>
        <Card>
          <CardTitle
            action={
              <select value={exId} onChange={(e) => setExId(e.target.value)} className="min-h-10 rounded-xl border border-border bg-surface px-2 text-sm" aria-label="Exercise">
                {strengthExercises.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name}
                  </option>
                ))}
              </select>
            }
          >
            Strength (heaviest set, {u.weight})
          </CardTitle>
          <TrendChart points={strength.map((p) => ({ ...p, value: wOut(p.value, u, 1), kind: "measured" as const, label: "Logged workout" }))} unit={u.weight} decimals={u.weight === "kg" ? 1 : 0} emptyText="Log weights in your workouts to see progress" />
        </Card>
        <Card className="lg:col-span-2">
          <CardTitle>Triglycerides (mg/dL)</CardTitle>
          <TrendChart points={trig} unit="mg/dL" decimals={0} refLine={{ y: 500, label: "500 mg/dL" }} />
          <ul className="mt-2 space-y-0.5 text-xs text-muted">
            {trig.map((t) => (
              <li key={t.date + t.value}>
                {t.value} mg/dL · {t.label?.includes("month") ? fmt(t.date, { month: "long", year: "numeric" }) + " (day not recorded)" : fmt(t.date, { month: "short", day: "numeric", year: "numeric" })}
              </li>
            ))}
          </ul>
          <p className="mt-1 text-xs text-faint">Lab values are shown as entered. This app doesn&apos;t interpret results or attribute changes to diet or exercise — review them with your doctor.</p>
        </Card>
      </div>
    </div>
  );
}
