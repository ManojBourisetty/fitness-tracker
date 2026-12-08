"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ChevronLeft, Paperclip, Ruler, Trash2 } from "lucide-react";
import { UnitPicker } from "@/components/UnitPicker";
import { SITES, type SiteKey } from "@/lib/data/measurements";
import { bodyWeightRange, fmtL, fmtW, lIn, wIn } from "@/lib/units";
import { FileAttachments } from "@/components/FileAttachments";
import { Badge, Button, Card, CardTitle, Empty, Field, Input, Loading, Notice, PageHeader, Segmented } from "@/components/ui";
import { deleteImage } from "@/lib/imageStore";
import type { BodyMeasurement, HealthReport } from "@/lib/types";
import { fmt, isValidIso } from "@/lib/date";
import { useHydrated, useToday, useUnits } from "@/lib/hooks";
import { useStore } from "@/lib/store";

const num = (s: string) => {
  const n = parseFloat(s);
  return Number.isFinite(n) ? n : undefined;
};

export default function LogPage() {
  const hydrated = useHydrated();
  const today = useToday();
  const ready = hydrated && Boolean(today);
  // Content renders after hydration, so jump to #labs / #reports once it exists.
  useEffect(() => {
    if (!ready || !location.hash) return;
    document.getElementById(location.hash.slice(1))?.scrollIntoView({ block: "start" });
  }, [ready]);
  if (!ready || !today) return <Loading />;
  return (
    <div className="space-y-4">
      <Link href="/progress" className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-primary">
        <ChevronLeft className="h-4 w-4" aria-hidden /> Progress
      </Link>
      <PageHeader title="Log measurements, labs & reports" subtitle="Everything here is a measured value you enter yourself. New entries feed the charts and the weekly check-in that adjusts your plan." />
      <MeasurementForm today={today} />
      <LabForm today={today} />
      <ReportsCard today={today} />
    </div>
  );
}

function siteValue(m: BodyMeasurement, k: SiteKey): number | undefined {
  return k === "waist" ? m.waistIn : m.sites?.[k];
}

function MeasurementForm({ today }: { today: string }) {
  const { measurements, addMeasurement, deleteMeasurement, profile } = useStore();
  const u = useUnits();
  const [date, setDate] = useState(today);
  const [w, setW] = useState("");
  const [vals, setVals] = useState<Partial<Record<SiteKey, string>>>({});
  const [showMonthly, setShowMonthly] = useState(false);
  const [note, setNote] = useState("");
  const [err, setErr] = useState("");
  const [ok, setOk] = useState("");

  const save = () => {
    setOk("");
    if (!isValidIso(date)) return setErr("Pick a valid date.");
    if (date > today) return setErr("Date can't be in the future.");
    const wv = num(w);
    const [wMin, wMax] = bodyWeightRange(u);
    if (wv != null && (wv < wMin || wv > wMax)) return setErr(`Weight looks off — enter ${u.weight === "kg" ? "kilograms" : "pounds"}.`);
    const sites: NonNullable<BodyMeasurement["sites"]> = {};
    let waistIn: number | undefined;
    for (const site of SITES) {
      const raw = vals[site.key];
      if (raw == null || raw.trim() === "") continue;
      const v = num(raw);
      if (v == null) return setErr(`${site.label} isn't a number.`);
      const inches = lIn(v, u);
      if (inches < site.range[0] || inches > site.range[1]) return setErr(`${site.label} looks off — enter ${u.length === "cm" ? "centimeters" : "inches"}.`);
      if (site.key === "waist") waistIn = inches;
      else sites[site.key] = inches;
    }
    if (wv == null && waistIn == null && !Object.keys(sites).length) return setErr("Enter a weight and/or at least one measurement.");
    addMeasurement({ date, weightLb: wv != null ? wIn(wv, u) : undefined, waistIn, sites: Object.keys(sites).length ? sites : undefined, note: note || undefined });
    setW("");
    setVals({});
    setNote("");
    setErr("");
    setOk("Saved.");
  };

  // Latest value of each site (for placeholders and ratios).
  const latest = (k: SiteKey) => [...measurements].reverse().find((m) => siteValue(m, k) != null);
  const latestWaist = latest("waist")?.waistIn;
  const latestHips = latest("hips")?.sites?.hips;
  const whtr = latestWaist && profile.heightIn ? latestWaist / profile.heightIn : null;
  const whr = latestWaist && latestHips ? latestWaist / latestHips : null;

  const siteInput = (site: (typeof SITES)[number]) => {
    const last = latest(site.key);
    const lastV = last ? siteValue(last, site.key) : undefined;
    return (
      <div key={site.key}>
        <Field label={`${site.label} (${u.length})`} hint={lastV != null ? `Last: ${fmtL(lastV, u)} on ${fmt(last!.date)}` : undefined}>
          <Input
            type="number"
            inputMode="decimal"
            step="0.1"
            value={vals[site.key] ?? ""}
            onChange={(e) => setVals({ ...vals, [site.key]: e.target.value })}
            aria-describedby={`how-${site.key}`}
          />
        </Field>
        <details className="mt-1 text-xs text-muted">
          <summary className="inline-flex min-h-8 cursor-pointer items-center gap-1 font-semibold text-primary">
            <Ruler className="h-3.5 w-3.5" aria-hidden /> How to measure
          </summary>
          <p id={`how-${site.key}`} className="mt-1">
            {site.how}
          </p>
        </details>
      </div>
    );
  };

  return (
    <Card>
      <CardTitle action={<UnitPicker compact />}>Weight & body measurements</CardTitle>
      <p className="mb-3 text-sm text-muted">
        Weigh in the morning after the bathroom, before eating. Measure with a soft tape, snug but not squeezing, same side and same time of day. Waist and hips weekly; the others once a month is plenty.
      </p>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Date">
          <Input type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} />
        </Field>
        <Field label={`Weight (${u.weight})`}>
          <Input type="number" inputMode="decimal" step="0.1" value={w} onChange={(e) => setW(e.target.value)} />
        </Field>
      </div>
      <h3 className="mb-2 mt-4 text-sm font-semibold uppercase tracking-wide text-muted">Weekly</h3>
      <div className="grid grid-cols-2 gap-3">{SITES.filter((x) => x.frequency === "weekly").map(siteInput)}</div>
      <button type="button" className="mt-3 inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-primary" onClick={() => setShowMonthly(!showMonthly)} aria-expanded={showMonthly}>
        {showMonthly ? "Hide" : "Show"} monthly measurements (chest, neck, arm, forearm, thigh, calf)
      </button>
      {showMonthly && <div className="mt-2 grid grid-cols-2 gap-3">{SITES.filter((x) => x.frequency === "monthly").map(siteInput)}</div>}
      <div className="mt-3">
        <Field label="Note (optional)">
          <Input value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
      </div>
      {err && <p className="mt-2 text-sm text-danger" role="alert">{err}</p>}
      {ok && <p className="mt-2 text-sm text-success" aria-live="polite">{ok}</p>}
      <Button className="mt-3" onClick={save}>
        Save
      </Button>

      {(whtr || whr) && (
        <div className="mt-5 grid grid-cols-2 gap-2">
          {whtr && (
            <div className="rounded-xl bg-surface-2 p-3">
              <p className="text-xs font-medium uppercase tracking-wide text-muted">Waist ÷ height</p>
              <p className="mt-1 text-lg font-bold tabular-nums">{whtr.toFixed(2)}</p>
              <p className="text-xs text-muted">Under 0.50 is the commonly used healthier range.</p>
            </div>
          )}
          {whr && (
            <div className="rounded-xl bg-surface-2 p-3">
              <p className="text-xs font-medium uppercase tracking-wide text-muted">Waist ÷ hips</p>
              <p className="mt-1 text-lg font-bold tabular-nums">{whr.toFixed(2)}</p>
              <p className="text-xs text-muted">WHO uses ≥ {profile.sex === "female" ? "0.85" : "0.90"} as raised risk.</p>
            </div>
          )}
          <p className="col-span-2 text-xs text-faint">Screening indicators from your latest waist{whr ? ", hips" : ""} and profile height — not a diagnosis.</p>
        </div>
      )}

      <h3 className="mb-1 mt-5 text-sm font-semibold uppercase tracking-wide text-muted">History</h3>
      {measurements.length === 0 ? (
        <Empty title="No measurements yet">Your starting weight comes from the original InBody scan.</Empty>
      ) : (
        <ul className="divide-y divide-border">
          {[...measurements].reverse().map((m) => {
            const parts = SITES.filter((site) => siteValue(m, site.key) != null).map((site) => `${site.label.replace(" (right)", "")} ${fmtL(siteValue(m, site.key), u)}`);
            return (
              <li key={m.id} className="flex items-start gap-2 py-2 text-[15px]">
                <span className="w-24 shrink-0 text-muted">{fmt(m.date, { month: "short", day: "numeric", year: "2-digit" })}</span>
                <span className="min-w-0 flex-1">
                  {m.weightLb != null && <span className="mr-3 font-semibold">{fmtW(m.weightLb, u)}</span>}
                  {parts.length > 0 && <span className="block text-sm">{parts.join(" · ")}</span>}
                  {m.note && <span className="block text-xs text-muted">{m.note}</span>}
                </span>
                <Button size="sm" variant="ghost" onClick={() => confirm("Delete this entry?") && deleteMeasurement(m.id)} aria-label="Delete entry">
                  <Trash2 className="h-4 w-4" />
                </Button>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

function LabForm({ today }: { today: string }) {
  const { labs, addLab, deleteLab } = useStore();
  const [date, setDate] = useState(today);
  const [tg, setTg] = useState("");
  const [tc, setTc] = useState("");
  const [ldl, setLdl] = useState("");
  const [hdl, setHdl] = useState("");
  const [fasting, setFasting] = useState(true);
  const [note, setNote] = useState("");
  const [err, setErr] = useState("");
  const [fileIds, setFileIds] = useState<string[]>([]);
  const [saved, setSaved] = useState(false);

  const save = () => {
    if (!isValidIso(date) || date > today) return setErr("Pick a valid date (not in the future).");
    const v = { triglycerides: num(tg), totalCholesterol: num(tc), ldl: num(ldl), hdl: num(hdl) };
    if (Object.values(v).every((x) => x == null)) return setErr("Enter at least one value.");
    if (Object.values(v).some((x) => x != null && (x <= 0 || x > 10000))) return setErr("Values should be in mg/dL.");
    addLab({ date, datePrecision: "day", fasting, note: note || undefined, fileIds: fileIds.length ? fileIds : undefined, ...v });
    setFileIds([]);
    setSaved(true);
    setTg("");
    setTc("");
    setLdl("");
    setHdl("");
    setNote("");
    setErr("");
  };

  return (
    <Card>
      <span id="labs" className="block -translate-y-20" aria-hidden />
      <CardTitle>Lab results (lipid panel)</CardTitle>
      <Notice tone="warn">Triglycerides at or above 500 mg/dL need prompt medical follow-up. Results are stored as entered — the app does not interpret them.</Notice>
      <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-3">
        <Field label="Test date">
          <Input type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} />
        </Field>
        <Field label="Triglycerides (mg/dL)">
          <Input type="number" inputMode="numeric" value={tg} onChange={(e) => setTg(e.target.value)} />
        </Field>
        <Field label="Total cholesterol">
          <Input type="number" inputMode="numeric" value={tc} onChange={(e) => setTc(e.target.value)} />
        </Field>
        <Field label="LDL">
          <Input type="number" inputMode="numeric" value={ldl} onChange={(e) => setLdl(e.target.value)} />
        </Field>
        <Field label="HDL">
          <Input type="number" inputMode="numeric" value={hdl} onChange={(e) => setHdl(e.target.value)} />
        </Field>
        <Field label="Note">
          <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Lab name, doctor's comments…" />
        </Field>
      </div>
      <div className="mt-3">
        <p className="mb-1.5 text-sm font-medium">Lab report (optional)</p>
        <FileAttachments ids={fileIds} onChange={setFileIds} label="Upload report photo / PDF" />
      </div>
      <label className="mt-2 flex min-h-11 items-center gap-2 text-[15px]">
        <input type="checkbox" checked={fasting} onChange={(e) => setFasting(e.target.checked)} className="h-5 w-5 accent-[var(--primary)]" /> Fasting test
      </label>
      {err && <p className="mt-2 text-sm text-danger" role="alert">{err}</p>}
      <Button className="mt-2" onClick={save}>
        Save lab result
      </Button>
      {saved && (
        <div className="mt-3">
          <Notice tone="success" title="Lab result saved">
            It&apos;s on the triglyceride chart and will be used by the{" "}
            <Link href="/progress/review" className="font-semibold text-primary">
              weekly check-in
            </Link>
            . Review results with your doctor.
          </Notice>
        </div>
      )}

      <h3 className="mb-1 mt-5 text-sm font-semibold uppercase tracking-wide text-muted">History</h3>
      <ul className="divide-y divide-border">
        {[...labs].reverse().map((l) => (
          <li key={l.id} className="flex items-start gap-2 py-2 text-[15px]">
            <span className="w-28 shrink-0 text-muted">{l.datePrecision === "month" ? fmt(l.date, { month: "short", year: "numeric" }) : fmt(l.date, { month: "short", day: "numeric", year: "numeric" })}</span>
            <span className="flex-1">
              {l.triglycerides != null && <span className="mr-3 font-semibold">TG {l.triglycerides}</span>}
              {l.totalCholesterol != null && <span className="mr-3">TC {l.totalCholesterol}</span>}
              {l.ldl != null && <span className="mr-3">LDL {l.ldl}</span>}
              {l.hdl != null && <span className="mr-3">HDL {l.hdl}</span>}
              <span className="ml-1 inline-flex gap-1">
                {l.isBaseline && <Badge tone="warn">Last reported (baseline)</Badge>}
                {l.fasting && <Badge>Fasting</Badge>}
              </span>
              {l.note && <span className="block text-xs text-muted">{l.note}</span>}
              {l.fileIds?.length ? <LabFiles id={l.id} ids={l.fileIds} /> : null}
            </span>
            {!l.isBaseline && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  if (!confirm("Delete this lab result (and its attached files)?")) return;
                  l.fileIds?.forEach((f) => deleteImage(f).catch(() => undefined));
                  deleteLab(l.id);
                }}
                aria-label="Delete lab result"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            )}
          </li>
        ))}
      </ul>
    </Card>
  );
}

function LabFiles({ id, ids }: { id: string; ids: string[] }) {
  const [open, setOpen] = useState(false);
  return (
    <span className="mt-1 block">
      <button type="button" className="inline-flex min-h-9 items-center gap-1 text-xs font-semibold text-primary" onClick={() => setOpen(!open)}>
        <Paperclip className="h-3.5 w-3.5" aria-hidden /> {ids.length} attached file{ids.length === 1 ? "" : "s"} {open ? "· hide" : "· show"}
      </button>
      {open && (
        <span className="mt-1 block">
          <FileAttachments ids={ids} onChange={(next) => useStore.setState((s) => ({ labs: s.labs.map((l) => (l.id === id ? { ...l, fileIds: next } : l)) }))} label="Add file" />
        </span>
      )}
    </span>
  );
}

const KIND_LABEL: Record<HealthReport["kind"], string> = { lab: "Lab report", doctor: "Doctor's note", inbody: "Body scan", other: "Other" };
const KIND_SHORT: Record<HealthReport["kind"], string> = { lab: "Lab", doctor: "Doctor", inbody: "Scan", other: "Other" };

function ReportsCard({ today }: { today: string }) {
  const { reports, addReport, deleteReport } = useStore();
  const [date, setDate] = useState(today);
  const [title, setTitle] = useState("");
  const [kind, setKind] = useState<HealthReport["kind"]>("lab");
  const [note, setNote] = useState("");
  const [fileIds, setFileIds] = useState<string[]>([]);
  const [err, setErr] = useState("");

  const save = () => {
    if (!isValidIso(date) || date > today) return setErr("Pick a valid date (not in the future).");
    if (!fileIds.length) return setErr("Upload at least one photo or PDF.");
    addReport({ date, title: title.trim() || KIND_LABEL[kind], kind, note: note || undefined, fileIds });
    setTitle("");
    setNote("");
    setFileIds([]);
    setErr("");
  };

  return (
    <Card>
      <span id="reports" className="block -translate-y-20" aria-hidden />
      <CardTitle>Health reports & documents</CardTitle>
      <p className="mb-3 text-sm text-muted">
        Keep any report in one place — blood work, doctor&apos;s notes, other body scans. For numbers that should change your plan, also enter them above (labs) or on{" "}
        <Link href="/progress/inbody?tab=add" className="font-semibold text-primary">
          InBody history
        </Link>
        .
      </p>
      <Segmented
        label="Report type"
        value={kind}
        onChange={setKind}
        options={(Object.keys(KIND_LABEL) as HealthReport["kind"][]).map((k) => ({ value: k, label: KIND_SHORT[k] }))}
      />
      <div className="mt-3 grid grid-cols-2 gap-3">
        <Field label="Date">
          <Input type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} />
        </Field>
        <Field label="Title">
          <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={KIND_LABEL[kind]} />
        </Field>
      </div>
      <div className="mt-3">
        <FileAttachments ids={fileIds} onChange={setFileIds} label="Upload photo / PDF" />
      </div>
      <div className="mt-3">
        <Field label="Note (optional)">
          <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Doctor's comments, follow-up date…" />
        </Field>
      </div>
      {err && <p className="mt-2 text-sm text-danger" role="alert">{err}</p>}
      <Button className="mt-3" onClick={save}>
        Save report
      </Button>

      <h3 className="mb-1 mt-5 text-sm font-semibold uppercase tracking-wide text-muted">Saved reports</h3>
      {reports.length === 0 ? (
        <Empty title="No reports yet">Upload a photo or PDF of any health report to keep it with your progress.</Empty>
      ) : (
        <ul className="divide-y divide-border">
          {[...reports].reverse().map((r) => (
            <li key={r.id} className="py-3">
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{r.title}</p>
                  <p className="text-sm text-muted">
                    {fmt(r.date, { month: "short", day: "numeric", year: "numeric" })} · {KIND_LABEL[r.kind]}
                  </p>
                  {r.note && <p className="text-sm text-muted">{r.note}</p>}
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    if (!confirm("Delete this report and its files?")) return;
                    r.fileIds.forEach((f) => deleteImage(f).catch(() => undefined));
                    deleteReport(r.id);
                  }}
                  aria-label="Delete report"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
              <div className="mt-2">
                <FileAttachments ids={r.fileIds} onChange={(next) => useStore.setState((s) => ({ reports: s.reports.map((x) => (x.id === r.id ? { ...x, fileIds: next } : x)) }))} label="Add file" />
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
