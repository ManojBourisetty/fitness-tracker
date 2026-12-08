# My Fitness Journey

A mobile-first personal fitness & nutrition dashboard for a six-month program: date-aware daily workouts and meals, set-by-set workout logging with timers, visual exercise guides, an InBody history seeded from the original paper scan, habit tracking, progress charts and a weekly review.

> A fitness and wellness tracker, **not** a medical diagnostic tool.

## Features

| Area | What it does |
| --- | --- |
| **Today** (first screen) | Today's workout, meals, checklist, water, current weight, six-month progress, current milestone, lipid-panel reminder |
| **Workout** | Auto-selects the day's workout (Mon A · Tue Cardio · Wed B · Thu Cardio · Fri A · Sat Recovery · Sun Rest). Workout timer, rest timer, per-set weight/reps + Done, difficulty rating, notes, skip / reschedule / undo. 2 sets in weeks 1–4, then 3 sets only when recent sessions weren't "hard". Weight suggestions use double progression. |
| **Calendar** | Month view of past and upcoming workouts with status |
| **Exercise guide** | 13 exercises, each with a labeled equipment diagram, start & finish positions with movement arrows and highlighted muscles, setup steps, posture, mistakes and a YouTube video (with alternate, YouTube search and "use my own video") |
| **Units** | Choose lb or kg and in or cm (Profile, or the toggle on the measurement and InBody forms). Applies to body weight, gym weights and suggestions, tape measurements, height, charts and InBody values. Data is stored once (lb/in) and converted for display, so switching is lossless. |
| **Body measurements** | Weight plus 8 tape sites — waist, hips (weekly), chest, neck, upper arm, forearm, thigh, calf (monthly) — each with how-to-measure guidance, a per-site trend chart, and waist-to-height / waist-to-hip screening ratios |
| **Water** | Daily water tracker with an editable goal (tap the pencil; liters or ounces) |
| **Nutrition** | 7-day rotation + fixed overnight-oats breakfast, grams + household measures, estimated kcal/protein/carbs/fat/fiber, prep steps, swaps, editable portions/ingredients with restore-default, eaten tracking, water |
| **Grocery & prep** | Weekly grocery list (cooked→dry/raw conversions) and meal-prep checklist, for this or next week |
| **Progress** | Weight (with goal band), waist, body-fat %, SMM, workout consistency, strength per exercise, triglycerides with dates. Measured values vs InBody estimates are marked with different marker shapes. |
| **InBody history** | Original scan (12/05/2026) as a locked baseline, every transcribed value with Verified/Unverified status and inline correction, original-vs-current comparison, add future scans, attach report photos (kept on device) |
| **Weekly check-in (adaptive plan)** | Pick any week: the app reads that week's weigh-ins, waist, newest InBody scan, newest lab result, workout completion and how sessions felt, then proposes small, capped changes for the next week — cardio minutes, strength mode (progress / hold / lighter week), step goal and meal portions — each with its reason. Applied changes show up on Today, Workout and Nutrition; undo any time. Never adds make-up workouts. |
| **Health reports** | Upload photos or PDFs of lab reports, doctor's notes and scans (kept on the device, included in backups); attach a report to a lab result or InBody scan |
| **Profile** | Editable profile, goals, program start, targets (with "use scan-sheet values"), set progression, theme, JSON backup/restore, reset |
| **Safety** | Triglyceride follow-up, emergency symptoms, exercise clearance, BIA caveats |

## Run locally

Requires Node.js 20.9+.

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # production build
npm run start      # serve the build
npm run lint
```

No environment variables are needed.

## Deploy (Vercel)

1. Push this repository to GitHub.
2. In Vercel: **Add New → Project → Import** the repository. Framework preset: Next.js (auto-detected). No env vars.
3. Deploy. Every push to the production branch redeploys automatically.

CLI alternative: `npx vercel` (preview) / `npx vercel --prod`.

### Install on iPhone

Open the deployed URL in Safari → Share → **Add to Home Screen**. It opens full-screen like an app.

## Data & privacy

All data is stored in the browser on your device (`localStorage`; uploaded photos/PDFs in IndexedDB). Nothing is sent to a server. Because Safari may clear website data for sites you haven't opened in a while, **use Profile → Export backup regularly** (and before switching phones) — the backup includes your uploaded files. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for how to add Supabase sync.

## Nutrition data

Values are estimates based on typical USDA FoodData Central values for generic foods (`lib/data/foods.ts`) and are labeled as estimates in the UI. Brands vary — especially low-fat paneer, soya chunks and roti.

## Project layout

```
app/                 pages (App Router)
components/          UI, charts, exercise illustrations (components/illustrations)
lib/data/            plan content: baseline scan, exercises, program, foods, meals
lib/store.ts         persisted app state (Zustand) — single source of user data
lib/storageAdapter.ts  storage seam (swap for Supabase)
lib/schedule.ts      date → workout, sets, progression
lib/nutrition.ts     macros, household measures, date → meals
lib/progress.ts      habits, series for charts, weekly review
lib/adapt.ts         weekly check-in rules → plan adjustments
lib/adjustment.ts    which adjustment applies on a date
```
