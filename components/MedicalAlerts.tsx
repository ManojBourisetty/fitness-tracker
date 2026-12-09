"use client";

import Link from "next/link";
import { HeartPulse, Siren } from "lucide-react";
import { daysBetween, fmt } from "@/lib/date";
import { useStore } from "@/lib/store";

/** Prominent lipid-panel reminder (until a newer result is logged) + emergency note. */
export function MedicalAlerts({ today, compact = false }: { today: string; compact?: boolean }) {
  const labs = useStore((s) => s.labs);
  const clearance = useStore((s) => s.settings.medicalClearance);
  const latest = labs.filter((l) => l.triglycerides != null).sort((a, b) => b.date.localeCompare(a.date))[0];
  const health = useStore((s) => s.profile.prefs?.health) ?? [];
  // Only for people who have logged triglycerides (or the original baseline).
  const stale = !!latest && (latest.isBaseline || daysBetween(latest.date, today) > 120) && latest.triglycerides! >= 200;
  const high = latest?.triglycerides != null && latest.triglycerides >= 500;

  return (
    <div className="space-y-2">
      {health.length > 0 && !clearance && (
        <div role="alert" className="rounded-2xl border border-warn-border bg-warn-soft p-4 text-[15px]">
          <p className="font-semibold">Check with your doctor before you start</p>
          <p className="mt-0.5 text-muted">
            You noted a health condition during setup. Until you record medical clearance in{" "}
            <Link href="/profile/safety" className="font-semibold text-primary">
              Safety
            </Link>
            , the plan keeps intensity moderate and the check-in won&apos;t increase it.
          </p>
        </div>
      )}
      {(stale || high) && (
        <div role="alert" className="rounded-2xl border border-warn-border bg-warn-soft p-4">
          <div className="flex gap-3">
            <HeartPulse className="mt-0.5 h-6 w-6 shrink-0 text-warn" aria-hidden />
            <div className="min-w-0 text-[15px]">
              <p className="font-semibold">
                {stale ? "Get an updated fasting lipid panel" : "Your latest triglyceride result needs medical follow-up"}
              </p>
              <p className="mt-0.5 text-muted">
                {latest
                  ? `Last recorded triglycerides: ${latest.triglycerides} mg/dL (${latest.datePrecision === "month" ? fmt(latest.date, { month: "long", year: "numeric" }) : fmt(latest.date, { month: "short", day: "numeric", year: "numeric" })}). `
                  : ""}
                Triglycerides at or above 500 mg/dL need prompt medical follow-up. This result isn&apos;t assumed to be current.
              </p>
              {!compact && (
                <p className="mt-1 text-muted">
                  {clearance ? "You've noted medical clearance for exercise." : "Until you have medical clearance, the plan keeps intensity moderate (no HIIT, no heavy lifting)."}{" "}
                  <Link href="/profile/safety" className="font-semibold text-primary underline-offset-2 hover:underline">
                    Safety info
                  </Link>{" "}
                  ·{" "}
                  <Link href="/progress/log#labs" className="font-semibold text-primary underline-offset-2 hover:underline">
                    Log a lab result
                  </Link>
                </p>
              )}
            </div>
          </div>
        </div>
      )}
      {!compact && (
        <p className="flex items-start gap-2 px-1 text-xs text-muted">
          <Siren className="mt-0.5 h-4 w-4 shrink-0 text-danger" aria-hidden />
          Severe, persistent abdominal pain (especially with vomiting), chest pain, fainting or severe shortness of breath: stop and seek emergency care (call 911).
        </p>
      )}
    </div>
  );
}
