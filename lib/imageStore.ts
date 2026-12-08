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

const MAX_PDF_BYTES = 15 * 1024 * 1024;

/**
 * Prepare an uploaded health document for storage: photos are downscaled
 * (max 2000px, readable for small print); PDFs are kept as-is up to 15 MB.
 */
export function fileToStoredDataUrl(file: File): Promise<string> {
  if (file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")) {
    if (file.size > MAX_PDF_BYTES) return Promise.reject(new Error("PDF is larger than 15 MB."));
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(reader.error);
      reader.onload = () => resolve((reader.result as string).replace(/^data:[^;]*;/, "data:application/pdf;"));
      reader.readAsDataURL(file);
    });
  }
  return fileToDataUrl(file, 2000);
}

/** Open a stored data URL (image or PDF) in a new tab via a blob URL (works on iOS Safari). */
export function openStored(dataUrl: string) {
  const [head, body] = dataUrl.split(",");
  const mime = head.match(/data:([^;]+)/)?.[1] ?? "application/octet-stream";
  const bin = atob(body);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const url = URL.createObjectURL(new Blob([bytes], { type: mime }));
  const w = window.open(url, "_blank", "noopener");
  if (!w) location.href = url;
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
