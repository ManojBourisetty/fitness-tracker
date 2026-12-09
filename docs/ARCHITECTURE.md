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

## 4. Offline mode and cloud sync

**Offline.** `public/sw.js` (registered by `components/OfflineSupport.tsx` in production builds) caches every route, the exercise pages and their hashed JS/CSS on install. Page loads are network-first with a 3.5 s timeout and fall back to the cached copy; `/_next/static` is cache-first; RSC fetches are left to the network, and when they fail Next falls back to a full page load that the worker serves. Cross-origin requests (YouTube, Supabase) are never cached. Bump `VERSION` in the worker to force a rebuild of every client's cache.

**Accounts and sync** (`lib/sync.ts`, on when `NEXT_PUBLIC_SUPABASE_URL` + a publishable/anon key are set; otherwise single-device mode):

- The app shell (`components/AuthGate.tsx`) shows only a sign-in screen until a user signs in (email magic link, implicit flow, or the 6-digit code from the same email for the home-screen app).
- Each user has their own local working copy, `localStorage["my-fitness-journey:<user id>"]` (`lib/storageAdapter.ts` scopes the key), loaded with `persist.rehydrate()` once the session is known (`skipHydration`). Switching users swaps the in-memory store with writes suspended, so copies never mix. Signing out uploads pending changes, then deletes that user's local copy and files from the device. If offline with an expired token, the last user's local copy stays usable.
- The cloud holds one row per user in `fitness_app_state(user_id, data jsonb, updated_at)` with row-level security; `updated_at` is set by a trigger. See `supabase/migrations/`.
- Uploads are conditional (`update … where updated_at = <last seen>`), so a device never overwrites changes it hasn't downloaded. Changes upload 2 s after an edit; the app checks for remote changes on open, on focus, when back online and every minute while visible.
- Both sides changed: the newest edit wins and the other copy is kept on the device (Profile → Download replaced copy). Data from before accounts existed is claimed by the first account that signs in on that device; if that account already has different data, the user chooses which copy to keep.
- Photos/PDFs go to the private `fitness-files` bucket under `<user_id>/<file_id>`. Deleting a file locally does not yet delete it from the bucket.

**Goal** (`lib/goal.ts`): monthly guide ranges and the on-track weight are an even path from the original scan weight to the top of the goal range (default 96–99 kg, i.e. under 100 kg, about 0.7 kg/week). The weekly check-in treats being more than ~1 kg behind that path while losing under ~0.5%/week (with good workout consistency) like a plateau, and notes when the remaining pace would need more than 1%/week. Data version 2 moves saved data, backups and synced copies from the old 235–245 lb goal to the new one.

**Plan setup** (`components/SetupWizard.tsx`, `lib/plan.ts`, `lib/personalizeMeals.ts`, `lib/personalizeWorkout.ts`): a new account (data version 3, `profile.onboarded === false`) sees the wizard once its cloud copy has been checked, so a returning user on a new device never does. Answers are stored in `profile.prefs`; `applyPlan` writes the profile, targets, water/step goals and set progression, and the start weigh-in. Meals and workouts are personalized at render time from `prefs`, so changing an answer (Profile → Update my plan) re-plans every future day without touching logged history. Data saved before the wizard existed (versions 1–2) keeps the original plan and is marked as onboarded.

Compared with common fitness apps, gaps closed here: sex/age/height-based calorie and macro targets, goal type and pace, diet type and allergies, meal count, equipment/location, schedule and session length, experience level, joint limitations and a pre-exercise health screen. Still not covered: food logging by barcode/search, wearable sync, and per-meal recipe choice.

## 5. Other possible improvements

- Apple Health steps/weight via an iOS shortcut or the Health Auto Export app posting to an API route (web apps cannot read HealthKit directly).
- Web Push reminders (requires a push service + user permission; iOS supports it only for Home-Screen-installed apps).
- Coach/clinician read-only share link (builds on the Supabase backend).
- Per-record merge instead of whole-document last-write-wins, if two devices are often edited at the same time.
