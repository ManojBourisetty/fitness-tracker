import type { StateStorage } from "zustand/middleware";

/**
 * The single seam between the app and where data lives.
 *
 * Today: the browser's localStorage (works offline, no account needed).
 * To move to Supabase (or any backend) later, replace this object with one
 * whose getItem/setItem/removeItem read/write a row such as
 * `app_state(user_id uuid primary key, data jsonb, updated_at timestamptz)`
 * protected by row-level security (user_id = auth.uid()). No page or
 * component needs to change. See docs/ARCHITECTURE.md.
 */
export const storageAdapter: StateStorage = {
  getItem: (name) => {
    try {
      return window.localStorage.getItem(name);
    } catch {
      return null;
    }
  },
  setItem: (name, value) => {
    try {
      window.localStorage.setItem(name, value);
    } catch (err) {
      // Quota exceeded or storage disabled (e.g. some private-browsing modes).
      console.error("Could not save data", err);
      window.dispatchEvent(new CustomEvent("mfj-storage-error"));
    }
  },
  removeItem: (name) => {
    try {
      window.localStorage.removeItem(name);
    } catch {
      /* ignore */
    }
  },
};
