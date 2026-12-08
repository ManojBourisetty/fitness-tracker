"use client";

import { CartesianGrid, Line, LineChart, ReferenceArea, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { fmt, parseIso } from "@/lib/date";
import type { Point } from "@/lib/progress";
import { Empty } from "@/components/ui";

type Props = {
  points: (Point | { date: string; value: number; kind?: Point["kind"]; label?: string })[];
  unit: string;
  height?: number;
  goalBand?: [number, number];
  goalLabel?: string;
  refLine?: { y: number; label: string };
  emptyText?: string;
  decimals?: number;
};

const KIND_TEXT: Record<string, string> = {
  "original-scan": "Original InBody scan (BIA estimate)",
  scan: "InBody scan (BIA estimate)",
  measured: "Measured",
  lab: "Lab result",
};

/**
 * Single-series trend line (time on a real date axis). Marker shape encodes
 * the data source so measured values and InBody estimates are distinguishable
 * without relying on color: ◆ original scan, ■ later scan, ● measured.
 */
export function TrendChart({ points, unit, height = 220, goalBand, goalLabel, refLine, emptyText = "No entries yet", decimals = 1 }: Props) {
  if (!points.length) return <Empty title={emptyText} />;
  const data = points.map((p) => ({ ...p, t: parseIso(p.date).getTime() }));
  const vals = data.map((d) => d.value).concat(goalBand ?? []).concat(refLine ? [refLine.y] : []);
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const pad = Math.max((max - min) * 0.15, 1);
  const domain: [number, number] = [Math.floor(min - pad), Math.ceil(max + pad)];
  const tMin = data[0].t;
  const tMax = data[data.length - 1].t;
  const tPad = Math.max((tMax - tMin) * 0.05, 86400000 * 3);

  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: -8 }}>
          <CartesianGrid stroke="var(--border)" strokeDasharray="0" vertical={false} />
          <XAxis
            dataKey="t"
            type="number"
            scale="time"
            domain={[tMin - tPad, tMax + tPad]}
            tickFormatter={(t: number) => new Date(t).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
            tick={{ fill: "var(--text-muted)", fontSize: 12 }}
            stroke="var(--border)"
            tickCount={5}
          />
          <YAxis domain={domain} tick={{ fill: "var(--text-muted)", fontSize: 12 }} stroke="var(--border)" width={48} allowDecimals={decimals > 0} />
          {goalBand && (
            <ReferenceArea
              y1={goalBand[0]}
              y2={goalBand[1]}
              fill="var(--success)"
              fillOpacity={0.1}
              stroke="none"
              label={{ value: goalLabel ?? "Goal range", position: "insideTopRight", fill: "var(--text-muted)", fontSize: 11 }}
            />
          )}
          {refLine && <ReferenceLine y={refLine.y} stroke="var(--danger)" strokeDasharray="4 4" label={{ value: refLine.label, position: "insideTopLeft", fill: "var(--text-muted)", fontSize: 11 }} />}
          <Tooltip
            cursor={{ stroke: "var(--text-faint)", strokeWidth: 1 }}
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const p = payload[0].payload as Point & { t: number };
              return (
                <div className="rounded-lg border border-border bg-surface px-3 py-2 text-sm shadow-md">
                  <p className="font-semibold tabular-nums">
                    {p.value.toFixed(decimals)} {unit}
                  </p>
                  <p className="text-xs text-muted">{fmt(p.date, { month: "short", day: "numeric", year: "numeric" })}</p>
                  <p className="text-xs text-muted">{p.label ?? (p.kind ? KIND_TEXT[p.kind] : "")}</p>
                </div>
              );
            }}
          />
          <Line
            type="linear"
            dataKey="value"
            stroke="var(--series-1)"
            strokeWidth={2}
            isAnimationActive={false}
            dot={(props: { cx?: number; cy?: number; payload?: Point; index?: number }) => {
              const { cx = 0, cy = 0, payload, index } = props;
              const k = payload?.kind;
              if (k === "original-scan")
                return <path key={index} d={`M${cx},${cy - 7} L${cx + 7},${cy} L${cx},${cy + 7} L${cx - 7},${cy} Z`} fill="var(--series-1)" stroke="var(--surface)" strokeWidth={2} />;
              if (k === "scan") return <rect key={index} x={cx - 5} y={cy - 5} width={10} height={10} fill="var(--series-1)" stroke="var(--surface)" strokeWidth={2} />;
              return <circle key={index} cx={cx} cy={cy} r={4.5} fill="var(--series-1)" stroke="var(--surface)" strokeWidth={2} />;
            }}
            activeDot={{ r: 6, stroke: "var(--surface)", strokeWidth: 2 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ChartKey({ kinds }: { kinds: Point["kind"][] }) {
  const set = new Set(kinds);
  return (
    <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
      {set.has("original-scan") && <span>◆ Original InBody scan (estimate)</span>}
      {set.has("scan") && <span>■ Later InBody scan (estimate)</span>}
      {set.has("measured") && <span>● Measured (scale / tape)</span>}
      {set.has("lab") && <span>● Lab result</span>}
    </p>
  );
}
