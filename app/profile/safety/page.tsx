"use client";

import Link from "next/link";
import { ChevronLeft, Siren } from "lucide-react";
import { MedicalAlerts } from "@/components/MedicalAlerts";
import { Card, CardTitle, Field, Input, Loading, PageHeader } from "@/components/ui";
import { useHydrated, useToday } from "@/lib/hooks";
import { useStore } from "@/lib/store";
import { HEALTH_LABEL } from "@/lib/plan";

export default function SafetyPage() {
  const hydrated = useHydrated();
  const today = useToday();
  const settings = useStore((s) => s.settings);
  const update = useStore((s) => s.updateSettings);
  const labs = useStore((s) => s.labs);
  const tgLabs = labs.filter((l) => l.triglycerides != null).sort((a, b) => b.date.localeCompare(a.date));
  const health = useStore((s) => s.profile.prefs?.health) ?? [];
  if (!hydrated || !today) return <Loading />;

  return (
    <div className="space-y-4">
      <Link href="/profile" className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-primary">
        <ChevronLeft className="h-4 w-4" aria-hidden /> Profile
      </Link>
      <PageHeader title="Medical safety" subtitle="Please read this. This app is a fitness and wellness tracker, not a medical diagnostic tool." />

      <div role="alert" className="flex gap-3 rounded-2xl border-2 border-danger bg-danger-soft p-4">
        <Siren className="h-7 w-7 shrink-0 text-danger" aria-hidden />
        <div className="text-[15px]">
          <p className="font-bold">Seek emergency care (call 911) for:</p>
          <ul className="mt-1 list-disc pl-5">
            <li>Severe, persistent abdominal pain — especially with nausea or vomiting</li>
            <li>Chest pain, pressure or tightness</li>
            <li>Fainting, severe dizziness, or severe shortness of breath</li>
          </ul>
        </div>
      </div>

      <MedicalAlerts today={today} compact />

      {tgLabs[0] && tgLabs[0].triglycerides! >= 200 && (
      <Card>
        <CardTitle>Triglycerides</CardTitle>
        <ul className="list-disc space-y-1.5 pl-5 text-[15px]">
          <li>Your last recorded triglyceride level was <strong>{tgLabs[0].triglycerides} mg/dL</strong>. The app does not assume that is still your current value.</li>
          <li>Triglycerides at or above 500 mg/dL require <strong>prompt medical follow-up</strong>. Please get an updated fasting lipid panel and review it with your doctor.</li>
          <li>The app does not prescribe medication, and does not recommend supplements as a treatment for high triglycerides. Ask your doctor before taking any.</li>
          <li>The meal plan avoids alcohol and added sugar, measures cooking oil, and uses whole grains and legumes — but your doctor or a registered dietitian should set your final targets.</li>
          <li>Log new results on the <Link href="/progress/log#labs" className="font-semibold text-primary">Log measurements & labs</Link> page. The app shows them as entered and does not interpret them.</li>
        </ul>
      </Card>
      )}

      {health.length > 0 && (
        <Card>
          <CardTitle>From your health screening</CardTitle>
          <p className="text-[15px] text-muted">
            You noted: {health.map((h) => HEALTH_LABEL[h]).join("; ")}. Please talk to your doctor before starting, and tick the box below once they&apos;ve cleared you. Until then the plan keeps
            intensity moderate.
          </p>
        </Card>
      )}

      <Card>
        <CardTitle>Exercise intensity</CardTitle>
        <ul className="list-disc space-y-1.5 pl-5 text-[15px]">
          <li>The plan starts gently: moderate effort (about 5–7 out of 10, you can still talk), walking and cycling instead of running or HIIT.</li>
          <li>No intense HIIT, heavy lifting or aggressive progression until you have appropriate medical clearance.</li>
          <li>Stop exercising and get help for chest pain, unusual shortness of breath, dizziness, or sharp joint pain.</li>
          <li>Missed workouts are never doubled up or &quot;made up&quot; with extra exercise.</li>
        </ul>
        <label className="mt-3 flex min-h-11 items-center gap-2 text-[15px]">
          <input type="checkbox" checked={settings.medicalClearance} onChange={(e) => update({ medicalClearance: e.target.checked })} className="h-5 w-5 accent-[var(--primary)]" />
          My doctor has cleared me for exercise
        </label>
        <div className="mt-2">
          <Field label="Clearance notes (date, any limits your doctor gave)">
            <Input defaultValue={settings.clearanceNote} onBlur={(e) => update({ clearanceNote: e.target.value })} />
          </Field>
        </div>
        <p className="mt-2 text-xs text-faint">Marking clearance only removes the reminder banner; it doesn&apos;t automatically increase intensity.</p>
      </Card>

      <Card>
        <CardTitle>About body-composition numbers</CardTitle>
        <p className="text-[15px]">
          InBody body-fat percentage, fat mass, skeletal muscle mass, lean mass and visceral fat level are estimates from bioelectrical impedance. They are approximate and can change
          with hydration, recent meals, exercise and time of day. Compare scans taken under the same conditions and focus on trends over months, not single readings.
        </p>
      </Card>
    </div>
  );
}
