import { useId } from "react";
import { Arrow, Figure } from "./figure";
import { specs } from "./specs";

const VB = "0 0 170 140";

function Panel({ title, children, desc }: { title: string; children: React.ReactNode; desc: string }) {
  return (
    <figure className="flex flex-col overflow-hidden rounded-xl border border-border bg-surface-2/60">
      <svg viewBox={VB} className="aspect-[17/14] w-full" role="img" aria-label={desc}>
        {children}
      </svg>
      <figcaption className="border-t border-border px-2 py-1.5 text-center text-xs font-semibold text-muted">{title}</figcaption>
    </figure>
  );
}

/** Three panels: equipment diagram, start position (with arrows), finish position. */
export function ExerciseIllustration({ exerciseId, name, compact = false }: { exerciseId: string; name: string; compact?: boolean }) {
  const s = specs[exerciseId];
  const uid = useId().replace(/[:«»]/g, "");
  if (!s) return null;

  const start = (
    <Panel key="start" title={s.startLabel ?? "Start position"} desc={`${name}: starting position, with arrows showing the direction of movement`}>
      {s.equipment(s.start)}
      <Figure pose={s.start} highlight={s.highlight} />
      {s.front?.(s.start)}
      {s.arrows.map((a, i) => (
        <Arrow key={i} id={`${uid}-s${i}`} {...a} />
      ))}
    </Panel>
  );
  const end = (
    <Panel key="end" title={s.endLabel ?? "Finish position"} desc={`${name}: finishing position`}>
      {s.equipment(s.end)}
      <Figure pose={s.end} highlight={s.highlight} />
      {s.front?.(s.end)}
      {s.arrows.map((a, i) => (
        <Arrow key={i} id={`${uid}-e${i}`} from={a.to} to={a.from} bend={-(a.bend ?? 0)} dashed />
      ))}
    </Panel>
  );

  if (compact) return <div className="grid grid-cols-2 gap-2">{[start, end]}</div>;

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        <Panel title="The equipment" desc={`Labeled diagram of the equipment for ${name}`}>
          {s.equipment(s.start)}
          {s.front?.(s.start)}
          {s.callouts.map((c, i) => {
            const w = c.text.length * 3.75;
            const x = Math.max(2, Math.min(c.label[0], 167 - w));
            const lx = Math.max(x, Math.min(c.at[0], x + w));
            const ly = c.at[1] > c.label[1] ? c.label[1] + 2 : c.label[1] - 7;
            return (
              <g key={i}>
                <line x1={c.at[0]} y1={c.at[1]} x2={lx} y2={ly} stroke="var(--accent)" strokeWidth={0.8} />
                <circle cx={c.at[0]} cy={c.at[1]} r={2.2} fill="var(--accent)" />
                <text x={x} y={c.label[1]} fontSize={7} fontWeight={600} fill="var(--text)" stroke="var(--surface)" strokeWidth={2.4} paintOrder="stroke">
                  {c.text}
                </text>
              </g>
            );
          })}
        </Panel>
        {start}
        {end}
      </div>
      <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-1.5 w-4 rounded bg-[var(--muscle)]" aria-hidden /> Muscles worked
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-0.5 w-4 bg-[var(--accent)]" aria-hidden /> Direction of movement (dashed = return slowly)
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-2 w-2 rounded-full bg-[var(--accent)]" aria-hidden /> Adjustment / pin
        </span>
      </p>
    </div>
  );
}
