"use client";

/**
 * Accounts and cloud sync (Supabase). On when NEXT_PUBLIC_SUPABASE_URL and a
 * publishable/anon key are set at build time; otherwise the app runs in
 * single-device mode exactly as before (no sign-in, data in this browser).
 *
 * With accounts on:
 *  - The app requires sign-in (email link or 6-digit code). Each user's data
 *    lives in their own row, fitness_app_state(user_id, data, updated_at), protected
 *    by row-level security, so it follows them to any device.
 *  - On the device, each user has their own local copy (localStorage key
 *    "my-fitness-journey:<user id>"), which keeps the app working offline.
 *    Another person signing in on the same device gets only their own data.
 *  - Signing out uploads pending changes, then removes that user's copy and
 *    files from the device.
 *  - Uploads are conditional on the server's updated_at, so a device never
 *    silently overwrites changes it hasn't seen. If two devices both changed,
 *    the newest edit wins and the other copy is kept for download.
 *  - Data saved on this device before accounts existed is claimed by the first
 *    account that signs in here (with a choice if that account already has
 *    different data).
 *  - Photos/PDFs go to a private Storage bucket under "<user id>/<file id>".
 */
import { createClient, type AuthChangeEvent, type Session, type SupabaseClient } from "@supabase/supabase-js";
import { create } from "zustand";
import { deleteImage, getImage, putImage } from "@/lib/imageStore";
import { scopedKey, setStorageScope, suspendWrites } from "@/lib/storageAdapter";
import { exportData, initialData, STORE_NAME, useStore, withDefaults, type AppData } from "@/lib/store";

const SB_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SB_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
export const syncConfigured = Boolean(SB_URL && SB_KEY);

const TABLE = "fitness_app_state";
const BUCKET = "fitness-files";
const META = "mfj-sync";
const REPLACED = "mfj-sync-replaced";
const ACTIVE_USER = "mfj-active-user";
const PUSH_DELAY_MS = 2000;
const POLL_MS = 60_000;

let client: SupabaseClient | null = null;
export function supabase(): SupabaseClient | null {
  if (!syncConfigured) return null;
  client ??= createClient(SB_URL!, SB_KEY!, {
    // Implicit flow: the email link works even if it opens in a different
    // browser on the device than the one that requested it.
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: "implicit" },
  });
  return client;
}

/* ------------------------------ status ------------------------------ */

export type SyncStatus = "off" | "loading" | "signed-out" | "syncing" | "synced" | "offline" | "error" | "choose";

type Remote = { data: AppData; updated_at: string };

type SyncState = {
  status: SyncStatus;
  email?: string;
  lastSyncedAt?: string;
  error?: string;
  /** First sign-in on a device that already had different data. */
  choice?: Remote;
  hasReplacedCopy: boolean;
};

export const useSync = create<SyncState>(() => ({
  status: syncConfigured ? "loading" : "off",
  hasReplacedCopy: false,
}));
const setStatus = (p: Partial<SyncState>) => useSync.setState(p);

/** True when the app should show a user's data (signed in, or single-device mode). */
export const isActiveStatus = (s: SyncStatus) => s !== "loading" && s !== "signed-out";

/* ------------------------------- meta ------------------------------- */

type Meta = {
  /** Server updated_at of the copy we last downloaded or uploaded. */
  remoteAt?: string;
  /** Local edits not yet uploaded. */
  dirty: boolean;
  /** When the newest local edit was made (ISO). */
  changedAt?: string;
  /** File ids known to be in Storage. */
  files: string[];
  lastSyncedAt?: string;
  email?: string;
};

let activeUser: string | null = null;
let meta: Meta = { dirty: false, files: [] };

function readJson<T>(key: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null");
  } catch {
    return null;
  }
}
function saveMeta(p: Partial<Meta>) {
  meta = { ...meta, ...p };
  if (!activeUser) return;
  try {
    localStorage.setItem(scopedKey(META, activeUser), JSON.stringify(meta));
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
    d.scans.some((s) => !s.isOriginal) ||
    d.labs.some((l) => !l.isBaseline) ||
    Boolean(d.profile.prefs) ||
    d.reports.length > 0 ||
    d.planAdjustments.length > 0
  );
}

// Ignore backup bookkeeping, which differs per device.
const comparable = (d: AppData) => JSON.stringify({ ...d, settings: { ...d.settings, lastBackupAt: undefined, backupReminderSnoozedUntil: undefined } });

function fileIds(d: AppData): string[] {
  const ids = new Set<string>();
  d.scans.forEach((s) => s.imageIds?.forEach((i) => ids.add(i)));
  d.labs.forEach((l) => l.fileIds?.forEach((i) => ids.add(i)));
  d.reports.forEach((r) => r.fileIds?.forEach((i) => ids.add(i)));
  return [...ids];
}

/** Keep the copy that's about to be replaced so it can be recovered. */
function keepReplaced(d: AppData) {
  if (!activeUser) return;
  try {
    localStorage.setItem(scopedKey(REPLACED, activeUser), JSON.stringify({ savedAt: new Date().toISOString(), data: d }));
    setStatus({ hasReplacedCopy: true });
  } catch {
    /* too big for localStorage */
  }
}
export function replacedCopy(): { savedAt: string; data: AppData } | null {
  return activeUser ? readJson(scopedKey(REPLACED, activeUser)) : null;
}
export function discardReplacedCopy() {
  if (activeUser) localStorage.removeItem(scopedKey(REPLACED, activeUser));
  setStatus({ hasReplacedCopy: false });
}

/* --------------------------- switching users -------------------------- */

let applyingRemote = false;
let switching = false;

/** Load a user's local copy into the app (or the device copy in single-device mode). */
async function loadScope(userId: string | null) {
  switching = true;
  try {
    suspendWrites(true);
    setStorageScope(userId);
    useStore.setState(initialData());
    suspendWrites(false);
    await useStore.persist.rehydrate();
  } finally {
    switching = false;
  }
}

async function activate(userId: string, email: string | undefined) {
  // Data saved on this device before accounts existed belongs to whoever signs in first.
  const userKey = scopedKey(STORE_NAME, userId);
  const legacy = localStorage.getItem(STORE_NAME);
  if (legacy && !localStorage.getItem(userKey)) {
    localStorage.setItem(userKey, legacy);
    localStorage.removeItem(STORE_NAME);
  }
  // Sync state from the earlier single-user version of this module.
  const oldMeta = readJson<Meta & { userId?: string }>(META);
  if (oldMeta) {
    if (oldMeta.userId === userId && !localStorage.getItem(scopedKey(META, userId))) {
      const { userId: _drop, ...rest } = oldMeta;
      void _drop;
      localStorage.setItem(scopedKey(META, userId), JSON.stringify(rest));
    }
    localStorage.removeItem(META);
  }
  const oldReplaced = localStorage.getItem(REPLACED);
  if (oldReplaced) {
    if (!localStorage.getItem(scopedKey(REPLACED, userId))) localStorage.setItem(scopedKey(REPLACED, userId), oldReplaced);
    localStorage.removeItem(REPLACED);
  }

  activeUser = userId;
  meta = { dirty: false, files: [], ...readJson<Meta>(scopedKey(META, userId)) };
  if (email) saveMeta({ email });
  localStorage.setItem(ACTIVE_USER, userId);
  await loadScope(userId);
  setStatus({
    status: navigator.onLine ? "syncing" : "offline",
    email: meta.email,
    lastSyncedAt: meta.lastSyncedAt,
    error: undefined,
    choice: undefined,
    hasReplacedCopy: !!localStorage.getItem(scopedKey(REPLACED, userId)),
  });
}

/** Stop showing the current user's data. With `wipe`, also remove it from this device. */
async function deactivate(wipe: boolean) {
  const uid = activeUser;
  clearTimeout(pushTimer);
  if (uid && wipe) {
    for (const id of fileIds(exportData())) await deleteImage(id).catch(() => {});
    for (const k of [STORE_NAME, META, REPLACED]) localStorage.removeItem(scopedKey(k, uid));
  }
  activeUser = null;
  meta = { dirty: false, files: [] };
  localStorage.removeItem(ACTIVE_USER);
  // Clear the screen; keep writes off until someone signs in.
  switching = true;
  suspendWrites(true);
  setStorageScope(null);
  useStore.setState(initialData());
  switching = false;
  setStatus({ status: "signed-out", email: undefined, choice: undefined, lastSyncedAt: undefined, hasReplacedCopy: false, error: undefined });
}

/* ------------------------------- engine ------------------------------ */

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
  const { data: rows, error } = await sb.from(TABLE).update({ data, device: deviceLabel() }).eq("user_id", uid).eq("updated_at", meta.remoteAt).select("updated_at");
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
    if (uid !== activeUser) return;
    if (known.has(id)) {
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
      const { data } = await sb.storage.from(BUCKET).download(`${uid}/${id}`);
      if (!data) continue;
      await putImage(id, await data.text());
    }
    known.add(id);
    saveMeta({ files: [...known] });
  }
}

async function runSync(): Promise<void> {
  const uid = activeUser;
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
    if (uid !== activeUser) return; // signed out / switched meanwhile
    const remoteAt = head.data?.updated_at as string | undefined;

    if (!remoteAt) {
      saveMeta({ remoteAt: undefined });
      if (await push(uid)) break;
      continue;
    }
    if (remoteAt === meta.remoteAt) {
      if (!meta.dirty || (await push(uid))) break;
      continue;
    }

    const remote = await fetchRemote(uid);
    if (!remote || uid !== activeUser) continue;
    const local = exportData();
    if (!meta.remoteAt) {
      // First sync of this account on this device.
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
  if (uid !== activeUser) return;
  const now = new Date().toISOString();
  saveMeta({ lastSyncedAt: now });
  setStatus({ status: "synced", lastSyncedAt: now });
}

/** Run a sync now (serialised; a call during a sync queues one more run). */
export function syncNow(): Promise<void> {
  if (!syncConfigured || !activeUser) return Promise.resolve();
  if (running) {
    again = true;
    return running;
  }
  running = runSync()
    .catch((e: unknown) => {
      const msg = e instanceof Error ? e.message : typeof e === "object" && e && "message" in e ? String((e as { message: unknown }).message) : String(e);
      if (activeUser) setStatus({ status: navigator.onLine ? "error" : "offline", error: msg });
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

let authQueue: Promise<void> = Promise.resolve();
function onAuth(event: AuthChangeEvent, session: Session | null) {
  authQueue = authQueue.then(async () => {
    const uid = session?.user.id ?? null;
    if (uid) {
      if (uid !== activeUser) await activate(uid, session?.user.email);
      else if (session?.user.email && session.user.email !== meta.email) {
        saveMeta({ email: session.user.email });
        setStatus({ email: session.user.email });
      }
      await syncNow();
      return;
    }
    // No session. Offline with an expired token? Keep showing the last user's local copy.
    const remembered = localStorage.getItem(ACTIVE_USER);
    if (event === "INITIAL_SESSION" && remembered && !navigator.onLine) {
      if (remembered !== activeUser) await activate(remembered, undefined);
      setStatus({ status: "offline" });
      return;
    }
    await deactivate(false);
  });
}

/** Call once, from the app shell. Loads the right user's data and starts syncing. */
export function startSync() {
  if (started) return;
  started = true;
  if (!syncConfigured) {
    // Single-device mode: the device's own copy.
    void loadScope(null);
    return;
  }

  useStore.subscribe(() => {
    if (applyingRemote || switching || !activeUser) return;
    saveMeta({ dirty: true, changedAt: new Date().toISOString() });
    schedulePush();
  });

  supabase()!.auth.onAuthStateChange((event, session) => {
    // Defer: calling Supabase inside this callback can deadlock the auth lock.
    setTimeout(() => onAuth(event, session), 0);
  });

  window.addEventListener("online", () => void syncNow());
  window.addEventListener("offline", () => activeUser && setStatus({ status: "offline" }));
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") void syncNow();
  });
  setInterval(() => {
    if (document.visibilityState === "visible") void syncNow();
  }, POLL_MS);
}

/* ------------------------------- actions ----------------------------- */

export async function sendMagicLink(email: string) {
  const { error } = await supabase()!.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: `${window.location.origin}/`, shouldCreateUser: true },
  });
  if (error) throw error;
}

export async function verifyCode(email: string, token: string) {
  const { error } = await supabase()!.auth.verifyOtp({ email, token, type: "email" });
  if (error) throw error;
}

/** Changes on this device that haven't reached the cloud yet. */
export const hasUnsyncedChanges = () => meta.dirty;

/**
 * Sign out on this device: upload pending changes first, then remove this
 * user's data and files from the device. Returns false (and does nothing) if
 * changes couldn't be uploaded and `force` isn't set.
 */
export async function signOut(force = false): Promise<boolean> {
  if (activeUser && meta.dirty && navigator.onLine) await syncNow();
  if (meta.dirty && !force) return false;
  // Remove this user's data first: the auth "signed out" event that follows
  // must find nothing left to show.
  await deactivate(true);
  try {
    await supabase()!.auth.signOut({ scope: "local" });
  } catch {
    /* offline: the local session is cleared anyway */
  }
  return true;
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
    saveMeta({ remoteAt: c.updated_at, dirty: true, changedAt: new Date().toISOString() });
  }
  setStatus({ status: "syncing", choice: undefined });
  await syncNow();
}
