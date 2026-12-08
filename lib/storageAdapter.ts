import type { StateStorage } from "zustand/middleware";

/**
 * The single seam between the app and where data lives.
 *
 * The browser's localStorage is always the working copy (works offline, no
 * account needed). Optional cloud sync runs alongside it in lib/sync.ts,
 * which watches the store and uploads/downloads the same data.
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
