"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, FileText, ImageOff, Loader2, X } from "lucide-react";
import { uid } from "@/lib/date";
import { deleteImage, fileToStoredDataUrl, getImage, openStored, putImage } from "@/lib/imageStore";

/**
 * Upload/view/remove photos and PDFs kept on this device (IndexedDB).
 * The parent owns the list of ids and is told when it changes.
 */
export function FileAttachments({
  ids,
  onChange,
  label = "Add photo or PDF",
  accept = "image/*,application/pdf",
  removeConfirm = "Remove this file?",
}: {
  ids: string[];
  onChange: (ids: string[]) => void;
  label?: string;
  accept?: string;
  removeConfirm?: string;
}) {
  const [urls, setUrls] = useState<Record<string, string | null>>({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const key = ids.join(",");

  useEffect(() => {
    let alive = true;
    Promise.all(key ? key.split(",").map(async (id) => [id, (await getImage(id).catch(() => undefined)) ?? null] as const) : []).then((pairs) => {
      if (alive) setUrls(Object.fromEntries(pairs));
    });
    return () => {
      alive = false;
    };
  }, [key]);

  const onFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    setErr("");
    const added: string[] = [];
    try {
      for (const f of Array.from(files)) {
        const id = uid();
        await putImage(id, await fileToStoredDataUrl(f));
        added.push(id);
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not save the file.");
    } finally {
      if (added.length) onChange([...ids, ...added]);
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  };

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {ids.map((id) => {
          const u = urls[id];
          const isPdf = u?.startsWith("data:application/pdf");
          return (
            <div key={id} className="relative">
              {u ? (
                <button type="button" onClick={() => openStored(u)} className="block" aria-label={isPdf ? "Open PDF" : "Open photo"}>
                  {isPdf ? (
                    <span className="flex h-28 w-24 flex-col items-center justify-center gap-1 rounded-lg border border-border bg-surface-2 text-xs text-muted">
                      <FileText className="h-7 w-7 text-primary" aria-hidden /> PDF
                    </span>
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={u} alt="Uploaded report" className="h-28 w-24 rounded-lg border border-border object-cover" />
                  )}
                </button>
              ) : (
                <span className="flex h-28 w-24 items-center justify-center rounded-lg border border-dashed border-border text-faint">
                  {u === undefined ? <Loader2 className="h-5 w-5 animate-spin" aria-label="Loading" /> : <ImageOff className="h-5 w-5" aria-label="File not available on this device" />}
                </span>
              )}
              <button
                type="button"
                onClick={async () => {
                  if (!confirm(removeConfirm)) return;
                  await deleteImage(id).catch(() => undefined);
                  onChange(ids.filter((x) => x !== id));
                }}
                className="absolute -right-2 -top-2 flex h-8 w-8 items-center justify-center rounded-full border border-border bg-surface"
                aria-label="Remove file"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          );
        })}
        <label className="flex h-28 w-24 cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-border px-1 text-center text-xs font-semibold text-primary focus-within:ring-2 focus-within:ring-primary">
          {busy ? <Loader2 className="h-6 w-6 animate-spin" aria-hidden /> : <Camera className="h-6 w-6" aria-hidden />}
          {busy ? "Saving…" : label}
          <input ref={input} type="file" accept={accept} multiple className="sr-only" disabled={busy} onChange={(e) => onFiles(e.target.files)} />
        </label>
      </div>
      {err && <p className="mt-2 text-sm text-danger" role="alert">{err}</p>}
      <p className="mt-1 text-xs text-faint">Stored only on this device (never uploaded); included in Profile → Export backup. Numbers aren&apos;t read automatically; type them in so nothing is guessed.</p>
    </div>
  );
}
