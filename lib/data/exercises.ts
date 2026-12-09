import { homeExercises } from "@/lib/data/exercisesHome";
export type ExerciseKind = "strength" | "core" | "cardio";

export type Exercise = {
  id: string;
  name: string;
  kind: ExerciseKind;
  equipment: string;
  equipmentNote: string;
  primaryMuscles: string[];
  secondaryMuscles: string[];
  /** Machine / setup adjustment, explained for a first-timer. */
  setup: string[];
  steps: string[];
  posture: string;
  mistakes: string[];
  techniqueNotes: string;
  /** Default prescription. Sets are decided by the program week (see lib/schedule.ts). */
  reps: string;
  repTop: number;
  restSec: number;
  /** Seconds of work per set used for duration estimates. */
  workSec: number;
  /** Logging style: weight+reps, reps only (bodyweight), or minutes. */
  log: "weight-reps" | "reps" | "minutes";
  weightLabel?: string;
  /** Built-in video (gym exercises). Others link a YouTube search instead. */
  video?: { id: string; title: string; alt?: { id: string; title: string } };
  youtubeSearch: string;
};

export const exercises: Exercise[] = [
  {
    id: "leg-press",
    name: "Leg Press",
    kind: "strength",
    equipment: "Seated leg press machine (pin-loaded weight stack)",
    equipmentNote:
      "Most Crunch clubs have a seated, pin-loaded leg press and a 45° plate-loaded sled. Start on the seated pin-loaded one: the weight is changed by moving a pin, and there is no plate loading.",
    primaryMuscles: ["Quadriceps (front of thigh)", "Glutes"],
    secondaryMuscles: ["Hamstrings", "Calves"],
    setup: [
      "Move the seat/back pad (lever under or beside the seat) so your knees are bent about 90° when your feet are on the plate.",
      "Place your feet flat, hip-width apart, in the middle of the foot plate.",
      "Set the pin in the weight stack. First time: start very light (e.g. the 2nd–3rd plate).",
      "Hold the side handles lightly.",
    ],
    steps: [
      "Press back into the seat and brace your stomach.",
      "Push through your whole foot (heels included) to straighten your legs.",
      "Stop just before your knees lock.",
      "Lower slowly (about 2–3 seconds) until your knees are back to about 90°.",
    ],
    posture: "Back and hips stay flat against the pad the whole time. Knees point the same direction as your toes.",
    mistakes: [
      "Locking the knees straight at the top",
      "Lowering so far that your hips curl up off the seat",
      "Letting the knees cave inward",
      "Pushing only through the toes",
    ],
    techniqueNotes: "Smooth and controlled. If your lower back lifts off the pad, shorten the range of motion.",
    reps: "10–12",
    repTop: 12,
    restSec: 90,
    workSec: 45,
    log: "weight-reps",
    weightLabel: "Stack weight (lb)",
    video: {
      id: "mq40ebFwhT8",
      title: "How to Adjust & Use the Leg Press Machines Correctly",
      alt: { id: "TTavPkAog5U", title: "How to Use the 45 Degree Leg Press Machine (Planet Fitness)" },
    },
    youtubeSearch: "seated leg press machine how to use beginner",
  },
  {
    id: "chest-press",
    name: "Chest Press Machine",
    kind: "strength",
    equipment: "Seated chest press machine (pin-loaded)",
    equipmentNote: "A seated machine with two handles at chest height and a back pad. The guided path makes it safer than a barbell bench press for a beginner.",
    primaryMuscles: ["Chest (pectorals)"],
    secondaryMuscles: ["Front shoulders", "Triceps"],
    setup: [
      "Adjust the seat height so the handles line up with the middle of your chest.",
      "If there is a handle-depth lever or foot bar, set it so your hands start just in front of your chest (not behind it).",
      "Choose a light weight with the pin.",
      "Sit with your back against the pad and your feet flat on the floor.",
    ],
    steps: [
      "Grip the handles with your wrists straight.",
      "Press the handles forward until your arms are almost straight.",
      "Pause briefly; don't lock your elbows.",
      "Return slowly until your hands are back beside your chest.",
    ],
    posture: "Chest up, shoulder blades gently pulled back and down, head against the pad.",
    mistakes: ["Shrugging the shoulders toward the ears", "Elbows flared straight out to the sides", "Arching the lower back off the pad", "Letting the weight stack slam"],
    techniqueNotes: "Keep the elbows about 45° from your body. Breathe out as you press.",
    reps: "10–12",
    repTop: 12,
    restSec: 75,
    workSec: 40,
    log: "weight-reps",
    weightLabel: "Stack weight (lb)",
    video: {
      id: "0La1aFp-hKA",
      title: "Kenosha YMCA – How to Use the Seated Chest Press",
      alt: { id: "mFhvoFZPY14", title: "How To: Seated Chest Press on Precor Selectorized Machine" },
    },
    youtubeSearch: "seated chest press machine how to use beginner",
  },
  {
    id: "lat-pulldown",
    name: "Lat Pulldown",
    kind: "strength",
    equipment: "Lat pulldown station (cable, wide bar, thigh pad)",
    equipmentNote: "A seat with a knee/thigh pad, a long bar hanging from a cable overhead, and a weight stack.",
    primaryMuscles: ["Lats (upper/middle back)"],
    secondaryMuscles: ["Biceps", "Rear shoulders", "Mid-back"],
    setup: [
      "Adjust the thigh pad so it presses snugly on top of your thighs when you sit (feet flat).",
      "Stand up, grab the bar a little wider than shoulder-width, then sit down with it.",
      "Choose a light weight with the pin.",
    ],
    steps: [
      "Sit tall with arms straight overhead and a slight lean back (about 10–15°).",
      "First pull your shoulder blades down, then drive your elbows down toward your ribs.",
      "Bring the bar to the top of your chest.",
      "Let the bar rise slowly until your arms are straight again.",
    ],
    posture: "Chest lifted, small lean back, neck neutral. The bar comes in front of your face — never behind the neck.",
    mistakes: ["Pulling the bar behind the head", "Leaning far back and using momentum", "Shrugging the shoulders up", "Letting the bar yank your arms up"],
    techniqueNotes: "Think 'elbows to back pockets'. You should feel it under your armpits and across your back.",
    reps: "10–12",
    repTop: 12,
    restSec: 75,
    workSec: 40,
    log: "weight-reps",
    weightLabel: "Stack weight (lb)",
    video: {
      id: "AOpi-p0cJkc",
      title: "Beginner's Guide: Lat Pulldown",
      alt: { id: "yJ85obQYHx8", title: "Cable Lat Pulldown for Beginners" },
    },
    youtubeSearch: "lat pulldown beginner how to",
  },
  {
    id: "seated-leg-curl",
    name: "Seated Leg Curl",
    kind: "strength",
    equipment: "Seated leg curl machine (pin-loaded)",
    equipmentNote: "You sit with legs straight out in front, a pad clamps on top of the thighs, and a lower pad sits behind your ankles.",
    primaryMuscles: ["Hamstrings (back of thigh)"],
    secondaryMuscles: ["Calves"],
    setup: [
      "Adjust the back pad so your knees line up with the machine's pivot point (usually marked with a colored dot).",
      "Set the lower pad so it rests just above your heels, on the back of your lower legs.",
      "Lower the thigh pad until it rests firmly on top of your thighs, just above the knees.",
      "Choose a light weight with the pin.",
    ],
    steps: [
      "Hold the side handles and sit back against the pad.",
      "Bend your knees and pull the lower pad down and back under the seat.",
      "Squeeze the back of your thighs for a moment.",
      "Return slowly until your legs are almost straight.",
    ],
    posture: "Back against the pad, hips down on the seat, ankles relaxed.",
    mistakes: ["Lifting the hips off the seat", "Letting the weight snap your legs straight", "Knees not lined up with the pivot", "Using a weight that forces jerky reps"],
    techniqueNotes: "Slow on the way back (3 seconds). The thigh pad should be snug, not painful.",
    reps: "10–12",
    repTop: 12,
    restSec: 75,
    workSec: 40,
    log: "weight-reps",
    weightLabel: "Stack weight (lb)",
    video: {
      id: "Te2CXCfQweY",
      title: "How to Use the Seated Leg Curl (Planet Fitness)",
      alt: { id: "IOufFLwNOTU", title: "Exercise Tutorial: Technogym Seated Leg Curl Machine" },
    },
    youtubeSearch: "seated leg curl machine how to use",
  },
  {
    id: "seated-cable-row",
    name: "Seated Cable Row",
    kind: "strength",
    equipment: "Seated cable row station (low pulley, foot platform, V-handle)",
    equipmentNote: "A long low bench or seat facing a low cable pulley with foot plates. Use the close-grip V-handle to start.",
    primaryMuscles: ["Mid-back (rhomboids, middle traps)", "Lats"],
    secondaryMuscles: ["Biceps", "Rear shoulders"],
    setup: [
      "Clip a V-handle onto the low cable (ask staff if unsure).",
      "Sit with your feet on the foot plates and knees slightly bent.",
      "Choose a light weight with the pin.",
      "Grab the handle and sit tall so the cable is tight with your arms straight.",
    ],
    steps: [
      "Sit tall with a neutral spine — don't round forward to reach.",
      "Pull the handle toward your belly button, driving the elbows back close to your sides.",
      "Squeeze your shoulder blades together for a moment.",
      "Let your arms straighten slowly, keeping your torso upright.",
    ],
    posture: "Tall chest, shoulders down, torso stays almost still — the arms and shoulder blades do the moving.",
    mistakes: ["Rocking the torso back and forth", "Rounding the lower back at the start", "Shrugging toward the ears", "Pulling to the chest instead of the stomach"],
    techniqueNotes: "Row, don't throw. If you need to swing to move the weight, lower it.",
    reps: "10–12",
    repTop: 12,
    restSec: 75,
    workSec: 40,
    log: "weight-reps",
    weightLabel: "Stack weight (lb)",
    video: {
      id: "OeLb503NZHk",
      title: "Seated Cable Row Tutorial: Build a Strong Back with Proper Form",
      alt: { id: "iitCIXBgDCE", title: "Seated Cable Row Tutorial" },
    },
    youtubeSearch: "seated cable row proper form beginner",
  },
  {
    id: "goblet-squat",
    name: "Goblet Squat",
    kind: "strength",
    equipment: "One dumbbell (dumbbell rack); optional flat bench as a depth target",
    equipmentNote: "Hold a single dumbbell vertically against your chest. A bench behind you gives a safe target to sit toward.",
    primaryMuscles: ["Quadriceps", "Glutes"],
    secondaryMuscles: ["Core", "Adductors (inner thigh)", "Upper back"],
    setup: [
      "Pick a light dumbbell (e.g. 10–20 lb / 4–9 kg to start).",
      "Optional: stand in front of a flat bench so you can sit back toward it.",
      "Hold the dumbbell vertically by one end, cupped against your upper chest, elbows pointing down.",
      "Feet a little wider than hips, toes turned out slightly.",
    ],
    steps: [
      "Brace your stomach and take a breath.",
      "Sit your hips down and back between your heels.",
      "Go as deep as you can while your heels stay down and your chest stays up (or until you lightly touch the bench).",
      "Push through your whole foot to stand back up.",
    ],
    posture: "Chest proud, dumbbell touching your chest, knees following your toes, heels on the floor.",
    mistakes: ["Heels lifting", "Knees caving inward", "Rounding the back / dumbbell drifting away from the chest", "Dropping fast into the bottom"],
    techniqueNotes: "Depth is earned: sitting to a bench is fine for the first weeks.",
    reps: "8–12",
    repTop: 12,
    restSec: 90,
    workSec: 45,
    log: "weight-reps",
    weightLabel: "Dumbbell (lb)",
    video: {
      id: "jZOvxOKYUFc",
      title: "Dumbbell Goblet Squat Tutorial",
      alt: { id: "zsN2WvklwDk", title: "Dumbbell Goblet Squat: Correct Form & Common Mistakes" },
    },
    youtubeSearch: "dumbbell goblet squat beginner form",
  },
  {
    id: "incline-chest-press",
    name: "Incline Chest Press",
    kind: "strength",
    equipment: "Incline chest press machine (selectorized or plate-loaded)",
    equipmentNote: "Like the chest press, but the back pad is reclined so you press up and forward. Choose the pin-loaded version if available.",
    primaryMuscles: ["Upper chest"],
    secondaryMuscles: ["Front shoulders", "Triceps"],
    setup: [
      "Adjust the seat so the handles start about level with your armpit crease / upper chest.",
      "Sit with your back flat on the reclined pad and feet flat on the floor.",
      "Choose a light weight (pin, or no plates on a plate-loaded machine).",
    ],
    steps: [
      "Grip so your forearms point straight along the pressing path.",
      "Press up and forward until your arms are almost straight.",
      "Pause without locking the elbows.",
      "Lower slowly back to the start position.",
    ],
    posture: "Back and head on the pad, shoulder blades down and back, ribs down.",
    mistakes: ["Arching the back off the pad", "Shoulders rolling forward at the top", "Bouncing out of the bottom", "Seat set so low the handles start at the neck"],
    techniqueNotes: "Smooth 2-second press, 2–3-second lowering.",
    reps: "10–12",
    repTop: 12,
    restSec: 75,
    workSec: 40,
    log: "weight-reps",
    weightLabel: "Weight (lb)",
    video: {
      id: "ig0NyNlSce4",
      title: "How To: Incline Chest Press (Hammer Strength)",
      alt: { id: "LiDArz1R2NU", title: "Incline Machine Chest Press" },
    },
    youtubeSearch: "incline chest press machine how to",
  },
  {
    id: "hip-thrust",
    name: "Hip Thrust",
    kind: "strength",
    equipment: "Flat bench + one dumbbell (or the glute/hip thrust machine if your club has one)",
    equipmentNote: "Upper back on the edge of a flat bench, a dumbbell held on the hips. Start with bodyweight only for the first session.",
    primaryMuscles: ["Glutes"],
    secondaryMuscles: ["Hamstrings", "Core"],
    setup: [
      "Sit on the floor with the bottom of your shoulder blades against the long edge of a flat bench (push the bench against a wall or rack so it can't slide).",
      "Feet flat, about hip-width, so your shins are vertical at the top of the movement.",
      "Optional: hold a dumbbell across your hip bones (a pad or folded towel makes it comfortable).",
    ],
    steps: [
      "Tuck your chin slightly and brace your stomach.",
      "Push through your heels and lift your hips until your body is in a straight line from shoulders to knees.",
      "Squeeze your glutes for 1–2 seconds at the top.",
      "Lower your hips under control, almost to the floor.",
    ],
    posture: "Ribs down, chin tucked, pivot around the bench edge. Shins vertical at the top.",
    mistakes: ["Arching the lower back to get higher", "Feet too close or too far away", "Pushing through the toes", "Head thrown back"],
    techniqueNotes: "Beginner option: glute bridge on a mat (same movement with the upper back on the floor).",
    reps: "10–12",
    repTop: 12,
    restSec: 75,
    workSec: 40,
    log: "weight-reps",
    weightLabel: "Dumbbell (lb, 0 = bodyweight)",
    video: {
      id: "nIkB9vckPHU",
      title: "How to do a Dumbbell Hip Thrust (Beginner Friendly)",
      alt: { id: "UmY5lVwpycE", title: "How to Do the Hip Thrust For Beginners" },
    },
    youtubeSearch: "dumbbell hip thrust beginner",
  },
  {
    id: "leg-extension",
    name: "Leg Extension",
    kind: "strength",
    equipment: "Leg extension machine (pin-loaded)",
    equipmentNote: "Seated machine with a padded roller in front of your lower shins.",
    primaryMuscles: ["Quadriceps"],
    secondaryMuscles: [],
    setup: [
      "Adjust the back pad so your knees line up with the machine's pivot point and the back of your knees are at the seat edge.",
      "Set the shin pad so it rests on the front of your lower shins, just above the ankles.",
      "Choose a light weight with the pin.",
    ],
    steps: [
      "Hold the side handles and sit tall.",
      "Straighten your knees to lift the pad until your legs are almost straight.",
      "Squeeze the front of your thighs for a moment.",
      "Lower slowly to the start.",
    ],
    posture: "Hips down on the seat, back against the pad, toes pointing up.",
    mistakes: ["Kicking the weight up with momentum", "Lifting the hips off the seat", "Dropping the weight quickly", "Pad set on the feet instead of the shins"],
    techniqueNotes: "Use moderate weight and a slow lowering. Stop if the front of the knee hurts (mild muscle burn is normal).",
    reps: "12",
    repTop: 12,
    restSec: 60,
    workSec: 40,
    log: "weight-reps",
    weightLabel: "Stack weight (lb)",
    video: {
      id: "8Jqof7z3QYM",
      title: "Planet Fitness – How To Use Leg Extension Machine",
      alt: { id: "2lvdnQg04PM", title: "Exercise Tutorial: Technogym Leg Extension Machine" },
    },
    youtubeSearch: "leg extension machine how to use",
  },
  {
    id: "dead-bug",
    name: "Dead Bug",
    kind: "core",
    equipment: "Exercise mat (stretching area)",
    equipmentNote: "Floor exercise — use the mats in the stretching area.",
    primaryMuscles: ["Deep core (transverse abdominis)", "Abs"],
    secondaryMuscles: ["Hip flexors"],
    setup: ["Lie on your back on a mat.", "Arms straight up toward the ceiling.", "Lift your legs to 'tabletop': hips and knees bent at 90°."],
    steps: [
      "Press your lower back gently into the mat and brace your stomach.",
      "Slowly reach one arm back overhead while extending the opposite leg out, just above the floor.",
      "Go only as far as your lower back stays down.",
      "Return to the start and switch sides. One reach per side = 1 rep.",
    ],
    posture: "Lower back stays in contact with the mat. Head rests on the floor. Breathe out as you reach.",
    mistakes: ["Lower back arching off the mat", "Moving fast", "Holding your breath", "Moving the arm and leg on the same side"],
    techniqueNotes: "Easier: tap the heel to the floor with the knee bent instead of straightening the leg.",
    reps: "6–8 per side",
    repTop: 8,
    restSec: 45,
    workSec: 45,
    log: "reps",
    video: {
      id: "g_BYB0R-4Ws",
      title: "Core Exercise: Dead Bug",
      alt: { id: "Lr2XwWs2WU0", title: "Exercise Demo: Dead Bug Exercise for Beginner" },
    },
    youtubeSearch: "dead bug exercise beginner",
  },
  {
    id: "bird-dog",
    name: "Bird Dog",
    kind: "core",
    equipment: "Exercise mat (stretching area)",
    equipmentNote: "Floor exercise on hands and knees — a folded mat under the knees helps.",
    primaryMuscles: ["Core", "Lower back (spinal erectors)"],
    secondaryMuscles: ["Glutes", "Shoulders"],
    setup: ["Kneel on a mat on hands and knees.", "Hands under shoulders, knees under hips.", "Flat back, eyes looking at the floor."],
    steps: [
      "Brace your stomach as if you're about to be poked.",
      "Slowly reach one arm forward and the opposite leg straight back until both are level with your body.",
      "Hold 2 seconds without letting your hips twist.",
      "Return and switch sides. One reach per side = 1 rep.",
    ],
    posture: "Back stays flat like a table — imagine a cup of water balanced on your lower back.",
    mistakes: ["Arching the back or lifting the leg too high", "Hips rotating open", "Rushing", "Head hanging or craning up"],
    techniqueNotes: "Easier: move just the leg first, then just the arm, before combining.",
    reps: "6–8 per side",
    repTop: 8,
    restSec: 45,
    workSec: 45,
    log: "reps",
    video: {
      id: "wiFNA3sqjCA",
      title: "How to Do the Bird Dog Exercise",
      alt: { id: "ufCbCMlJLAs", title: "Core-Strengthening Exercise: Bird Dog" },
    },
    youtubeSearch: "bird dog exercise how to",
  },
  {
    id: "treadmill-walk",
    name: "Treadmill Walking",
    kind: "cardio",
    equipment: "Treadmill (cardio floor)",
    equipmentNote: "Clip the safety key to your clothing before starting. Start the belt while standing on the side rails, then step on.",
    primaryMuscles: ["Heart & lungs (cardio)", "Legs"],
    secondaryMuscles: ["Glutes", "Calves"],
    setup: [
      "Stand on the side rails, clip the red safety key to your shirt.",
      "Press Quick Start, set speed to about 2.0 mph, then step onto the moving belt.",
      "Increase to a brisk but conversational pace (about 2.8–3.3 mph) and incline 1–3%.",
    ],
    steps: [
      "Walk tall in the middle of the belt.",
      "Swing your arms naturally; hold the rails only for balance.",
      "You should be able to talk in short sentences (moderate effort, about 5–6 out of 10).",
      "Last 3 minutes: lower speed and incline to cool down, then stop the belt before stepping off.",
    ],
    posture: "Upright, eyes forward, relaxed shoulders. Don't lean on the handrails.",
    mistakes: ["Gripping the handrails and leaning back", "Raising the incline before you're comfortable", "Walking at the very front of the belt", "Stepping off a moving belt"],
    techniqueNotes: "Progress time first, then incline (max ~6% until cleared), then speed. No running/HIIT intervals without medical clearance.",
    reps: "20–35 min",
    repTop: 35,
    restSec: 0,
    workSec: 1500,
    log: "minutes",
    video: { id: "Ii71nAaRc_8", title: "Incline Walking On The Treadmill (Tutorial + Tips)" },
    youtubeSearch: "treadmill walking beginner how to use",
  },
  {
    id: "stationary-bike",
    name: "Stationary Cycling",
    kind: "cardio",
    equipment: "Upright or recumbent stationary bike (cardio floor)",
    equipmentNote: "Either bike works. A recumbent bike (with a back rest) is the most comfortable starting point.",
    primaryMuscles: ["Heart & lungs (cardio)", "Quadriceps"],
    secondaryMuscles: ["Glutes", "Hamstrings", "Calves"],
    setup: [
      "Seat height: standing beside the bike, the seat should be about level with your hip bone.",
      "Sitting on it, your knee should keep a slight bend when the pedal is at the bottom.",
      "Recumbent bike: slide the seat so the knee is slightly bent at the farthest pedal position.",
      "Strap your feet into the pedals.",
    ],
    steps: [
      "Start pedalling at a low resistance level (1–4).",
      "Hold a steady pace (about 60–80 RPM) where you can still talk.",
      "Add one resistance level at a time if it feels too easy.",
      "Spend the last 2 minutes at the easiest level to cool down.",
    ],
    posture: "Relaxed grip, slight bend in the elbows, back neutral.",
    mistakes: ["Seat too low (knee pain)", "Seat too high (hips rocking side to side)", "Resistance so high you grind the pedals", "Holding your breath"],
    techniqueNotes: "Low-impact cardio that's easy on knees — a good option on days walking feels hard.",
    reps: "10–20 min",
    repTop: 20,
    restSec: 0,
    workSec: 900,
    log: "minutes",
    video: { id: "rlOOqDgDU3U", title: "How to Set Up Exercise Bike" },
    youtubeSearch: "how to set up stationary exercise bike seat height",
  },
];

/** Every exercise, gym and home/bodyweight. */
export const allExercises: Exercise[] = [...exercises, ...homeExercises];
export const exerciseById: Record<string, Exercise> = Object.fromEntries(allExercises.map((e) => [e.id, e]));

export function youtubeSearchUrl(q: string): string {
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`;
}

/** Accepts a full YouTube URL or a bare 11-char id; returns the id or null. */
export function parseYouTubeId(input: string): string | null {
  const s = input.trim();
  if (/^[\w-]{11}$/.test(s)) return s;
  try {
    const u = new URL(s);
    if (u.hostname.includes("youtu.be")) return u.pathname.slice(1, 12) || null;
    if (u.hostname.includes("youtube.com")) {
      const vParam = u.searchParams.get("v");
      if (vParam) return vParam.slice(0, 11);
      const m = u.pathname.match(/\/(shorts|embed|live)\/([\w-]{11})/);
      if (m) return m[2];
    }
  } catch {
    return null;
  }
  return null;
}
