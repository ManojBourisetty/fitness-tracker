"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button, Card, Loading, PageHeader } from "@/components/ui";
import { addDays, addMonths, fmt, parseIso, startOfWeek, toIso } from "@/lib/date";
import { useHydrated, useToday } from "@/lib/hooks";
import { programEnd, templateForDate } from "@/lib/schedule";
import { useStore } from "@/lib/store";

const KIND_STYLE: Record<string, string> = {
  strength: "bg-primary-soft text-primary-strong",
  cardio: "bg-[color-mix(in_srgb,var(--series-1)_15%,transparent)] text-[var(--series-1)]",
  recovery: "bg-surface-2 text-muted",
  rest: "text-faint",
};

export default function CalendarPage() {
  const hydrated = useHydrated();
  const today = useToday();
  const data = useStore();
  const [offset, setOffset] = useState(0);
  if (!hydrated || !today) return <Loading />;

  const base = parseIso(today);
  const monthStart = toIso(new Date(base.getFullYear(), base.getMonth() + offset, 1));
  const gridStart = startOfWeek(monthStart);
  const nextMonth = addMonths(monthStart, 1);
  const days: string[] = [];
  for (let d = gridStart; d < nextMonth || days.length % 7 !== 0; d = addDays(d, 1)) days.push(d);
  const start = data.profile.programStart;
  const end = programEnd(start);

  return (
    <div className="space-y-4">
      <PageHeader title="Workout calendar" subtitle="Tap a day to view, log, skip or reschedule its workout." />
      <Card>
        <div className="mb-3 flex items-center justify-between">
          <Button variant="secondary" onClick={() => setOffset(offset - 1)} aria-label="Previous month">
            <ChevronLeft className="h-5 w-5" />
          </Button>
          <h2 className="text-lg font-bold">{fmt(monthStart, { month: "long", year: "numeric" })}</h2>
          <Button variant="secondary" onClick={() => setOffset(offset + 1)} aria-label="Next month">
            <ChevronRight className="h-5 w-5" />
          </Button>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center text-xs font-semibold text-muted" aria-hidden>
          {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
            <div key={d}>{d}</div>
          ))}
        </div>
        <div className="mt-1 grid grid-cols-7 gap-1">
          {days.map((d) => {
            const inMonth = d >= monthStart && d < nextMonth;
            const inProgram = d >= start && d < end;
            const { template, override } = templateForDate(d, data.scheduleOverrides, data.profile.prefs);
            const log = data.workoutLogs[d];
            const status = log?.status;
            const isToday = d === today;
            return (
              <Link
                key={d}
                href={`/workout?date=${d}`}
                className={`flex min-h-[68px] flex-col rounded-lg border p-1 text-left ${isToday ? "border-primary ring-2 ring-primary/40" : "border-border"} ${inMonth ? "bg-surface" : "bg-transparent opacity-50"}`}
                aria-label={`${fmt(d, { weekday: "long", month: "long", day: "numeric" })}: ${template.name}${status ? `, ${status}` : ""}`}
              >
                <span className={`text-xs font-semibold ${isToday ? "text-primary" : "text-muted"}`}>{parseIso(d).getDate()}</span>
                {inProgram || override ? (
                  <span className={`mt-0.5 truncate rounded px-1 text-[10px] font-semibold leading-4 md:text-xs ${KIND_STYLE[template.kind]}`}>{template.short}</span>
                ) : null}
                <span className="mt-auto text-[10px] font-semibold leading-4 md:text-xs">
                  {status === "completed" && <span className="text-success">✓ Done</span>}
                  {status === "skipped" && <span className="text-warn">Skipped</span>}
                  {status === "rescheduled" && <span className="text-accent">Moved</span>}
                  {status === "in-progress" && <span className="text-primary">Started</span>}
                  {!status && d < today && inProgram && template.kind !== "rest" && <span className="text-faint">–</span>}
                  {override?.fromDate && !status && <span className="text-accent">Moved in</span>}
                </span>
              </Link>
            );
          })}
        </div>
        <p className="mt-3 text-xs text-muted">
          Program: {fmt(start, { month: "short", day: "numeric", year: "numeric" })} – {fmt(addDays(end, -1), { month: "short", day: "numeric", year: "numeric" })}. Weekly routine: Mon Strength A · Tue Cardio · Wed Strength B · Thu Cardio · Fri Strength A · Sat Active recovery · Sun Rest.
        </p>
      </Card>
    </div>
  );
}
