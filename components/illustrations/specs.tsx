import type { ReactNode } from "react";
import { add, type P, type Pose, type Segment } from "./figure";

export type Callout = { at: P; text: string; label: P };

export type IllustrationSpec = {
  start: Pose;
  end: Pose;
  /** Equipment drawn behind the figure; receives the pose so moving parts follow hands/feet. */
  equipment: (pose: Pose) => ReactNode;
  /** Equipment drawn in front of the figure (e.g. thigh pads). */
  front?: (pose: Pose) => ReactNode;
  arrows: { from: P; to: P; bend?: number }[];
  highlight: Segment[];
  callouts: Callout[];
  startLabel?: string;
  endLabel?: string;
};

const GROUND = 130;

/* ---------- primitives ---------- */
const S = { stroke: "var(--equip)", fill: "var(--equip-fill)", strokeWidth: 1.6, strokeLinejoin: "round" as const };
const Box = ({ x, y, w, h, r = 3, hot = false }: { x: number; y: number; w: number; h: number; r?: number; hot?: boolean }) => (
  <rect x={x} y={y} width={w} height={h} rx={r} {...S} {...(hot ? { stroke: "var(--primary)", strokeWidth: 2 } : {})} />
);
const Bar = ({ a, b, w = 3, hot = false }: { a: P; b: P; w?: number; hot?: boolean }) => (
  <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={hot ? "var(--primary)" : "var(--equip)"} strokeWidth={w} strokeLinecap="round" />
);
const Cable = ({ pts }: { pts: P[] }) => <polyline points={pts.map((p) => p.join(",")).join(" ")} fill="none" stroke="var(--equip)" strokeWidth={1.2} strokeDasharray="1 0" />;
const Pulley = ({ at }: { at: P }) => <circle cx={at[0]} cy={at[1]} r={3.5} {...S} />;
const Floor = () => <line x1={2} y1={GROUND} x2={168} y2={GROUND} stroke="var(--equip)" strokeWidth={2} strokeLinecap="round" />;
const Stack = ({ x, y, w = 16, h = 70, pinRow = 4 }: { x: number; y: number; w?: number; h?: number; pinRow?: number }) => {
  const rows = 10;
  const rh = h / rows;
  return (
    <g>
      <rect x={x - 3} y={y - 8} width={w + 6} height={h + 8} rx={2} fill="none" stroke="var(--equip)" strokeWidth={1.2} />
      {Array.from({ length: rows }, (_, i) => (
        <rect key={i} x={x} y={y + i * rh} width={w} height={rh - 0.8} rx={0.8} {...S} strokeWidth={0.8} />
      ))}
      <circle cx={x + w + 2.5} cy={y + pinRow * rh + rh / 2} r={1.8} fill="var(--accent)" />
    </g>
  );
};
const Mat = ({ x1 = 8, x2 = 162 }: { x1?: number; x2?: number }) => <rect x={x1} y={GROUND - 4} width={x2 - x1} height={4} rx={2} fill="var(--primary-soft)" stroke="var(--primary)" strokeWidth={0.8} />;
const Dumbbell = ({ at, vertical = true }: { at: P; vertical?: boolean }) =>
  vertical ? (
    <g>
      <rect x={at[0] - 1.5} y={at[1] - 9} width={3} height={18} fill="var(--equip)" />
      <rect x={at[0] - 5} y={at[1] - 13} width={10} height={6} rx={1.5} {...S} />
      <rect x={at[0] - 5} y={at[1] + 7} width={10} height={6} rx={1.5} {...S} />
    </g>
  ) : (
    <g>
      <rect x={at[0] - 9} y={at[1] - 1.5} width={18} height={3} fill="var(--equip)" />
      <rect x={at[0] - 13} y={at[1] - 5} width={6} height={10} rx={1.5} {...S} />
      <rect x={at[0] + 7} y={at[1] - 5} width={6} height={10} rx={1.5} {...S} />
    </g>
  );

/* ---------- specs ---------- */

export const specs: Record<string, IllustrationSpec> = {
  "leg-press": {
    start: { shoulder: [54, 66], hip: [72, 96], hand: [76, 102], ankle: [112, 82], foot: -78, kneeBend: -1, elbowBend: 1 },
    end: { shoulder: [54, 66], hip: [72, 96], hand: [76, 102], ankle: [128, 79], foot: -78, kneeBend: -1, elbowBend: 1 },
    equipment: (p) => (
      <g>
        <Floor />
        <Stack x={8} y={30} />
        <Bar a={[30, 112]} b={[150, 112]} w={4} />
        <Bar a={[150, 112]} b={[150, GROUND]} w={4} />
        <Bar a={[60, 112]} b={[60, GROUND]} w={4} />
        <Box x={52} y={100} w={36} h={8} />
        <rect x={38} y={56} width={10} height={44} rx={3} transform="rotate(-28 43 78)" {...S} />
        <Bar a={[80, 104]} b={[80, 112]} w={2.5} />
        <Bar a={[p.ankle[0] + 5, p.ankle[1] + 10]} b={[150, 104]} w={2.5} />
        <rect x={p.ankle[0] + 2} y={p.ankle[1] - 22} width={7} height={38} rx={2} {...S} stroke="var(--primary)" strokeWidth={2} />
      </g>
    ),
    arrows: [{ from: [106, 66], to: [128, 62], bend: -4 }],
    highlight: ["thigh", "glute"],
    callouts: [
      { at: [16, 60], text: "Weight stack + pin", label: [4, 18] },
      { at: [117, 66], text: "Foot plate", label: [110, 40] },
      { at: [40, 72], text: "Back pad (slides)", label: [4, 120] },
      { at: [78, 104], text: "Side handles", label: [84, 124] },
    ],
  },

  "chest-press": {
    start: { shoulder: [66, 62], hip: [70, 98], hand: [72, 66], ankle: [100, 127], foot: 0, elbowBend: 1, kneeBend: -1 },
    end: { shoulder: [66, 62], hip: [70, 98], hand: [104, 64], ankle: [100, 127], foot: 0, elbowBend: 1, kneeBend: -1 },
    equipment: (p) => (
      <g>
        <Floor />
        <Stack x={14} y={36} />
        <Bar a={[44, 24]} b={[44, GROUND]} w={4} />
        <Bar a={[44, 24]} b={[92, 24]} w={4} />
        <Box x={52} y={100} w={30} h={7} />
        <Bar a={[66, 107]} b={[66, GROUND]} w={4} />
        <Box x={52} y={46} w={8} h={54} />
        <Bar a={[92, 24]} b={[p.hand[0] + 2, p.hand[1] - 4]} w={3} hot />
        <rect x={p.hand[0] - 1} y={p.hand[1] - 6} width={6} height={12} rx={2} fill="var(--primary)" />
      </g>
    ),
    arrows: [{ from: [80, 54], to: [104, 54] }],
    highlight: ["upperTorso", "upperArm"],
    callouts: [
      { at: [22, 50], text: "Weight stack", label: [2, 16] },
      { at: [56, 62], text: "Back pad", label: [2, 124] },
      { at: [74, 60], text: "Handles at mid-chest", label: [96, 46] },
      { at: [66, 106], text: "Seat height adjust", label: [76, 118] },
    ],
  },

  "lat-pulldown": {
    start: { shoulder: [74, 62], hip: [80, 98], hand: [80, 22], ankle: [108, 127], foot: 0, elbowBend: 1, kneeBend: -1, headDir: [0.1, -1] },
    end: { shoulder: [74, 62], hip: [80, 98], hand: [80, 62], ankle: [108, 127], foot: 0, elbowBend: 1, kneeBend: -1, headDir: [0.1, -1] },
    equipment: (p) => (
      <g>
        <Floor />
        <Stack x={14} y={50} />
        <Bar a={[44, 6]} b={[44, GROUND]} w={4} />
        <Bar a={[44, 6]} b={[86, 6]} w={4} />
        <Pulley at={[84, 8]} />
        <Pulley at={[30, 8]} />
        <Cable pts={[[22, 50], [30, 11], [84, 11], [p.hand[0], p.hand[1] - 2]]} />
        <Box x={64} y={100} w={30} h={7} />
        <Bar a={[80, 107]} b={[80, GROUND]} w={4} />
        <line x1={p.hand[0] - 14} y1={p.hand[1] - 2} x2={p.hand[0] + 14} y2={p.hand[1] - 2} stroke="var(--primary)" strokeWidth={3.5} strokeLinecap="round" />
      </g>
    ),
    front: () => (
      <g>
        <rect x={94} y={84} width={12} height={8} rx={3} {...S} />
        <Bar a={[100, 92]} b={[100, 98]} w={2} />
      </g>
    ),
    arrows: [{ from: [98, 26], to: [98, 58] }],
    highlight: ["upperTorso", "upperArm"],
    callouts: [
      { at: [94, 20], text: "Wide bar", label: [108, 18] },
      { at: [100, 86], text: "Thigh pad (snug)", label: [104, 72] },
      { at: [22, 70], text: "Weight stack", label: [2, 44] },
      { at: [80, 104], text: "Seat", label: [60, 122] },
    ],
  },

  "seated-leg-curl": {
    start: { shoulder: [62, 56], hip: [70, 92], hand: [78, 98], ankle: [128, 94], foot: -70, kneeBend: -1, elbowBend: 1 },
    end: { shoulder: [62, 56], hip: [70, 92], hand: [78, 98], ankle: [96, 120], foot: -10, kneeBend: -1, elbowBend: 1 },
    equipment: (p) => (
      <g>
        <Floor />
        <Stack x={10} y={40} />
        <Box x={56} y={96} w={46} h={7} />
        <Bar a={[72, 103]} b={[72, GROUND]} w={4} />
        <rect x={50} y={46} width={9} height={50} rx={3} transform="rotate(-12 54 72)" {...S} />
        <circle cx={100} cy={93} r={2.5} fill="var(--accent)" />
        <Bar a={[100, 93]} b={[p.ankle[0], p.ankle[1] + 4]} w={2.5} hot />
        <rect x={p.ankle[0] - 5} y={p.ankle[1] + 3} width={10} height={8} rx={4} fill="var(--primary)" />
      </g>
    ),
    front: () => <rect x={84} y={78} width={18} height={8} rx={3} {...S} />,
    arrows: [{ from: [140, 104], to: [104, 130], bend: -10 }],
    highlight: ["thigh"],
    startLabel: "Start: legs out straight",
    endLabel: "Finish: heels pulled under",
    callouts: [
      { at: [93, 80], text: "Thigh pad (on top)", label: [86, 60] },
      { at: [100, 93], text: "Knee lines up with pivot dot", label: [104, 78] },
      { at: [132, 104], text: "Ankle pad (above heels)", label: [110, 122] },
      { at: [54, 70], text: "Back pad", label: [2, 120] },
    ],
  },

  "seated-cable-row": {
    start: { shoulder: [60, 64], hip: [60, 100], hand: [98, 70], ankle: [116, 104], foot: -75, kneeBend: -1, elbowBend: 1 },
    end: { shoulder: [60, 64], hip: [60, 100], hand: [64, 80], ankle: [116, 104], foot: -75, kneeBend: -1, elbowBend: 1 },
    equipment: (p) => (
      <g>
        <Floor />
        <Box x={20} y={104} w={110} h={7} />
        <Bar a={[30, 111]} b={[30, GROUND]} w={4} />
        <Bar a={[120, 111]} b={[120, GROUND]} w={4} />
        <rect x={118} y={86} width={7} height={18} rx={2} {...S} />
        <Bar a={[150, 30]} b={[150, GROUND]} w={4} />
        <Stack x={140} y={40} w={14} h={60} />
        <Pulley at={[134, 100]} />
        <Cable pts={[[p.hand[0] + 3, p.hand[1]], [134, 97]]} />
        <path d={`M${p.hand[0] - 1},${p.hand[1] - 5} l5,5 l-5,5`} fill="none" stroke="var(--primary)" strokeWidth={3} strokeLinejoin="round" />
      </g>
    ),
    arrows: [{ from: [96, 60], to: [70, 60] }],
    highlight: ["upperTorso", "upperArm"],
    callouts: [
      { at: [98, 68], text: "V-handle", label: [88, 44] },
      { at: [122, 92], text: "Foot plates", label: [120, 120] },
      { at: [147, 60], text: "Weight stack", label: [130, 24] },
      { at: [40, 105], text: "Long seat", label: [2, 122] },
    ],
  },

  "goblet-squat": {
    start: { shoulder: [91, 36], hip: [90, 72], hand: [104, 46], ankle: [89, 128], foot: 0, kneeBend: -1, elbowBend: 1, headDir: [0.05, -1] },
    end: { shoulder: [92, 64], hip: [72, 96], hand: [106, 72], ankle: [89, 128], foot: 0, kneeBend: -1, elbowBend: 1, headDir: [0.4, -1] },
    equipment: (p) => (
      <g>
        <Floor />
        <Box x={34} y={100} w={30} h={6} />
        <Bar a={[38, 106]} b={[38, GROUND]} w={3} />
        <Bar a={[60, 106]} b={[60, GROUND]} w={3} />
        <Dumbbell at={[p.hand[0] + 4, p.hand[1] - 2]} />
      </g>
    ),
    arrows: [{ from: [70, 70], to: [60, 94], bend: 6 }],
    highlight: ["thigh", "glute"],
    startLabel: "Start: stand tall",
    endLabel: "Finish: sit down & back",
    callouts: [
      { at: [108, 44], text: "Dumbbell held at chest", label: [104, 22] },
      { at: [48, 100], text: "Bench = depth target (optional)", label: [2, 88] },
      { at: [94, 128], text: "Heels stay down", label: [110, 118] },
    ],
  },

  "incline-chest-press": {
    start: { shoulder: [52, 68], hip: [70, 100], hand: [56, 72], ankle: [104, 127], foot: 0, elbowBend: 1, kneeBend: -1 },
    end: { shoulder: [52, 68], hip: [70, 100], hand: [82, 44], ankle: [104, 127], foot: 0, elbowBend: 1, kneeBend: -1 },
    equipment: (p) => (
      <g>
        <Floor />
        <Box x={56} y={102} w={30} h={7} />
        <Bar a={[70, 109]} b={[70, GROUND]} w={4} />
        <rect x={34} y={52} width={10} height={54} rx={3} transform="rotate(-32 39 79)" {...S} />
        <Bar a={[22, GROUND]} b={[30, 40]} w={4} />
        <circle cx={30} cy={40} r={3} {...S} />
        <Bar a={[30, 40]} b={[p.hand[0] + 2, p.hand[1] - 3]} w={3} hot />
        <rect x={p.hand[0] - 2} y={p.hand[1] - 7} width={6} height={12} rx={2} fill="var(--primary)" transform={`rotate(-35 ${p.hand[0] + 1} ${p.hand[1] - 1})`} />
      </g>
    ),
    arrows: [{ from: [72, 74], to: [94, 50] }],
    highlight: ["upperTorso", "upperArm"],
    callouts: [
      { at: [36, 78], text: "Reclined back pad", label: [2, 110] },
      { at: [58, 66], text: "Handles", label: [74, 52] },
      { at: [70, 108], text: "Seat height: handles at upper chest", label: [80, 120] },
    ],
  },

  "hip-thrust": {
    start: { shoulder: [46, 98], hip: [74, 120], hand: [70, 114], ankle: [112, 127], foot: 0, kneeBend: -1, elbowBend: -1, headDir: [-1, -0.4] },
    end: { shoulder: [46, 98], hip: [82, 98], hand: [80, 93], ankle: [112, 127], foot: 0, kneeBend: -1, elbowBend: -1, headDir: [-1, -0.5] },
    equipment: (p) => (
      <g>
        <Floor />
        <Box x={8} y={98} w={40} h={8} />
        <Bar a={[14, 106]} b={[14, GROUND]} w={3} />
        <Bar a={[42, 106]} b={[42, GROUND]} w={3} />
        <Dumbbell at={[p.hip[0], p.hip[1] - 8]} vertical={false} />
      </g>
    ),
    arrows: [{ from: [92, 118], to: [92, 92] }],
    highlight: ["glute", "thigh"],
    startLabel: "Start: hips low",
    endLabel: "Finish: straight line shoulders → knees",
    callouts: [
      { at: [34, 98], text: "Bench edge under shoulder blades", label: [2, 80] },
      { at: [80, 110], text: "Dumbbell on hips (optional)", label: [64, 64] },
      { at: [116, 127], text: "Feet flat, shins vertical at top", label: [104, 118] },
    ],
  },

  "leg-extension": {
    start: { shoulder: [64, 56], hip: [70, 94], hand: [78, 100], ankle: [100, 124], foot: 10, kneeBend: -1, elbowBend: 1 },
    end: { shoulder: [64, 56], hip: [70, 94], hand: [78, 100], ankle: [128, 92], foot: -70, kneeBend: -1, elbowBend: 1 },
    equipment: (p) => (
      <g>
        <Floor />
        <Stack x={10} y={40} />
        <Box x={56} y={98} w={44} h={7} />
        <Bar a={[72, 105]} b={[72, GROUND]} w={4} />
        <rect x={52} y={46} width={9} height={52} rx={3} transform="rotate(-8 56 72)" {...S} />
        <circle cx={100} cy={96} r={2.5} fill="var(--accent)" />
        <Bar a={[100, 96]} b={[p.ankle[0] + 3, p.ankle[1] - 4]} w={2.5} hot />
        <rect x={p.ankle[0] + 2} y={p.ankle[1] - 9} width={8} height={10} rx={4} fill="var(--primary)" />
      </g>
    ),
    arrows: [{ from: [114, 128], to: [140, 96], bend: 10 }],
    highlight: ["thigh"],
    callouts: [
      { at: [108, 118], text: "Shin pad (front of ankles)", label: [110, 110] },
      { at: [100, 96], text: "Knee lines up with pivot dot", label: [92, 72] },
      { at: [56, 70], text: "Back pad adjusts", label: [2, 120] },
    ],
  },

  "dead-bug": {
    start: { shoulder: [52, 118], hip: [88, 118], hand: [54, 82], farHand: [56, 82], ankle: [116, 90], farAnkle: [115, 89], foot: 0, kneeBend: -1, elbowBend: 1, headDir: [-1, 0] },
    end: { shoulder: [52, 118], hip: [88, 118], hand: [54, 82], farHand: [16, 112], ankle: [145, 112], farAnkle: [115, 89], foot: 0, kneeBend: -1, elbowBend: 1, farElbowBend: 1, headDir: [-1, 0] },
    equipment: () => (
      <g>
        <Floor />
        <Mat />
      </g>
    ),
    arrows: [
      { from: [130, 82], to: [150, 104], bend: -6 },
      { from: [44, 76], to: [14, 100], bend: 6 },
    ],
    highlight: ["lowerTorso"],
    startLabel: "Start: arms up, knees at 90°",
    endLabel: "Finish: opposite arm & leg reach",
    callouts: [
      { at: [70, 121], text: "Lower back pressed into mat", label: [52, 104] },
      { at: [120, 90], text: "Tabletop: hips & knees 90°", label: [96, 72] },
    ],
  },

  "bird-dog": {
    start: { shoulder: [106, 88], hip: [66, 88], hand: [106, 124], farHand: [108, 124], ankle: [36, 124], farAnkle: [38, 124], foot: 0, kneeBend: -1, farKneeBend: -1, elbowBend: 1, headDir: [1, -0.15] },
    end: { shoulder: [106, 88], hip: [66, 88], hand: [146, 84], farHand: [108, 124], ankle: [36, 124], farAnkle: [8, 86], foot: 0, farFoot: 0, kneeBend: -1, farKneeBend: -1, elbowBend: -1, headDir: [1, -0.15] },
    equipment: () => (
      <g>
        <Floor />
        <Mat />
      </g>
    ),
    arrows: [
      { from: [120, 104], to: [150, 76], bend: -6 },
      { from: [48, 104], to: [16, 78], bend: 6 },
    ],
    highlight: ["lowerTorso", "glute"],
    startLabel: "Start: hands & knees",
    endLabel: "Finish: opposite arm & leg long",
    callouts: [
      { at: [86, 86], text: "Back flat like a table", label: [66, 64] },
      { at: [106, 124], text: "Hand under shoulder", label: [104, 112] },
      { at: [66, 124], text: "Knee under hip", label: [30, 112] },
    ],
  },

  "treadmill-walk": {
    start: { shoulder: [92, 30], hip: [90, 66], hand: [104, 62], farHand: [80, 64], ankle: [106, 123], farAnkle: [76, 121], foot: -5, farFoot: 25, kneeBend: -1, elbowBend: 1, farElbowBend: 1 },
    end: { shoulder: [92, 30], hip: [90, 66], hand: [80, 64], farHand: [104, 62], ankle: [76, 121], farAnkle: [106, 123], foot: 25, farFoot: -5, kneeBend: -1, elbowBend: 1, farElbowBend: 1 },
    equipment: () => (
      <g>
        <Floor />
        <polygon points="30,128 150,122 150,128 30,130" {...S} />
        <circle cx={34} cy={127} r={3} {...S} />
        <circle cx={146} cy={124} r={3} {...S} />
        <Bar a={[140, 122]} b={[148, 52]} w={4} />
        <rect x={132} y={40} width={26} height={14} rx={3} {...S} />
        <Bar a={[136, 66]} b={[112, 68]} w={3} />
        <circle cx={150} cy={58} r={2} fill="var(--danger)" />
      </g>
    ),
    arrows: [
      { from: [120, 136], to: [60, 136] },
    ],
    highlight: ["thigh", "shin"],
    startLabel: "Stride 1",
    endLabel: "Stride 2",
    callouts: [
      { at: [145, 47], text: "Console: speed & incline", label: [96, 18] },
      { at: [150, 58], text: "Safety key (clip on)", label: [116, 76] },
      { at: [80, 126], text: "Walk in the middle of the belt", label: [24, 112] },
    ],
  },

  "stationary-bike": {
    start: { shoulder: [100, 38], hip: [76, 66], hand: [120, 56], ankle: [98, 91], foot: 0, kneeBend: -1, elbowBend: 1 },
    end: { shoulder: [100, 38], hip: [76, 66], hand: [120, 56], ankle: [98, 119], foot: 0, kneeBend: -1, elbowBend: 1 },
    equipment: (p) => (
      <g>
        <Floor />
        <Bar a={[40, GROUND]} b={[150, GROUND]} w={4} />
        <Bar a={[76, 74]} b={[96, 126]} w={4} />
        <Bar a={[96, 126]} b={[128, 56]} w={4} />
        <rect x={64} y={68} width={22} height={6} rx={3} {...S} />
        <Bar a={[126, 56]} b={[118, 54]} w={3} />
        <circle cx={98} cy={105} r={14} fill="none" stroke="var(--equip)" strokeWidth={1.2} strokeDasharray="2 2" />
        <circle cx={120} cy={110} r={14} {...S} />
        <Bar a={[98, 105]} b={[p.ankle[0], p.ankle[1]]} w={2.5} hot />
        <circle cx={98} cy={105} r={2.5} fill="var(--equip)" />
      </g>
    ),
    arrows: [{ from: [80, 94], to: [84, 120], bend: 10 }],
    highlight: ["thigh"],
    startLabel: "Pedal at top",
    endLabel: "Pedal at bottom: slight knee bend",
    callouts: [
      { at: [72, 70], text: "Seat ≈ hip-bone height", label: [2, 50] },
      { at: [122, 55], text: "Handlebars", label: [124, 36] },
      { at: [120, 110], text: "Resistance flywheel", label: [118, 128] },
    ],
  },
};

export { add };
