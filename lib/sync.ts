"use client";

/**
 * Optional cloud sync (Supabase). Off unless NEXT_PUBLIC_SUPABASE_URL and a
 * publishable/anon key are set at build time; the app then behaves exactly as
 * before (browser-only).
 *
 * Model
 *  - localStorage stays the working copy, so the app is fully usable offline.
 *  - The cloud holds one row per user: app_state(user_id, data, updated_at).
 *    `updated_at` is set by the server on every write.
 *  - We remember the server `updated_at` we last synced with (`remoteAt`) and
 *    whether there are local edits not yet uploaded (`dirty`).
 *  - Uploads are conditional (`... where updated_at = remoteAt`), so a device
 *    can never silently overwrite changes it hasn't seen.
 *  - If both sides changed, the most recent edit wins and the other copy is
 *    kept on this device (downloadable from Profile), so nothing is lost.
 *  - The first time a device with its own data signs in to an account that
 *    already has data, the user chooses which copy to keep.
 *  - Scan photos / report files go to a private Storage bucket, one folder
 *    per user, and are downloaded on other devices when referenced.
 */
import { createClient, type Session, type SupabaseClient } from "@supabase/supabase-js";
import { create } from "zustand";
import { getImage, putImage } from "@/lib/imageStore";
import { exportData, useStore, withDefaults, type AppData } from "@/lib/store";

const SB_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SB_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
export const syncConfigured = Boolean(SB_URL && SB_KEY);

const TABLE = "app_state";
const BUCKET = "user-files";
const META_KEY = "mfj-sync";
const REPLACED_KEY = "mfj-sync-replaced";
const PUSH_DELAY_MS = 2000;
const POLL_MS = 60_000;

let client: SupabaseClient | null = null;
export function supabase(): SupabaseClient | null {
  if (!syncConfigured) return null;
  client ??= createClient(SB_URL!, SB_KEY!, {
    // Implicit flow: the magic link works even if it opens in a different
    // browser on the device than the one that requested it.
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: "implicit" },
  });
  return client;
}

/* ------------------------------ status ------------------------------ */

export type SyncStatus = "off" | "signed-out" | "syncing" | "synced" | "offline" | "error" | "choose";

type Remote = { data: AppData; updated_at: string };

type SyncState = {
  status: SyncStatus;
  email?: string;
  lastSyncedAt?: string;
  error?: string;
  /** First sign-in on a device that already has different data. */
  choice?: Remote;
  hasReplacedCopy: boolean;
};

export const useSync = create<SyncState>(() => ({
  status: syncConfigured ? "signed-out" : "off",
  hasReplacedCopy: false,
}));
const setStatus = (p: Partial<SyncState>) => useSync.setState(p);

/* ------------------------------- meta ------------------------------- */

type Meta = {
  userId?: string;
  /** Server updated_at of the copy we last downloaded or uploaded. */
  remoteAt?: string;
  /** Local edits not yet uploaded. */
  dirty: boolean;
  /** When the newest local edit was made (ISO). */
  changedAt?: string;
  /** File ids known to be in Storage. */
  files: string[];
  lastSyncedAt?: string;
};

function readMeta(): Meta {
  try {
    const m = JSON.parse(localStorage.getItem(META_KEY) ?? "null");
    if (m && typeof m === "object") return { dirty: false, files: [], ...m };
  } catch {
    /* fall through */
  }
  return { dirty: false, files: [] };
}
let meta: Meta = { dirty: false, files: [] };
function saveMeta(p: Partial<Meta>) {
  meta = { ...meta, ...p };
  try {
    localStorage.setItem(META_KEY, JSON.stringify(meta));
  } catch {
    /* storage full: sync still works for this session */
  }
}

/* ------------------------------ helpers ----------------------------- */

const deviceLabel = () => {
  const ua = navigator.userAgent;
  const os = /iPhone|iPad/.test(ua) ? "iOS" : /Android/.test(ua) ? "Android" : /Mac/.test(ua) ? "Mac" : /Windows/.test(ua) ? "Windows" : "Other";
  return `${os} · ${new Date().toISOString().slice(0, 10)}`;
};

/** Anything logged beyond the seeded baseline? */
export function hasLoggedData(d: AppData) {
  return (
    Object.keys(d.workoutLogs).length > 0 ||
    Object.keys(d.habits).length > 0 ||
    Object.keys(d.mealsEaten).length > 0 ||
    d.measurements.length > 0 ||
    d.scans.length > 1 ||
    d.labs.length > 1 ||
    d.reports.length > 0 ||
    d.planAdjustments.length > 0
  );
}

const comparable = (d: AppData) => {
  // Ignore backup bookkeeping, which differs per device.
  return JSON.stringify({ ...d, settings: { ...d.settings, lastBackupAt: undefined, backupReminderSnoozedUntil: undefined } });
};

function fileIds(d: AppData): string[] {
  const ids = new Set<string>();
  d.scans.forEach((s) => s.imageIds?.forEach((i) => ids.add(i)));
  d.labs.forEach((l) => l.fileIds?.forEach((i) => ids.add(i)));
  d.reports.forEach((r) => r.fileIds?.forEach((i) => ids.add(i)));
  return [...ids];
}

/** Keep the copy that's about to be replaced so it can be recovered. */
function keepReplaced(d: AppData) {
  try {
    localStorage.setItem(REPLACED_KEY, JSON.stringify({ savedAt: new Date().toISOString(), data: d }));
    setStatus({ hasReplacedCopy: true });
  } catch {
    /* too big for localStorage: nothing we can do */
  }
}
export function replacedCopy(): { savedAt: string; data: AppData } | null {
  try {
    return JSON.parse(localStorage.getItem(REPLACED_KEY) ?? "null");
  } catch {
    return null;
  }
}
export function discardReplacedCopy() {
  localStorage.removeItem(REPLACED_KEY);
  setStatus({ hasReplacedCopy: false });
}

/* ------------------------------- engine ------------------------------ */

let applyingRemote = false;
let started = false;
let pushTimer: ReturnType<typeof setTimeout> | undefined;
let running: Promise<void> | null = null;
let again = false;

function applyRemote(r: Remote) {
  applyingRemote = true;
  try {
    useStore.getState().importData(r.data);
  } finally {
    applyingRemote = false;
  }
  saveMeta({ remoteAt: r.updated_at, dirty: false });
}

async function userId(): Promise<string | null> {
  const sb = supabase();
  if (!sb) return null;
  const { data } = await sb.auth.getSession();
  return data.session?.user.id ?? null;
}

/** Upload local data, only if the cloud copy is still the one we last saw. Returns false on a conflict. */
async function push(uid: string): Promise<boolean> {
  const sb = supabase()!;
  const data = exportData();
  const changedAt = meta.changedAt;
  if (!meta.remoteAt) {
    const { data: row, error } = await sb.from(TABLE).insert({ user_id: uid, data, device: deviceLabel() }).select("updated_at").single();
    if (error) {
      if (error.code === "23505") return false; // another device created it first
      throw error;
    }
    saveMeta({ remoteAt: row.updated_at, dirty: meta.changedAt !== changedAt });
    return true;
  }
  const { data: rows, error } = await sb
    .from(TABLE)
    .update({ data, device: deviceLabel() })
    .eq("user_id", uid)
    .eq("updated_at", meta.remoteAt)
    .select("updated_at");
  if (error) throw error;
  if (!rows?.length) return false;
  saveMeta({ remoteAt: rows[0].updated_at, dirty: meta.changedAt !== changedAt });
  return true;
}

async function fetchRemote(uid: string): Promise<Remote | null> {
  const { data, error } = await supabase()!.from(TABLE).select("data, updated_at").eq("user_id", uid).maybeSingle();
  if (error) throw error;
  return data as Remote | null;
}

async function syncFiles(uid: string) {
  const sb = supabase()!;
  const known = new Set(meta.files);
  for (const id of fileIds(exportData())) {
    if (known.has(id)) {
      // Make sure this device has it.
      if (!(await getImage(id))) {
        const { data } = await sb.storage.from(BUCKET).download(`${uid}/${id}`);
        if (data) await putImage(id, await data.text());
      }
      continue;
    }
    const local = await getImage(id);
    if (local) {
      const { error } = await sb.storage.from(BUCKET).upload(`${uid}/${id}`, new Blob([local], { type: "text/plain" }), { upsert: true });
      if (error) throw error;
    } else {
      // Logged on another device: fetch it.
      const { data } = await sb.storage.from(BUCKET).download(`${uid}/${id}`);
      if (!data) continue;
      await putImage(id, await data.text());
    }
    known.add(id);
    saveMeta({ files: [...known] });
  }
}

async function runSync(): Promise<void> {
  const uid = await userId();
  if (!uid) return;
  if (!navigator.onLine) {
    setStatus({ status: "offline" });
    return;
  }
  if (useSync.getState().status === "choose") return;
  setStatus({ status: "syncing", error: undefined });

  for (let attempt = 0; attempt < 3; attempt++) {
    const head = await supabase()!.from(TABLE).select("updated_at").eq("user_id", uid).maybeSingle();
    if (head.error) throw head.error;
    const remoteAt = head.data?.updated_at as string | undefined;

    if (!remoteAt) {
      // Nothing in the cloud yet: upload this device's data.
      saveMeta({ remoteAt: undefined });
      if (await push(uid)) break;
      continue;
    }
    if (remoteAt === meta.remoteAt) {
      if (!meta.dirty || (await push(uid))) break;
      continue;
    }

    // The cloud has changes this device hasn't seen.
    const remote = await fetchRemote(uid);
    if (!remote) continue;
    const local = exportData();
    if (!meta.remoteAt) {
      // First sync on this device.
      if (!hasLoggedData(local) || comparable(local) === comparable(withDefaults(remote.data))) {
        applyRemote(remote);
        break;
      }
      setStatus({ status: "choose", choice: remote });
      return;
    }
    if (!meta.dirty) {
      applyRemote(remote);
      break;
    }
    // Both changed. Newest edit wins; keep the other copy.
    const localNewer = meta.changedAt && Date.parse(meta.changedAt) > Date.parse(remote.updated_at);
    if (localNewer) {
      keepReplaced(remote.data);
      saveMeta({ remoteAt: remote.updated_at });
      if (await push(uid)) break;
    } else {
      keepReplaced(local);
      applyRemote(remote);
      break;
    }
  }

  await syncFiles(uid);
  const now = new Date().toISOString();
  saveMeta({ lastSyncedAt: now });
  setStatus({ status: "synced", lastSyncedAt: now });
}

/** Run a sync now (serialised; a call during a sync queues one more run). */
export function syncNow(): Promise<void> {
  if (!syncConfigured) return Promise.resolve();
  if (running) {
    again = true;
    return running;
  }
  running = runSync()
    .catch((e: unknown) => {
      const msg = e instanceof Error ? e.message : typeof e === "object" && e && "message" in e ? String((e as { message: unknown }).message) : String(e);
      setStatus({ status: navigator.onLine ? "error" : "offline", error: msg });
    })
    .finally(() => {
      running = null;
      if (again) {
        again = false;
        void syncNow();
      }
    });
  return running;
}

function schedulePush() {
  clearTimeout(pushTimer);
  pushTimer = setTimeout(() => void syncNow(), PUSH_DELAY_MS);
}

async function onSession(session: Session | null) {
  if (!session) {
    saveMeta({ userId: undefined, remoteAt: undefined, files: [] });
    setStatus({ status: "signed-out", email: undefined, choice: undefined });
    return;
  }
  if (meta.userId && meta.userId !== session.user.id) {
    // A different account on this device: start its sync from scratch.
    saveMeta({ remoteAt: undefined, files: [], dirty: true });
  }
  saveMeta({ userId: session.user.id });
  setStatus({ email: session.user.email ?? undefined });
  await syncNow();
}

/** Call once after the store has hydrated. */
export function startSync() {
  if (started || !syncConfigured) return;
  started = true;
  meta = readMeta();
  setStatus({ lastSyncedAt: meta.lastSyncedAt, hasReplacedCopy: !!localStorage.getItem(REPLACED_KEY) });

  useStore.subscribe(() => {
    if (applyingRemote) return;
    saveMeta({ dirty: true, changedAt: new Date().toISOString() });
    if (meta.userId) schedulePush();
  });

  const sb = supabase()!;
  sb.auth.onAuthStateChange((_event, session) => {
    // Defer: calling Supabase inside this callback can deadlock the auth lock.
    setTimeout(() => void onSession(session), 0);
  });

  window.addEventListener("online", () => void syncNow());
  window.addEventListener("offline", () => meta.userId && setStatus({ status: "offline" }));
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") void syncNow();
  });
  setInterval(() => {
    if (document.visibilityState === "visible" && meta.userId) void syncNow();
  }, POLL_MS);
}

/* ------------------------------- actions ----------------------------- */

export async function sendMagicLink(email: string) {
  const { error } = await supabase()!.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: `${window.location.origin}/profile`, shouldCreateUser: true },
  });
  if (error) throw error;
}

export async function verifyCode(email: string, token: string) {
  const { error } = await supabase()!.auth.verifyOtp({ email, token, type: "email" });
  if (error) throw error;
}

export async function signOut() {
  clearTimeout(pushTimer);
  await supabase()!.auth.signOut();
}

/** Resolve the first-sign-in choice. */
export async function choose(keep: "cloud" | "device") {
  const c = useSync.getState().choice;
  if (!c) return;
  if (keep === "cloud") {
    keepReplaced(exportData());
    applyRemote(c);
  } else {
    keepReplaced(c.data);
    saveMeta({ remoteAt: c.updated_at, dirty: true });
  }
  setStatus({ status: "syncing", choice: undefined });
  await syncNow();
}
