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
| **Offline** | Every screen and its code are cached on the device after the first visit, so the app opens and saves with no signal (e.g. in the gym). A banner shows when you're offline; videos need a connection. |
| **Accounts** | Sign in with an email link or 6-digit code (no password). Each user's data and uploaded files are stored in their own account and appear on any device they sign in on; another person signing in on the same device sees only their own data. Signing out removes your data from that device. Needs Supabase (below); without it the app runs as a single-device app. |
| **Goal** | Under 100 kg in six months (default range 96–99 kg). Monthly guides are an even path from the start weight to the goal; Today shows the on-track weight and the pace needed, and the weekly check-in nudges cardio/steps/portions (within its safety limits) when you fall behind. Editable in Profile. |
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

No environment variables are needed for single-device mode. Accounts need Supabase; see below.

## Deploy (Vercel)

1. Push this repository to GitHub.
2. In Vercel: **Add New → Project → Import** the repository. Framework preset: Next.js (auto-detected). No env vars needed (add the two Supabase ones below to turn on accounts).
3. Deploy. Every push to the production branch redeploys automatically.

CLI alternative: `npx vercel` (preview) / `npx vercel --prod`.

### Install on iPhone

Open the deployed URL in Safari → Share → **Add to Home Screen**. It opens full-screen like an app.

### Turn on accounts (Supabase)

1. Create a Supabase project and run [`supabase/migrations/20261209000000_fitness_app_state.sql`](supabase/migrations/20261209000000_fitness_app_state.sql) in its SQL editor (or `supabase db push`). It creates the `fitness_app_state` table and a private `fitness-files` bucket, both locked to each user by row-level security.
2. Auth → URL Configuration: set **Site URL** to the production URL and add it (plus `http://localhost:3000`) to **Redirect URLs**.
3. Optional, for the home-screen app on iPhone: Auth → Email Templates → Magic Link, add `{{ .Token }}` so the email also contains a 6-digit code to type into the app.
4. In Vercel (Production and Preview) add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (Project Settings → API Keys; the legacy anon key also works as `NEXT_PUBLIC_SUPABASE_ANON_KEY`), then redeploy.

## Data & privacy

With accounts on, each user's data and files are stored in Supabase, readable only by that account (row-level security), with a per-user copy on each device so the app works offline. Data saved on a device before accounts were switched on is claimed by the first account that signs in there. In single-device mode, data stays in this browser only (`localStorage`; uploaded photos/PDFs in IndexedDB), so **use Profile → Export backup regularly**.

## Nutrition data

Values are estimates based on typical USDA FoodData Central values for generic foods (`lib/data/foods.ts`) and are labeled as estimates in the UI. Brands vary — especially low-fat paneer, soya chunks and roti.

## Project layout

```
app/                 pages (App Router)
components/          UI, charts, exercise illustrations (components/illustrations)
lib/data/            plan content: baseline scan, exercises, program, foods, meals
lib/store.ts         persisted app state (Zustand) — single source of user data
lib/storageAdapter.ts  localStorage seam
lib/sync.ts            accounts + Supabase sync (auth, per-user local copies, conflicts, files)
lib/goal.ts            goal pace and monthly guide ranges
public/sw.js           offline service worker
lib/schedule.ts      date → workout, sets, progression
lib/nutrition.ts     macros, household measures, date → meals
lib/progress.ts      habits, series for charts, weekly review
lib/adapt.ts         weekly check-in rules → plan adjustments
lib/adjustment.ts    which adjustment applies on a date
```
