# Architecture & prompt gap analysis

## 1. Gaps found in the original requirements, and how they were resolved

| # | Gap / conflict | Decision in this build |
| --- | --- | --- |
| 1 | **Supabase "preferred" but no project, auth method or multi-device need defined.** | Built the specified local-storage version behind one storage seam (`lib/storageAdapter.ts`) plus JSON backup/restore. Supabase can be plugged in later without touching pages (see §3). |
| 2 | **localStorage on iPhone can be evicted** (Safari may delete site data for sites not opened in ~7 days, unless added to the Home Screen). | Home-screen install instructions, prominent Export backup, storage-error banner. Real fix = Supabase sync (§3). |
| 3 | **No waist baseline** (not on the InBody report). | Waist starts empty; the app asks you to measure and log it rather than inventing a value. |
| 4 | **No strength baseline.** | First session asks you to choose a weight you could lift ~15 times and record it; suggestions start from your own logs. |
| 5 | **Calorie/macro targets not specified**; the handwritten notes on the scan say ~2,200 kcal and 220 g protein / 165 g carbs / 73 g fat, while the prompt says avoid excessive protein. | Default 2,200 kcal (from the note), 160 g protein, 240 g carbs, 65 g fat, ≥30 g fiber, ≤25 g added sugar — labeled as starting estimates pending medical review, with a one-tap "use scan-sheet values" button. Not silently replaced: both are shown. |
| 6 | Scan sheet lists **supplements** (multivitamin, protein powder, "weight loss", "liver support"). The prompt forbids recommending supplements as treatment. | Not included in the plan; the app recommends discussing any supplements with your doctor. |
| 7 | **Scan date ambiguity** ("12.05.2026" could be May 12 or Dec 5). | Read as **Dec 5, 2026** (InBody USA prints month.day; it's also consistent with today's date). Shown in the scan notes. |
| 8 | **Unreadable scan values** (pen marks, cut-off edges, small print). | 23 fields marked *Unverified* with a note; 4 percent values left blank (not guessed). All can be corrected/confirmed on InBody History. |
| 9 | **Triglyceride baseline has a month but no day** (Feb 2026). | Stored with month precision and shown as "February 2026 (day not recorded)". |
| 10 | **"Uploading future scans" could imply automatic reading of numbers (OCR).** OCR on photographed, annotated reports is error-prone and conflicts with "don't invent values". | Photos are attached for reference; numbers are typed in. |
| 11 | **Notifications/background updates** are not possible without a push service. | Not claimed. The app re-computes the day's plan whenever it's opened or the date changes while open. |
| 12 | **"Exact gym machine"** — Crunch equipment varies by location/brand. | Machine type + adjustment points described generically (pin-loaded, plate-loaded, etc.), plus labeled diagrams that match the machine type, and per-exercise "use my own video" to pin the version at your club. |
| 13 | **Actual exercise photos** — internet images have licensing and accuracy issues (often wrong machine). | Custom labeled diagrams (equipment, start, finish, arrows, muscles) + embedded YouTube tutorials chosen by title from public channels (Planet Fitness, YMCA, Technogym, NASM-style channels) with alternates and a YouTube-search fallback. Videos load only when tapped. |
| 14 | **Program start date** not given. | Defaults to Mon Dec 7, 2026 (first Monday after the scan); editable in Profile. |
| 15 | **Rescheduling onto a day that already has a workout** — the prompt forbids doubling. | Moving a workout replaces the target day's workout (with a warning) and leaves the original day marked "rescheduled". |
| 16 | **Weekly consistency score** not defined. | 50% average daily checklist + 50% planned workouts completed. Optional items (waist, weigh-in) never count against you. |
| 17 | **Six-month weight goal vs medical clearance**. | Milestone ranges are labeled flexible guides; 190 lb is not a deadline. Without clearance, the plan stays at moderate intensity (walking/cycling, 2–3 sets at RPE 5–7). |

## 2. Current architecture

```
Browser (Next.js 16 App Router, React 19, TypeScript, Tailwind v4)
│
├─ Static plan content (pure data)      lib/data/*
│    baseline.ts   original InBody scan values + verified flags, defaults
│    program.ts    templates, weekly schedule, milestones
│    exercises.ts  13 exercises, cues, YouTube ids
│    foods.ts      per-100 g nutrition estimates
│    meals.ts      breakfast, 7-day rotation, prep, substitutions
│
├─ Pure logic (date in → plan out)
│    schedule.ts   template for date (+ overrides), sets & weight suggestions
│    nutrition.ts  meals for date, macros, household measures
│    progress.ts   checklist/auto-checks, chart series, weekly review
│
├─ State                                lib/store.ts (Zustand + persist)
│    ── storageAdapter.ts → localStorage   (swap point)
│    ── imageStore.ts     → IndexedDB      (scan photos)
│
└─ UI   app/* pages, components/* (Recharts charts, SVG illustration engine)
```

Date-awareness: `useToday()` returns the local date and re-evaluates every 30 s and on focus/visibility, so the Today, Workout and Nutrition screens switch to the new day's plan automatically at midnight or when the app is reopened.

## 3. Daily and weekly plan updates

**Every day (automatic):** the date picks the workout (weekly schedule + any reschedule) and the meals (7-day rotation). Within a workout, suggested weights and the 2→3 set step come from your own logs (double progression).

**Every week (you confirm):** the weekly check-in (`lib/adapt.ts`) analyzes a chosen week and proposes a `PlanAdjustment` that starts the following Monday:

| Signal | Effect (capped) |
| --- | --- |
| Workouts felt hard / high soreness / ≥3 exercises rated "hard" | Lighter week: −10% weight, 2 sets; then a hold week |
| < 60% of workouts done | Hold weights at 2 sets; undo a previous cardio increase. No make-up sessions |
| Weight flat 2 weeks with ≥ 75% adherence | +5 min cardio → then +1,000 steps → then −100 kcal (never under 1,800 kcal planned) |
| Weight flat but waist down ≥ 0.5 in | No change (likely recomposition) |
| Loss > 1.2% per week for 2 weeks | −5 min cardio and/or +150 kcal |
| Newest InBody shows muscle (SMM) down ≥ 1.5 lb | No cardio increase; restore any calorie cut |
| Latest triglycerides ≥ 500 without recorded clearance | Cardio increase capped at +5 min, intensity stays moderate |
| High hunger | +100 kcal (more grain at lunch/dinner) |

Limits: cardio −10…+10 min, steps 0…+3,000, meals −150…+250 kcal/day. Calorie changes adjust the grain portion (rice/roti/quinoa) of lunch and dinner; customized meals are left alone. Adjustments are stored in `planAdjustments` and can be undone; the history is on the review page.

## 4. Recommended next step: Supabase sync (multi-device, no data loss)

1. Create a Supabase project; enable Email (magic link) auth.
2. Table:

   ```sql
   create table app_state (
     user_id uuid primary key references auth.users on delete cascade,
     data jsonb not null,
     updated_at timestamptz not null default now()
   );
   alter table app_state enable row level security;
   create policy "own row" on app_state for all
     using (auth.uid() = user_id) with check (auth.uid() = user_id);
   ```

3. Replace `storageAdapter` with one that reads/writes `app_state.data` for the signed-in user (keep localStorage as an offline cache; last-write-wins on `updated_at`).
4. Move scan photos to a private Supabase Storage bucket with the same RLS rule.
5. Add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in Vercel.

No page or component changes are required for steps 3–4.

## 5. Other possible improvements

- Apple Health steps/weight via an iOS shortcut or the Health Auto Export app posting to an API route (web apps cannot read HealthKit directly).
- Web Push reminders (requires a push service + user permission; iOS supports it only for Home-Screen-installed apps).
- Coach/clinician read-only share link (needs the Supabase backend).
