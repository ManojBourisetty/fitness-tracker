"use client";

import { useState } from "react";
import { ExternalLink, PlayCircle, Search } from "lucide-react";
import { parseYouTubeId, youtubeSearchUrl, type Exercise } from "@/lib/data/exercises";
import { useStore } from "@/lib/store";
import { Button, Input } from "@/components/ui";

/**
 * Click-to-load YouTube embed (privacy-enhanced domain, nothing loads until tapped).
 * Videos are third-party content chosen by title; the user can swap in their own.
 */
export function VideoGuide({ exercise }: { exercise: Exercise }) {
  const override = useStore((s) => s.videoOverrides[exercise.id]);
  const setOverride = useStore((s) => s.setVideoOverride);
  const [which, setWhich] = useState<"main" | "alt">("main");
  const [playing, setPlaying] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [err, setErr] = useState("");

  const video = override
    ? { id: override, title: "Your chosen video" }
    : which === "alt" && exercise.video?.alt
      ? exercise.video.alt
      : exercise.video;

  const save = () => {
    const id = parseYouTubeId(draft);
    if (!id) {
      setErr("That doesn't look like a YouTube link.");
      return;
    }
    setOverride(exercise.id, id);
    setEditing(false);
    setPlaying(false);
    setDraft("");
    setErr("");
  };

  return (
    <div className="space-y-2">
      {!video ? (
        <a
          href={youtubeSearchUrl(exercise.youtubeSearch)}
          target="_blank"
          rel="noopener noreferrer"
          className="flex aspect-video w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-surface-2 p-4 text-center text-sm font-semibold text-primary"
        >
          <Search className="h-8 w-8" aria-hidden />
          Find a video for {exercise.name} on YouTube
          <span className="text-xs font-normal text-muted">Then use &ldquo;Use my own video&rdquo; below to keep it here.</span>
        </a>
      ) : (
      <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-black">
        {playing ? (
          <iframe
            className="absolute inset-0 h-full w-full"
            src={`https://www.youtube-nocookie.com/embed/${video.id}?autoplay=1&rel=0&playsinline=1`}
            title={video.title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
          />
        ) : (
          <button onClick={() => setPlaying(true)} className="group absolute inset-0 flex flex-col items-center justify-center gap-2 text-white" aria-label={`Play video: ${video.title}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`https://i.ytimg.com/vi/${video.id}/hqdefault.jpg`} alt="" className="absolute inset-0 h-full w-full object-cover opacity-70" loading="lazy" />
            <PlayCircle className="relative h-16 w-16 drop-shadow-lg transition group-hover:scale-105" aria-hidden />
            <span className="relative max-w-[90%] rounded bg-black/60 px-2 py-1 text-center text-sm font-semibold">{video.title}</span>
          </button>
        )}
      </div>
      )}
      <p className="text-xs text-faint">
        External YouTube video picked by title for this exercise (not produced or reviewed by this app). If it doesn&apos;t match your gym&apos;s machine, try the
        other video, search YouTube, or paste your own link.
      </p>
      <div className="flex flex-wrap gap-2">
        {!override && exercise.video?.alt && (
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              setWhich(which === "main" ? "alt" : "main");
              setPlaying(false);
            }}
          >
            <PlayCircle className="h-4 w-4" aria-hidden /> {which === "main" ? "Another video" : "First video"}
          </Button>
        )}
        <a
          href={youtubeSearchUrl(exercise.youtubeSearch)}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-9 items-center gap-2 rounded-xl border border-border bg-surface px-3 text-sm font-semibold hover:bg-surface-2"
        >
          <Search className="h-4 w-4" aria-hidden /> Search YouTube <ExternalLink className="h-3.5 w-3.5" aria-hidden />
        </a>
        <Button size="sm" variant="ghost" onClick={() => setEditing(!editing)}>
          {override ? "Change my video" : "Use my own video"}
        </Button>
        {override && (
          <Button size="sm" variant="ghost" onClick={() => setOverride(exercise.id, null)}>
            Restore default
          </Button>
        )}
      </div>
      {editing && (
        <div className="flex gap-2">
          <Input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Paste a YouTube link" aria-label="YouTube link" inputMode="url" />
          <Button size="md" onClick={save}>
            Save
          </Button>
        </div>
      )}
      {err && <p className="text-sm text-danger">{err}</p>}
    </div>
  );
}
