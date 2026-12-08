"use client";

import Link from "next/link";
import { ChevronRight, SlidersHorizontal, Sparkles } from "lucide-react";
import { describe } from "@/lib/adapt";
import { activeAdjustment } from "@/lib/adjustment";
import { addDays, fmt, startOfWeek, weekday } from "@/lib/date";
import { useStore } from "@/lib/store";

/**
 * Shows the weekly plan adjustment that applies to `date`, and on Sunday/Monday
 * a prompt to run the weekly check-in if it hasn't been done for the coming week.
 */
export function PlanBanner({ date, today, compact = false }: { date: string; today?: string; compact?: boolean }) {
  const adjs = useStore((s) => s.planAdjustments);
  const programStart = useStore((s) => s.profile.programStart);
  const adj = activeAdjustment(adjs, date);

  // Check-in prompt: on Sun (for next Mon) or Mon (for today) when not yet reviewed.
  let prompt: string | null = null;
  if (today && date === today) {
    const nextMon = weekday(today) === 0 ? addDays(today, 1) : weekday(today) === 1 ? today : null;
    const reviewed = nextMon ? adjs.some((a) => a.effectiveFrom === nextMon) : true;
    if (nextMon && !reviewed && addDays(nextMon, -7) >= startOfWeek(programStart)) prompt = startOfWeek(addDays(nextMon, -7));
  }

  if (!adj && !prompt) return null;
  return (
    <div className="space-y-2">
      {prompt && (
        <Link href="/progress/review?checkin=1" className="flex items-center gap-3 rounded-2xl border border-primary/40 bg-primary-soft p-3 text-[15px]">
          <Sparkles className="h-5 w-5 shrink-0 text-primary" aria-hidden />
          <span className="min-w-0 flex-1">
            <strong>Weekly check-in is ready.</strong> Review the week of {fmt(prompt)} and update next week&apos;s plan.
          </span>
          <ChevronRight className="h-4 w-4 shrink-0 text-primary" aria-hidden />
        </Link>
      )}
      {adj && (
        <Link href="/progress/review" className="flex items-center gap-3 rounded-2xl border border-border bg-surface p-3 text-sm">
          <SlidersHorizontal className="h-5 w-5 shrink-0 text-primary" aria-hidden />
          <span className="min-w-0 flex-1">
            <strong className="text-text">Adjusted plan</strong>
            <span className="text-muted"> since {fmt(adj.effectiveFrom)}: </span>
            {describe(adj).join(" · ")}
            {!compact && adj.reasons[0] && <span className="block text-xs text-muted">{adj.reasons[0]}</span>}
          </span>
          <ChevronRight className="h-4 w-4 shrink-0 text-muted" aria-hidden />
        </Link>
      )}
    </div>
  );
}
