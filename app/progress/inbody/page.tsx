"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Camera, ChevronLeft, ImageOff, Pencil, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { Badge, Button, Card, CardTitle, Empty, Field, Input, Loading, Notice, PageHeader, Segmented } from "@/components/ui";
import { FIELD_BY_KEY, SCAN_FIELDS, type ScanFieldDef } from "@/lib/data/baseline";
import { fmt, isValidIso, uid } from "@/lib/date";
import { useHydrated, useToday } from "@/lib/hooks";
import { deleteImage, fileToDataUrl, getImage, putImage } from "@/lib/imageStore";
import { round } from "@/lib/nutrition";
import { latestScan, originalScan } from "@/lib/progress";
import { useStore } from "@/lib/store";
import type { InBodyScan, ScanValue } from "@/lib/types";

const GROUPS = [...new Set(SCAN_FIELDS.map((f) => f.group))];
const HEADLINE = SCAN_FIELDS.filter((f) => f.headline);

function fmtVal(v: ScanValue | undefined, f: ScanFieldDef) {
  if (!v || v.value == null) return "—";
  const unit = f.unit === "level" || f.unit === "ratio" ? "" : f.unit === "%" ? "%" : ` ${f.unit}`;
  return `${v.value}${unit}`;
}

export default function InBodyPage() {
  const hydrated = useHydrated();
  const today = useToday();
  const scans = useStore((s) => s.scans);
  const [view, setView] = useState<"compare" | "history" | "add">("compare");
  if (!hydrated || !today) return <Loading />;

  const orig = originalScan(useStore.getState());
  const latest = latestScan(useStore.getState());
  const unverified = Object.entries(orig.values).filter(([, v]) => !v.verified).length;

  return (
    <div className="space-y-4">
      <Link href="/progress" className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-primary">
        <ChevronLeft className="h-4 w-4" aria-hidden /> Progress
      </Link>
      <PageHeader title="InBody history" subtitle={`${scans.length} scan${scans.length === 1 ? "" : "s"} · original scan ${fmt(orig.date, { month: "short", day: "numeric", year: "numeric" })}`} />

      <Notice>
        InBody body-fat, muscle, water and visceral-fat numbers are <strong>bioelectrical-impedance estimates</strong>. They shift with hydration, meals, exercise and time of day.
        For fair comparisons, scan at the same time of day, fasted, after using the restroom, and without exercising beforehand.
      </Notice>

      <Segmented
        label="InBody view"
        value={view}
        onChange={setView}
        options={[
          { value: "compare", label: "Original vs current" },
          { value: "history", label: "All scans" },
          { value: "add", label: "Add a scan" },
        ]}
      />

      {view === "compare" && (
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
      {view === "history" && <History />}
      {view === "add" && <AddScan today={today} onDone={() => setView("history")} />}
    </div>
  );
}

function Compare({ orig, latest }: { orig: InBodyScan; latest: InBodyScan }) {
  const same = orig.id === latest.id;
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
                    {fmtVal(a, f)} {a && !a.verified && <Badge tone="warn">Unverified</Badge>}
                  </td>
                  <td className="py-2 pr-2 tabular-nums">
                    {same ? "—" : fmtVal(b, f)} {!same && b && !b.verified && <Badge tone="warn">Unverified</Badge>}
                  </td>
                  <td className="py-2 tabular-nums">{same || d == null ? "—" : `${d > 0 ? "+" : ""}${round(d, f.unit === "ratio" ? 3 : 1)}`}</td>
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
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(v.value == null ? "" : String(v.value));

  return (
    <li className="px-3 py-2">
      <div className="flex items-center gap-2">
        <span className="min-w-0 flex-1 text-[15px]">{f.label}</span>
        <span className="font-semibold tabular-nums">{fmtVal(v, f)}</span>
        {v.verified ? <ShieldCheck className="h-4 w-4 text-success" aria-label="Verified" /> : <Badge tone="warn">Unverified</Badge>}
        <Button size="sm" variant="ghost" onClick={() => setEditing(!editing)} aria-label={`Edit ${f.label}`}>
          <Pencil className="h-4 w-4" />
        </Button>
      </div>
      {v.note && <p className="text-xs text-faint">{v.note}</p>}
      {editing && (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <Input type="number" inputMode="decimal" step="any" value={draft} onChange={(e) => setDraft(e.target.value)} className="w-32" aria-label={`Correct value for ${f.label}`} />
          <span className="text-sm text-muted">{f.unit}</span>
          <Button
            size="sm"
            onClick={() => {
              const n = parseFloat(draft);
              update(scan.id, f.key, { value: Number.isFinite(n) ? n : null, verified: Number.isFinite(n), note: Number.isFinite(n) ? "Entered manually from the paper report." : v.note });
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
  const [urls, setUrls] = useState<Record<string, string | null>>({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    let alive = true;
    Promise.all(scan.imageIds.map(async (id) => [id, (await getImage(id).catch(() => undefined)) ?? null] as const)).then((pairs) => {
      if (alive) setUrls(Object.fromEntries(pairs));
    });
    return () => {
      alive = false;
    };
  }, [scan.imageIds]);

  const onFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    setErr("");
    try {
      const ids: string[] = [];
      for (const f of Array.from(files)) {
        const id = uid();
        await putImage(id, await fileToDataUrl(f));
        ids.push(id);
      }
      updateScan(scan.id, { imageIds: [...scan.imageIds, ...ids] });
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not save the photo.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {scan.imageIds.map((id) => (
          <div key={id} className="relative">
            {urls[id] ? (
              <a href={urls[id]!} target="_blank" rel="noreferrer">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={urls[id]!} alt="Scan report photo" className="h-28 w-24 rounded-lg border border-border object-cover" />
              </a>
            ) : (
              <span className="flex h-28 w-24 items-center justify-center rounded-lg border border-dashed border-border text-faint">
                <ImageOff className="h-5 w-5" aria-label="Image not available on this device" />
              </span>
            )}
            <button
              onClick={async () => {
                if (!confirm("Remove this photo?")) return;
                await deleteImage(id).catch(() => undefined);
                updateScan(scan.id, { imageIds: scan.imageIds.filter((x) => x !== id) });
              }}
              className="absolute -right-2 -top-2 flex h-7 w-7 items-center justify-center rounded-full border border-border bg-surface"
              aria-label="Remove photo"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
        <label className="flex h-28 w-24 cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-border text-center text-xs font-semibold text-primary hover:bg-surface-2">
          <Camera className="h-5 w-5" aria-hidden />
          {busy ? "Saving…" : "Add photo"}
          <input type="file" accept="image/*" multiple className="sr-only" onChange={(e) => onFiles(e.target.files)} disabled={busy} />
        </label>
      </div>
      <p className="mt-1 text-xs text-faint">
        Photos are stored only on this device (not uploaded anywhere) and aren&apos;t read automatically — type the numbers in yourself so nothing is guessed.
      </p>
      {err && <p className="text-sm text-danger">{err}</p>}
    </div>
  );
}

function History() {
  const scans = useStore((s) => s.scans);
  const del = useStore((s) => s.deleteScan);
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
                  .map((f) => `${FIELD_BY_KEY[f.key].label.split(" (")[0]}: ${fmtVal(s.values[f.key], f)}`)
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
  const [date, setDate] = useState(today);
  const [time, setTime] = useState("");
  const [vals, setVals] = useState<Record<string, string>>({});
  const [showAll, setShowAll] = useState(false);
  const [err, setErr] = useState("");
  const fields = showAll ? SCAN_FIELDS : HEADLINE;

  const save = () => {
    if (!isValidIso(date) || date > today) return setErr("Pick a valid scan date (not in the future).");
    const values: Record<string, ScanValue> = {};
    for (const [k, s] of Object.entries(vals)) {
      if (s.trim() === "") continue;
      const n = parseFloat(s);
      if (!Number.isFinite(n)) return setErr(`${FIELD_BY_KEY[k].label} isn't a number.`);
      values[k] = { value: n, unit: FIELD_BY_KEY[k].unit, verified: true, note: "Entered manually." };
    }
    if (!values.weight) return setErr("Weight is required.");
    addScan({ date, time: time || undefined, source: "manual-entry", imageIds: [], values });
    onDone();
  };

  return (
    <Card>
      <CardTitle>Add a new InBody scan</CardTitle>
      <p className="mb-3 text-sm text-muted">Type the numbers exactly as printed. Leave anything you don&apos;t have blank — nothing is estimated. You can attach photos of the report after saving (in All scans → Details).</p>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Scan date">
          <Input type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} />
        </Field>
        <Field label="Time (optional)">
          <Input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
        </Field>
        {fields.map((f) => (
          <Field key={f.key} label={`${f.label}${f.unit && f.unit !== "level" ? ` (${f.unit})` : ""}`}>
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
