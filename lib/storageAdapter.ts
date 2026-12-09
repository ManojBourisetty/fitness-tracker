import type { StateStorage } from "zustand/middleware";

/**
 * The single seam between the app and where data lives on the device.
 *
 * localStorage is the working copy (so the app works offline). With accounts
 * switched on (lib/sync.ts), each signed-in user gets their own copy, stored
 * under "<name>:<user id>", so two people sharing a device never see each
 * other's data. Without accounts, the plain "<name>" key is used.
 */
let scope: string | null = null;
let suspended = false;

/** Point storage at a user's copy (null = the device's own, signed-out copy). */
export function setStorageScope(userId: string | null) {
  scope = userId;
}
export const storageScope = () => scope;
export const scopedKey = (name: string, userId: string | null = scope) => (userId ? `${name}:${userId}` : name);

/** Ignore writes while the in-memory store is being swapped between users. */
export function suspendWrites(v: boolean) {
  suspended = v;
}

export const storageAdapter: StateStorage = {
  getItem: (name) => {
    try {
      return window.localStorage.getItem(scopedKey(name));
    } catch {
      return null;
    }
  },
  setItem: (name, value) => {
    if (suspended) return;
    try {
      window.localStorage.setItem(scopedKey(name), value);
    } catch (err) {
      // Quota exceeded or storage disabled (e.g. some private-browsing modes).
      console.error("Could not save data", err);
      window.dispatchEvent(new CustomEvent("mfj-storage-error"));
    }
  },
  removeItem: (name) => {
    try {
      window.localStorage.removeItem(scopedKey(name));
    } catch {
      /* ignore */
    }
  },
};
