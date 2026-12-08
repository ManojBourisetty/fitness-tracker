"use client";

import { AlertCircle, CheckCircle2, Settings2, Target } from "lucide-react";
import type { Exercise } from "@/lib/data/exercises";
import { ExerciseIllustration } from "@/components/illustrations/ExerciseIllustration";
import { VideoGuide } from "@/components/VideoGuide";
import { Badge } from "@/components/ui";

/** Full visual + written instructions for one exercise. */
export function ExerciseGuide({ exercise, showVideo = true }: { exercise: Exercise; showVideo?: boolean }) {
  return (
    <div className="space-y-5">
      <ExerciseIllustration exerciseId={exercise.id} name={exercise.name} />

      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-4">
          <section>
            <h3 className="mb-1 flex items-center gap-2 font-semibold">
              <Target className="h-4 w-4 text-primary" aria-hidden /> Muscles worked
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {exercise.primaryMuscles.map((m) => (
                <Badge key={m} tone="danger">
                  {m}
                </Badge>
              ))}
              {exercise.secondaryMuscles.map((m) => (
                <Badge key={m}>{m}</Badge>
              ))}
            </div>
          </section>

          <section>
            <h3 className="mb-1 font-semibold">Equipment</h3>
            <p className="text-[15px]">{exercise.equipment}</p>
            <p className="mt-1 text-sm text-muted">{exercise.equipmentNote}</p>
          </section>

          <section>
            <h3 className="mb-1 flex items-center gap-2 font-semibold">
              <Settings2 className="h-4 w-4 text-primary" aria-hidden /> How to set it up
            </h3>
            <ol className="list-decimal space-y-1 pl-5 text-[15px]">
              {exercise.setup.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ol>
          </section>
        </div>

        <div className="space-y-4">
          <section>
            <h3 className="mb-1 flex items-center gap-2 font-semibold">
              <CheckCircle2 className="h-4 w-4 text-success" aria-hidden /> How to do it
            </h3>
            <ol className="list-decimal space-y-1 pl-5 text-[15px]">
              {exercise.steps.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ol>
          </section>
          <section className="rounded-xl bg-primary-soft p-3">
            <h3 className="font-semibold text-primary-strong">Correct posture</h3>
            <p className="text-[15px]">{exercise.posture}</p>
          </section>
          <section>
            <h3 className="mb-1 flex items-center gap-2 font-semibold">
              <AlertCircle className="h-4 w-4 text-danger" aria-hidden /> Common mistakes
            </h3>
            <ul className="list-disc space-y-1 pl-5 text-[15px]">
              {exercise.mistakes.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          </section>
          <p className="text-sm text-muted">
            <strong className="text-text">Tip:</strong> {exercise.techniqueNotes}
          </p>
        </div>
      </div>

      {showVideo && (
        <section>
          <h3 className="mb-2 font-semibold">Video demonstration</h3>
          <VideoGuide exercise={exercise} />
        </section>
      )}
    </div>
  );
}
