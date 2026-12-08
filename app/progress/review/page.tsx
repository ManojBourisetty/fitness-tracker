"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button, Card, CardTitle, Loading, PageHeader, Stat } from "@/components/ui";
import { addDays, fmt, startOfWeek } from "@/lib/date";
import { useHydrated, useToday } from "@/lib/hooks";
import { weeklyReview } from "@/lib/progress";
import { useStore } from "@/lib/store";

export default function ReviewPage() {
  const hydrated = useHydrated();
  const today = useToday();
  const data = useStore();
  const [offset, setOffset] = useState(0);
  if (!hydrated || !today) return <Loading />;
  const week = addDays(startOfWeek(today), offset * 7);
  const r = weeklyReview(data, week, today);

  return (
    <div className="space-y-4">
      <Link href="/progress" className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-primary">
        <ChevronLeft className="h-4 w-4" aria-hidden /> Progress
      </Link>
      <PageHeader title="Weekly review" subtitle="Generated only from what you've logged. Suggestions are conservative and never add make-up workouts." />
      <div className="flex items-center gap-2">
        <Button variant="secondary" onClick={() => setOffset(offset - 1)} aria-label="Previous week">
          <ChevronLeft className="h-5 w-5" />
        </Button>
        <p className="flex-1 text-center font-semibold">
          {fmt(week)} – {fmt(addDays(week, 6))}
          {offset === 0 && " (this week)"}
        </p>
        <Button variant="secondary" onClick={() => setOffset(Math.min(0, offset + 1))} disabled={offset === 0} aria-label="Next week">
          <ChevronRight className="h-5 w-5" />
        </Button>
      </div>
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
          <CardTitle>Suggested adjustments</CardTitle>
          <ul className="list-disc space-y-1 pl-5 text-[15px]">
            {r.suggestions.map((o) => (
              <li key={o}>{o}</li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-faint">General wellness suggestions only — not medical advice. Check with your doctor before changing calories substantially or increasing intensity.</p>
        </Card>
      )}
    </div>
  );
}
