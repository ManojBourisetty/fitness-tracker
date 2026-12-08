"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { ChevronLeft } from "lucide-react";
import { DailyNotes } from "@/components/DailyChecklist";
import { Card, Loading, PageHeader } from "@/components/ui";
import { fmtLong, isValidIso } from "@/lib/date";
import { useHydrated, useToday } from "@/lib/hooks";

export default function NotesPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Notes />
    </Suspense>
  );
}

function Notes() {
  const hydrated = useHydrated();
  const today = useToday();
  const q = useSearchParams().get("date");
  if (!hydrated || !today) return <Loading />;
  const date = q && isValidIso(q) && q <= today ? q : today;
  return (
    <div className="space-y-4">
      <Link href="/" className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-primary">
        <ChevronLeft className="h-4 w-4" aria-hidden /> Today
      </Link>
      <PageHeader title="Daily notes" subtitle={fmtLong(date)} />
      <Card>
        <DailyNotes date={date} />
        <p className="mt-3 text-xs text-faint">Saved automatically. Used in your weekly review.</p>
      </Card>
    </div>
  );
}
