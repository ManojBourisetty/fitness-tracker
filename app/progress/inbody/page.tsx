"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronLeft, Pencil, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { FileAttachments } from "@/components/FileAttachments";
import { UnitPicker } from "@/components/UnitPicker";
import { Badge, Button, Card, CardTitle, Empty, Field, Input, Loading, Notice, PageHeader, Segmented } from "@/components/ui";
import { FIELD_BY_KEY, SCAN_FIELDS, type ScanFieldDef } from "@/lib/data/baseline";
import { fmt, isValidIso } from "@/lib/date";
import { useHydrated, useToday, useUnits } from "@/lib/hooks";
import { displayUnit, scanIn, scanOut, type Units } from "@/lib/units";
import { round } from "@/lib/nutrition";
import { latestScan, originalScan } from "@/lib/progress";
import { useStore } from "@/lib/store";
import type { InBodyScan, ScanValue } from "@/lib/types";

const GROUPS = [...new Set(SCAN_FIELDS.map((f) => f.group))];
const HEADLINE = SCAN_FIELDS.filter((f) => f.headline);

function fmtVal(v: ScanValue | undefined, f: ScanFieldDef, u: Units) {
  if (!v || v.value == null) return "—";
  const c = scanOut(v.value, v.unit || f.unit, u);
  const unit = c.unit === "level" || c.unit === "ratio" ? "" : c.unit === "%" ? "%" : ` ${c.unit}`;
  return `${c.value}${unit}`;
}

/** Field label with the unit shown in the user's chosen units. */
const unitLabel = (f: ScanFieldDef, u: Units) => (f.unit && f.unit !== "level" ? ` (${displayUnit(f.unit, u)})` : "");

export default function InBodyPage() {
  const hydrated = useHydrated();
  const today = useToday();
  const scans = useStore((s) => s.scans);
  const [view, setView] = useState<"compare" | "history" | "add">(() =>
    typeof window !== "undefined" && new URLSearchParams(window.location.search).get("tab") === "add" ? "add" : "compare"
  );
  const [saved, setSaved] = useState(false);
  if (!hydrated || !today) return <Loading />;

  const orig = originalScan(useStore.getState());
  const latest = latestScan(useStore.getState());
  const unverified = orig ? Object.entries(orig.values).filter(([, v]) => !v.verified).length : 0;
  // No scans yet: start on "Add a scan".
  const shownView = !orig && view === "compare" ? "add" : view;

  return (
    <div className="space-y-4">
      <Link href="/progress" className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-primary">
        <ChevronLeft className="h-4 w-4" aria-hidden /> Progress
      </Link>
      <PageHeader title="InBody history" subtitle={orig ? `${scans.length} scan${scans.length === 1 ? "" : "s"} · first scan ${fmt(orig.date, { month: "short", day: "numeric", year: "numeric" })}` : "No body-composition scans yet. Add one (InBody or similar) to track muscle and fat, not just weight."} />

      <Notice>
        InBody body-fat, muscle, water and visceral-fat numbers are <strong>bioelectrical-impedance estimates</strong>. They shift with hydration, meals, exercise and time of day.
        For fair comparisons, scan at the same time of day, fasted, after using the restroom, and without exercising beforehand.
      </Notice>

      <Segmented
        label="InBody view"
        value={shownView}
        onChange={setView}
        options={[
          { value: "compare", label: "First vs current" },
          { value: "history", label: "All scans" },
          { value: "add", label: "Add a scan" },
        ]}
      />

      {shownView === "compare" && orig && latest && (
        <>
          <Compare orig={orig} latest={latest} />
          {unverified > 0 && (
            <Notice tone="warn" title={`${unverified} value${unverified === 1 ? "" : "s"} on your original scan need checking`}>
              Some numbers were hard to read on the photos (pen marks, cut-off edges or small print). They&apos;re marked <strong>Unverified</strong> below — compare with your
              paper report and correct or confirm them.
            </Notice>
          )}
          <ScanDetail scan={orig} />
        </>
      )}
      {saved && shownView === "history" && (
        <Notice tone="success" title="Scan saved">
          Your new numbers now feed the charts and the{" "}
          <Link href="/progress/review" className="font-semibold text-primary">
            weekly check-in
          </Link>
          , which uses them to adjust next week&apos;s workouts and meals.
        </Notice>
      )}
      {shownView === "history" && <History />}
      {shownView === "add" && (
        <AddScan
          today={today}
          onDone={() => {
            setSaved(true);
            setView("history");
          }}
        />
      )}
    </div>
  );
}

function Compare({ orig, latest }: { orig: InBodyScan; latest: InBodyScan }) {
  const same = orig.id === latest.id;
  const u = useUnits();
  return (
    <Card>
      <CardTitle>Original vs current</CardTitle>
      {same && <p className="mb-2 text-sm text-muted">Only the original scan so far. Add a new scan (e.g. at month 3) to see changes.</p>}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[340px] text-[15px]">
          <thead>
            <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted">
              <th className="py-2 pr-2 font-semibold">Measure</th>
              <th className="py-2 pr-2 font-semibold">
                Original
                <span className="block font-normal normal-case">{fmt(orig.date, { month: "short", day: "numeric", year: "numeric" })}</span>
              </th>
              <th className="py-2 pr-2 font-semibold">
                Current
                <span className="block font-normal normal-case">{fmt(latest.date, { month: "short", day: "numeric", year: "numeric" })}</span>
              </th>
              <th className="py-2 font-semibold">Change</th>
            </tr>
          </thead>
          <tbody>
            {HEADLINE.map((f) => {
              const a = orig.values[f.key];
              const b = latest.values[f.key];
              const d = a?.value != null && b?.value != null ? b.value - a.value : null;
              return (
                <tr key={f.key} className="border-b border-border last:border-0">
                  <td className="py-2 pr-2">
                    {f.label}
                    {f.estimate && <span className="block text-xs text-faint">estimate</span>}
                  </td>
                  <td className="py-2 pr-2 tabular-nums">
                    {fmtVal(a, f, u)} {a && !a.verified && <Badge tone="warn">Unverified</Badge>}
                  </td>
                  <td className="py-2 pr-2 tabular-nums">
                    {same ? "—" : fmtVal(b, f, u)} {!same && b && !b.verified && <Badge tone="warn">Unverified</Badge>}
                  </td>
                  <td className="py-2 tabular-nums">{same || d == null ? "—" : (() => { const c = f.unit === "lb" || f.unit === "in" ? scanOut(d, f.unit, u).value : round(d, f.unit === "ratio" ? 3 : 1); return `${c > 0 ? "+" : ""}${c}`; })()}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function ScanDetail({ scan }: { scan: InBodyScan }) {
  return (
    <Card>
      <CardTitle action={scan.isOriginal ? <Badge tone="primary">Original baseline · locked as source of truth</Badge> : <Badge>Later scan</Badge>}>
        Scan details · {fmt(scan.date, { month: "long", day: "numeric", year: "numeric" })}
        {scan.time ? ` ${scan.time}` : ""}
      </CardTitle>
      {scan.notes && <p className="mb-3 text-sm text-muted">{scan.notes}</p>}
      <ScanImages scan={scan} />
      <div className="mt-3 space-y-4">
        {GROUPS.map((g) => {
          const fields = SCAN_FIELDS.filter((f) => f.group === g && scan.values[f.key]);
          if (!fields.length) return null;
          return (
            <section key={g}>
              <h3 className="mb-1 text-sm font-semibold uppercase tracking-wide text-muted">{g}</h3>
              <ul className="divide-y divide-border rounded-xl border border-border">
                {fields.map((f) => (
                  <ValueRow key={f.key} scan={scan} f={f} />
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </Card>
  );
}

function ValueRow({ scan, f }: { scan: InBodyScan; f: ScanFieldDef }) {
  const update = useStore((s) => s.updateScanValue);
  const v = scan.values[f.key];
  const u = useUnits();
  const base = v.unit || f.unit;
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");

  return (
    <li className="px-3 py-2">
      <div className="flex items-center gap-2">
        <span className="min-w-0 flex-1 text-[15px]">{f.label}</span>
        <span className="font-semibold tabular-nums">{fmtVal(v, f, u)}</span>
        {v.verified ? <ShieldCheck className="h-4 w-4 text-success" aria-label="Verified" /> : <Badge tone="warn">Unverified</Badge>}
        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            setDraft(v.value == null ? "" : String(scanOut(v.value, base, u).value));
            setEditing(!editing);
          }}
          aria-label={`Edit ${f.label}`}
        >
          <Pencil className="h-4 w-4" />
        </Button>
      </div>
      {v.note && <p className="text-xs text-faint">{v.note}</p>}
      {editing && (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <Input type="number" inputMode="decimal" step="any" value={draft} onChange={(e) => setDraft(e.target.value)} className="w-32" aria-label={`Correct value for ${f.label}`} />
          <span className="text-sm text-muted">{displayUnit(base, u)}</span>
          <Button
            size="sm"
            onClick={() => {
              const n = parseFloat(draft);
              update(scan.id, f.key, { value: Number.isFinite(n) ? scanIn(n, base, u) : null, verified: Number.isFinite(n), note: Number.isFinite(n) ? "Entered manually from the paper report." : v.note });
              setEditing(false);
            }}
          >
            Save as verified
          </Button>
          {!v.verified && v.value != null && (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                update(scan.id, f.key, { verified: true, note: "Confirmed against the paper report." });
                setEditing(false);
              }}
            >
              Value is correct
            </Button>
          )}
        </div>
      )}
    </li>
  );
}

function ScanImages({ scan }: { scan: InBodyScan }) {
  const updateScan = useStore((s) => s.updateScan);
  return <FileAttachments ids={scan.imageIds} onChange={(imageIds) => updateScan(scan.id, { imageIds })} label="Add report photo / PDF" />;
}

function History() {
  const scans = useStore((s) => s.scans);
  const del = useStore((s) => s.deleteScan);
  const u = useUnits();
  const [open, setOpen] = useState<string | null>(null);
  const sorted = [...scans].sort((a, b) => b.date.localeCompare(a.date));
  if (!sorted.length) return <Empty title="No scans" />;
  return (
    <div className="space-y-3">
      {sorted.map((s) => (
        <Card key={s.id}>
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="font-bold">
                {fmt(s.date, { month: "long", day: "numeric", year: "numeric" })} {s.isOriginal && <Badge tone="primary">Original</Badge>}
              </p>
              <p className="text-sm text-muted">
                {HEADLINE.slice(0, 5)
                  .map((f) => `${FIELD_BY_KEY[f.key].label.split(" (")[0]}: ${fmtVal(s.values[f.key], f, u)}`)
                  .join(" · ")}
              </p>
            </div>
            <div className="flex shrink-0 gap-1">
              <Button size="sm" variant="secondary" onClick={() => setOpen(open === s.id ? null : s.id)}>
                {open === s.id ? "Hide" : "Details"}
              </Button>
              {!s.isOriginal && (
                <Button size="sm" variant="ghost" onClick={() => confirm("Delete this scan?") && del(s.id)} aria-label="Delete scan">
                  <Trash2 className="h-4 w-4" />
                </Button>
              )}
            </div>
          </div>
          {open === s.id && (
            <div className="mt-3">
              <ScanDetail scan={s} />
            </div>
          )}
        </Card>
      ))}
    </div>
  );
}

function AddScan({ today, onDone }: { today: string; onDone: () => void }) {
  const addScan = useStore((s) => s.addScan);
  const u = useUnits();
  const [date, setDate] = useState(today);
  const [time, setTime] = useState("");
  const [vals, setVals] = useState<Record<string, string>>({});
  const [showAll, setShowAll] = useState(false);
  const [err, setErr] = useState("");
  const [imageIds, setImageIds] = useState<string[]>([]);
  const fields = showAll ? SCAN_FIELDS : HEADLINE;

  const save = () => {
    if (!isValidIso(date) || date > today) return setErr("Pick a valid scan date (not in the future).");
    const values: Record<string, ScanValue> = {};
    for (const [k, s] of Object.entries(vals)) {
      if (s.trim() === "") continue;
      const n = parseFloat(s);
      if (!Number.isFinite(n)) return setErr(`${FIELD_BY_KEY[k].label} isn't a number.`);
      const unit = FIELD_BY_KEY[k].unit;
      values[k] = { value: scanIn(n, unit, u), unit, verified: true, note: `Entered manually${unit === "lb" || unit === "in" ? ` (typed in ${displayUnit(unit, u)})` : ""}.` };
    }
    if (!values.weight) return setErr("Weight is required.");
    addScan({ date, time: time || undefined, source: "manual-entry", imageIds, values });
    onDone();
  };

  return (
    <Card>
      <CardTitle action={<UnitPicker compact />}>Add a new InBody scan</CardTitle>
      <p className="mb-3 text-sm text-muted">Upload the report, pick the units your report is printed in (top right), then type the numbers exactly as printed. Leave anything you don&apos;t have blank — nothing is estimated. After saving, run the weekly check-in to update your plan.</p>
      <div className="mb-4">
        <FileAttachments ids={imageIds} onChange={setImageIds} label="Upload scan photo / PDF" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Scan date">
          <Input type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} />
        </Field>
        <Field label="Time (optional)">
          <Input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
        </Field>
        {fields.map((f) => (
          <Field key={f.key} label={`${f.label}${unitLabel(f, u)}`}>
            <Input type="number" inputMode="decimal" step="any" value={vals[f.key] ?? ""} onChange={(e) => setVals({ ...vals, [f.key]: e.target.value })} />
          </Field>
        ))}
      </div>
      <Button variant="ghost" size="sm" className="mt-2" onClick={() => setShowAll(!showAll)}>
        <Plus className="h-4 w-4" aria-hidden /> {showAll ? "Show main measurements only" : "Show all fields (segmental, water, impedance…)"}
      </Button>
      {err && <p className="mt-2 text-sm text-danger" role="alert">{err}</p>}
      <div className="mt-3">
        <Button onClick={save}>Save scan</Button>
      </div>
    </Card>
  );
}
