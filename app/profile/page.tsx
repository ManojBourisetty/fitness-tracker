"use client";

import { useEffect, useRef, useState } from "react";
import { ClipboardList, Download, HeartPulse, ShieldAlert, Upload } from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Button, Card, CardTitle, Field, Input, Loading, Notice, PageHeader, RowLink } from "@/components/ui";
import { SCAN_SHEET_TARGETS } from "@/lib/data/baseline";
import { fmt, isValidIso, todayIso } from "@/lib/date";
import { useHydrated, useUnits } from "@/lib/hooks";
import { fmtHeight, fmtW, lIn, lOut, wIn, wOut } from "@/lib/units";
import { UnitPicker } from "@/components/UnitPicker";
import { SyncCard } from "@/components/SyncCard";
import { useSync } from "@/lib/sync";
import { getImage, putImage } from "@/lib/imageStore";
import { originalScan } from "@/lib/progress";
import { programEnd } from "@/lib/schedule";
import { exportData, isAppData, useStore } from "@/lib/store";

/** Text/number input that commits on blur, so typing doesn't fight the store. */
function Commit({ value, onCommit, type = "text", ...rest }: { value: string | number; onCommit: (v: string) => void; type?: string } & Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange">) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <Input
      {...rest}
      type={type}
      value={draft ?? String(value)}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => {
        if (draft !== null && draft !== String(value)) onCommit(draft);
        setDraft(null);
      }}
    />
  );
}

const posNum = (s: string, min = 0, max = 100000) => {
  const n = parseFloat(s);
  return Number.isFinite(n) && n >= min && n <= max ? n : null;
};

export default function ProfilePage() {
  const hydrated = useHydrated();
  const data = useStore();
  const u = useUnits();
  const fileRef = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState("");
  const signedIn = useSync((x) => x.status !== "off" && x.status !== "signed-out");
  // Content renders after hydration, so jump to #backup once it exists.
  useEffect(() => {
    if (hydrated && location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView({ block: "start" });
  }, [hydrated]);
  if (!hydrated) return <Loading />;
  const { profile: p, targets: t, settings: s } = data;
  const orig = originalScan(data);
  const ov = orig?.values;

  const exportJson = async () => {
    const d = exportData();
    // Include uploaded scan photos and report files so a restore on a new phone is complete.
    const ids = [...d.scans.flatMap((x) => x.imageIds), ...d.labs.flatMap((x) => x.fileIds ?? []), ...d.reports.flatMap((x) => x.fileIds)];
    const files: Record<string, string> = {};
    for (const id of ids) {
      const v = await getImage(id).catch(() => undefined);
      if (v) files[id] = v;
    }
    const blob = new Blob([JSON.stringify({ ...d, files })], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `my-fitness-journey-backup-${todayIso()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    // Safari needs the URL to stay alive briefly after the click.
    setTimeout(() => URL.revokeObjectURL(a.href), 30_000);
    data.updateSettings({ lastBackupAt: new Date().toISOString() });
    const n = Object.keys(files).length;
    setMsg(`Backup downloaded${n ? ` (includes ${n} uploaded file${n === 1 ? "" : "s"})` : ""}.`);
  };
  const importJson = async (f: File | undefined) => {
    if (!f) return;
    try {
      const parsed = JSON.parse(await f.text());
      if (!isAppData(parsed)) throw new Error("This file isn't a My Fitness Journey backup.");
      if (!confirm("Replace all current data with this backup?")) return;
      const { files, ...rest } = parsed as typeof parsed & { files?: Record<string, string> };
      let n = 0;
      for (const [id, url] of Object.entries(files ?? {})) {
        if (typeof url === "string" && url.startsWith("data:")) {
          await putImage(id, url);
          n++;
        }
      }
      data.importData(rest);
      setMsg(`Backup restored${n ? ` with ${n} file${n === 1 ? "" : "s"}` : ""}.`);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Could not read that file.");
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader title="Profile" subtitle="Your details, goals and targets. Everything is editable." />

      <Card>
        <CardTitle>Units</CardTitle>
        <UnitPicker />
        <p className="mt-2 text-xs text-faint">Applies everywhere — body weight, gym weights, tape measurements, height, charts and InBody values. Your data is stored once and converted for display, so switching back and forth is safe.</p>
      </Card>

      <Card className="divide-y divide-border p-2 md:p-2">
        <RowLink href="/profile/plan" icon={ClipboardList} title="Update my plan" subtitle={p.prefs ? "Goal, food, training and health answers" : "Personalize calories, meals and workouts"} />
        <RowLink href="/profile/safety" icon={ShieldAlert} title="Medical safety" subtitle="Warning signs, exercise clearance, lab results" />
        <RowLink href="/progress/inbody" icon={HeartPulse} title="InBody scans" subtitle={orig ? `First scan ${fmt(orig.date, { month: "short", day: "numeric", year: "numeric" })}` : "Add a body-composition scan"} />
      </Card>

      {ov && (
      <Card>
        <CardTitle>Starting measurements (from your first InBody scan)</CardTitle>
        <div className="grid grid-cols-2 gap-2 text-[15px] md:grid-cols-4">
          {[
            ["Weight", fmtW(ov.weight?.value, u)],
            ["Body fat", `${ov.percentBodyFat?.value}%`],
            ["Fat mass", fmtW(ov.bodyFatMass?.value, u)],
            ["Skeletal muscle", fmtW(ov.skeletalMuscleMass?.value, u)],
            ["Lean body mass", fmtW(ov.leanBodyMass?.value, u)],
            ["Visceral fat level", `${ov.visceralFatLevel?.value}`],
            ["BMI", `${ov.bmi?.value}`],
            ["BMR (estimate)", `${ov.bmr?.value?.toLocaleString()} kcal/day`],
          ].map(([k, v]) => (
            <div key={k} className="rounded-xl bg-surface-2 p-2.5">
              <p className="text-xs text-muted">{k}</p>
              <p className="font-semibold">{v}</p>
            </div>
          ))}
        </div>
        <p className="mt-2 text-xs text-faint">Baseline values are kept separate from future measurements. Correct them on the InBody History page.</p>
      </Card>
      )}

      <Card>
        <CardTitle>About you</CardTitle>
        <div className="grid gap-3 md:grid-cols-2">
          <Field label="Name (optional)">
            <Commit value={p.name} onCommit={(v) => data.updateProfile({ name: v })} />
          </Field>
          <Field label="Gym">
            <Commit value={p.gym} onCommit={(v) => data.updateProfile({ gym: v })} />
          </Field>
          <Field label="Age">
            <Commit type="number" inputMode="numeric" value={p.age} onCommit={(v) => posNum(v, 10, 110) && data.updateProfile({ age: posNum(v)! })} />
          </Field>
          <Field label={`Height (${u.length === "cm" ? "cm" : "inches"})`} hint={`${fmtHeight(p.heightIn, { ...u, length: "in" })} · ${fmtHeight(p.heightIn, { ...u, length: "cm" })}`}>
            <Commit type="number" inputMode="decimal" value={lOut(p.heightIn, u)} onCommit={(v) => { const n = parseFloat(v); const h = Number.isFinite(n) ? lIn(n, u) : NaN; if (h >= 40 && h <= 100) data.updateProfile({ heightIn: h }); }} />
          </Field>
          <Field label="Current activity">
            <Commit value={p.activity} onCommit={(v) => data.updateProfile({ activity: v })} />
          </Field>
          <Field label="Preferred workout time">
            <Commit value={s.workoutTime} onCommit={(v) => data.updateSettings({ workoutTime: v })} />
          </Field>
          <Field label="Main goal">
            <Commit value={p.mainGoal} onCommit={(v) => data.updateProfile({ mainGoal: v })} />
          </Field>
          <Field label="Medical notes">
            <Commit value={p.medicalNotes} onCommit={(v) => data.updateProfile({ medicalNotes: v })} />
          </Field>
        </div>
      </Card>

      <Card>
        <CardTitle>Program & goals</CardTitle>
        <div className="grid gap-3 md:grid-cols-3">
          <Field label="Program start date" hint={`Ends ${fmt(programEnd(p.programStart), { month: "short", day: "numeric", year: "numeric" })}`}>
            <Commit type="date" value={p.programStart} onCommit={(v) => isValidIso(v) && data.updateProfile({ programStart: v })} />
          </Field>
          <Field label={`6-month goal: low (${u.weight})`}>
            <Commit type="number" inputMode="decimal" value={wOut(p.goalWeightLow, u)} onCommit={(v) => { const n = parseFloat(v); const lb = Number.isFinite(n) ? wIn(n, u) : NaN; if (lb >= 100 && lb <= 600) data.updateProfile({ goalWeightLow: lb }); }} />
          </Field>
          <Field label={`6-month goal: high (${u.weight})`}>
            <Commit type="number" inputMode="decimal" value={wOut(p.goalWeightHigh, u)} onCommit={(v) => { const n = parseFloat(v); const lb = Number.isFinite(n) ? wIn(n, u) : NaN; if (lb >= 100 && lb <= 600) data.updateProfile({ goalWeightHigh: lb }); }} />
          </Field>
          <Field label="Daily step goal">
            <Commit type="number" inputMode="numeric" value={s.stepGoal} onCommit={(v) => posNum(v, 1000, 40000) && data.updateSettings({ stepGoal: posNum(v)! })} />
          </Field>
          <Field label="Daily water goal (ml)">
            <Commit type="number" inputMode="numeric" value={s.waterGoalMl} onCommit={(v) => posNum(v, 500, 8000) && data.updateSettings({ waterGoalMl: posNum(v)! })} />
          </Field>
          <Field label={`Weight increase step (${u.weight})`} hint="Used for 'add weight' suggestions">
            <Commit type="number" inputMode="decimal" value={wOut(s.weightIncrementLb, u)} onCommit={(v) => { const n = parseFloat(v); const lb = Number.isFinite(n) ? wIn(n, u) : NaN; if (lb >= 0.5 && lb <= 25) data.updateSettings({ weightIncrementLb: lb }); }} />
          </Field>
        </div>
        <label className="mt-3 flex min-h-11 items-center gap-2 text-[15px]">
          <input type="checkbox" checked={s.setProgression === "hold-two"} onChange={(e) => data.updateSettings({ setProgression: e.target.checked ? "hold-two" : "auto" })} className="h-5 w-5 accent-[var(--primary)]" />
          Stay at 2 sets per exercise (turn off to allow 3 sets from week 5 when sessions feel manageable)
        </label>
      </Card>

      <Card>
        <span id="targets" className="block -translate-y-20" aria-hidden />
        <CardTitle>Nutrition targets</CardTitle>
        <Notice>
          {t.source} Adjust these after your medical review. Your InBody report&apos;s handwritten notes list {SCAN_SHEET_TARGETS.calories.toLocaleString()} kcal · {SCAN_SHEET_TARGETS.protein} g protein ·{" "}
          {SCAN_SHEET_TARGETS.carbs} g carbs · {SCAN_SHEET_TARGETS.fat} g fat; the app&apos;s default protein is lower to avoid very high protein intake unless your clinician recommends it.
        </Notice>
        <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-3">
          {(
            [
              ["calories", "Calories (kcal)", 1200, 5000],
              ["protein", "Protein (g)", 40, 300],
              ["carbs", "Carbs (g)", 50, 500],
              ["fat", "Fat (g)", 20, 200],
              ["fiber", "Fiber (g, at least)", 10, 80],
              ["addedSugarMax", "Added sugar (g, max)", 0, 100],
            ] as const
          ).map(([k, label, min, max]) => (
            <Field key={k} label={label}>
              <Commit type="number" inputMode="numeric" value={t[k]} onCommit={(v) => posNum(v, min, max) !== null && data.updateTargets({ [k]: posNum(v, min, max)!, source: "Edited by you." })} />
            </Field>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" onClick={() => data.updateTargets({ ...SCAN_SHEET_TARGETS, source: "Values from the handwritten notes on your InBody report." })}>
            Use scan-sheet values
          </Button>
        </div>
        <label className="mt-3 flex min-h-11 items-center gap-2 text-[15px]">
          <input type="checkbox" checked={t.reviewedByClinician} onChange={(e) => data.updateTargets({ reviewedByClinician: e.target.checked })} className="h-5 w-5 accent-[var(--primary)]" />
          These targets have been reviewed with my doctor or dietitian
        </label>
      </Card>

      <Card>
        <CardTitle>Appearance</CardTitle>
        <ThemeToggle />
      </Card>

      <SyncCard />

      <Card>
        <span id="backup" className="block -translate-y-20" aria-hidden />
        <CardTitle>Your data</CardTitle>
        <p className="text-[15px] text-muted">
          {signedIn
            ? "Data is saved on this device and synced to your account. A backup file is still a good extra copy."
            : "Data is saved in this browser on this device. Export a backup regularly (especially before clearing Safari data or switching phones), and restore it on any device."}{" "}
          <strong>Last backup: {s.lastBackupAt ? fmt(s.lastBackupAt.slice(0, 10), { month: "short", day: "numeric", year: "numeric" }) : "never"}.</strong>
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button variant="secondary" onClick={exportJson}>
            <Download className="h-4 w-4" aria-hidden /> Export backup
          </Button>
          <Button variant="secondary" onClick={() => fileRef.current?.click()}>
            <Upload className="h-4 w-4" aria-hidden /> Restore backup
          </Button>
          <input ref={fileRef} type="file" accept="application/json,.json" className="sr-only" onChange={(e) => importJson(e.target.files?.[0])} />
          <Button
            variant="danger"
            onClick={() => {
              if (confirm("Erase all logged data and return to the original scan baseline? This can't be undone (export a backup first).")) {
                data.resetAll();
                setMsg("All data reset.");
              }
            }}
          >
            Reset all data
          </Button>
        </div>
        {msg && (
          <p className="mt-2 text-sm text-muted" aria-live="polite">
            {msg}
          </p>
        )}
      </Card>
      <p className="px-1 text-xs text-faint">My Fitness Journey is a fitness and wellness tracker, not a medical diagnostic tool.</p>
    </div>
  );
}
