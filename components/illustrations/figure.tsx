// Tiny 2-D side-view figure renderer with inverse kinematics, so each pose
// is defined by a few anchor points (shoulder, hip, hand, ankle) and the
// elbows/knees are solved automatically with consistent limb lengths.

export type P = [number, number];

export const L = { upperArm: 21, forearm: 19, thigh: 30, shin: 29, foot: 10, head: 7.5, neck: 13 };

export type Pose = {
  shoulder: P;
  hip: P;
  hand: P;
  ankle: P;
  farHand?: P;
  farAnkle?: P;
  elbowBend?: 1 | -1;
  kneeBend?: 1 | -1;
  farElbowBend?: 1 | -1;
  farKneeBend?: 1 | -1;
  /** Degrees, screen coords (0 = right, 90 = down). */
  foot?: number;
  farFoot?: number;
  /** Override head direction (unit-ish vector from shoulder). */
  headDir?: P;
};

export type Segment = "upperTorso" | "lowerTorso" | "glute" | "thigh" | "shin" | "upperArm" | "forearm" | "farUpperArm" | "farThigh" | "farShin";

const sub = (a: P, b: P): P => [a[0] - b[0], a[1] - b[1]];
const add = (a: P, b: P): P => [a[0] + b[0], a[1] + b[1]];
const mul = (a: P, k: number): P => [a[0] * k, a[1] * k];
const len = (a: P) => Math.hypot(a[0], a[1]);
const unit = (a: P): P => {
  const l = len(a) || 1;
  return [a[0] / l, a[1] / l];
};
const lerp = (a: P, b: P, t: number): P => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

/** Solve the middle joint between a and b for segment lengths l1, l2. */
export function solveJoint(a: P, b: P, l1: number, l2: number, bend: 1 | -1): P {
  const d0 = len(sub(b, a));
  const d = Math.min(Math.max(d0, Math.abs(l1 - l2) + 0.01), l1 + l2 - 0.01);
  const base = Math.atan2(b[1] - a[1], b[0] - a[0]);
  const cosA = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d);
  const ang = base + bend * Math.acos(Math.max(-1, Math.min(1, cosA)));
  return [a[0] + l1 * Math.cos(ang), a[1] + l1 * Math.sin(ang)];
}

export function joints(p: Pose) {
  const elbow = solveJoint(p.shoulder, p.hand, L.upperArm, L.forearm, p.elbowBend ?? 1);
  const knee = solveJoint(p.hip, p.ankle, L.thigh, L.shin, p.kneeBend ?? -1);
  const fa = ((p.foot ?? 0) * Math.PI) / 180;
  const toe = add(p.ankle, [L.foot * Math.cos(fa), L.foot * Math.sin(fa)]);
  const hd = p.headDir ? unit(p.headDir) : unit(sub(p.shoulder, p.hip));
  const head = add(p.shoulder, mul(hd, L.neck));
  const farElbow = p.farHand ? solveJoint(p.shoulder, p.farHand, L.upperArm, L.forearm, p.farElbowBend ?? p.elbowBend ?? 1) : undefined;
  const farKnee = p.farAnkle ? solveJoint(p.hip, p.farAnkle, L.thigh, L.shin, p.farKneeBend ?? p.kneeBend ?? -1) : undefined;
  const ffa = ((p.farFoot ?? p.foot ?? 0) * Math.PI) / 180;
  const farToe = p.farAnkle ? add(p.farAnkle, [L.foot * Math.cos(ffa), L.foot * Math.sin(ffa)]) : undefined;
  return { elbow, knee, toe, head, farElbow, farKnee, farToe };
}

const line = (a: P, b: P, w: number, props: Record<string, unknown> = {}) => (
  <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} strokeWidth={w} strokeLinecap="round" {...props} />
);

export function Figure({ pose, highlight = [] }: { pose: Pose; highlight?: Segment[] }) {
  const j = joints(pose);
  const hl = new Set(highlight);
  const muscle = { stroke: "var(--muscle)", opacity: 0.85 };
  return (
    <g>
      {/* far limbs (behind the body) */}
      <g stroke="var(--fig)" opacity={0.4}>
        {pose.farAnkle && j.farKnee && (
          <>
            {line(pose.hip, j.farKnee, 8.5)}
            {line(j.farKnee, pose.farAnkle, 7.5)}
            {j.farToe && line(pose.farAnkle, j.farToe, 5)}
          </>
        )}
        {pose.farHand && j.farElbow && (
          <>
            {line(pose.shoulder, j.farElbow, 6.5)}
            {line(j.farElbow, pose.farHand, 5.5)}
          </>
        )}
      </g>
      {hl.has("farThigh") && j.farKnee && line(pose.hip, j.farKnee, 4.5, muscle)}
      {hl.has("farShin") && j.farKnee && pose.farAnkle && line(j.farKnee, pose.farAnkle, 4, muscle)}
      {hl.has("farUpperArm") && j.farElbow && line(pose.shoulder, j.farElbow, 3.5, muscle)}

      <g stroke="var(--fig)" fill="var(--fig)">
        {line(pose.hip, j.knee, 9)}
        {line(j.knee, pose.ankle, 8)}
        {line(pose.ankle, j.toe, 5.5)}
        {line(pose.hip, pose.shoulder, 12)}
        {line(pose.shoulder, j.head, 5)}
        <circle cx={j.head[0]} cy={j.head[1]} r={L.head} stroke="none" />
        {line(pose.shoulder, j.elbow, 7)}
        {line(j.elbow, pose.hand, 6)}
        <circle cx={pose.hand[0]} cy={pose.hand[1]} r={3.6} stroke="none" />
      </g>

      {/* muscle highlights */}
      {hl.has("upperTorso") && line(lerp(pose.shoulder, pose.hip, 0.08), lerp(pose.shoulder, pose.hip, 0.45), 6, muscle)}
      {hl.has("lowerTorso") && line(lerp(pose.shoulder, pose.hip, 0.5), lerp(pose.shoulder, pose.hip, 0.92), 6, muscle)}
      {hl.has("glute") && <circle cx={pose.hip[0]} cy={pose.hip[1]} r={5} fill="var(--muscle)" opacity={0.85} />}
      {hl.has("thigh") && line(lerp(pose.hip, j.knee, 0.15), lerp(pose.hip, j.knee, 0.85), 5, muscle)}
      {hl.has("shin") && line(lerp(j.knee, pose.ankle, 0.15), lerp(j.knee, pose.ankle, 0.7), 4.5, muscle)}
      {hl.has("upperArm") && line(lerp(pose.shoulder, j.elbow, 0.15), lerp(pose.shoulder, j.elbow, 0.85), 4, muscle)}
      {hl.has("forearm") && line(lerp(j.elbow, pose.hand, 0.15), lerp(j.elbow, pose.hand, 0.8), 3.5, muscle)}
    </g>
  );
}

export function Arrow({ from, to, bend = 0, dashed = false, id }: { from: P; to: P; bend?: number; dashed?: boolean; id: string }) {
  const mid = lerp(from, to, 0.5);
  const n = unit([-(to[1] - from[1]), to[0] - from[0]]);
  const c = add(mid, mul(n, bend));
  return (
    <g>
      <defs>
        <marker id={id} viewBox="0 0 10 10" refX="6" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
          <path d="M0,0 L10,5 L0,10 z" fill="var(--accent)" />
        </marker>
      </defs>
      <path
        d={`M${from[0]},${from[1]} Q${c[0]},${c[1]} ${to[0]},${to[1]}`}
        fill="none"
        stroke="var(--accent)"
        strokeWidth={2.6}
        strokeDasharray={dashed ? "4 3" : undefined}
        strokeLinecap="round"
        markerEnd={`url(#${id})`}
      />
    </g>
  );
}

export { add, sub, mul, unit, lerp };
