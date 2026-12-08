"use client";

/**
 * Scan photos are stored in IndexedDB (not localStorage, which is limited to
 * ~5 MB). Images are downscaled before saving to keep storage small.
 */
const DB = "mfj-images";
const STORE = "images";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const t = db.transaction(STORE, mode);
    const req = fn(t.objectStore(STORE));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function putImage(id: string, dataUrl: string): Promise<void> {
  await tx("readwrite", (s) => s.put(dataUrl, id));
}

export async function getImage(id: string): Promise<string | undefined> {
  return tx<string | undefined>("readonly", (s) => s.get(id) as IDBRequest<string | undefined>);
}

export async function deleteImage(id: string): Promise<void> {
  await tx("readwrite", (s) => s.delete(id));
}

/** Read a File, downscale to max 1600px, return a JPEG data URL. */
export function fileToDataUrl(file: File, max = 1600): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error);
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Not a readable image"));
      img.onload = () => {
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.85));
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}
