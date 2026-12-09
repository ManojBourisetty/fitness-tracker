import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { ExerciseIllustration } from "@/components/illustrations/ExerciseIllustration";
import { PageHeader } from "@/components/ui";
import { exercises } from "@/lib/data/exercises";
import { homeExercises } from "@/lib/data/exercisesHome";
import type { Exercise } from "@/lib/data/exercises";

function Grid({ list }: { list: Exercise[] }) {
  return (
    <div className="grid gap-3 md:grid-cols-2">
      {list.map((e) => (
        <Link key={e.id} href={`/workout/exercises/${e.id}`} className="block rounded-2xl border border-border bg-surface p-3 hover:border-primary">
          <div className="mb-2 flex items-center justify-between">
            <div>
              <h2 className="font-bold">{e.name}</h2>
              <p className="text-sm text-muted">{e.primaryMuscles.join(", ")}</p>
              <p className="text-xs text-faint">{e.equipment}</p>
            </div>
            <ChevronRight className="h-5 w-5 shrink-0 text-faint" aria-hidden />
          </div>
          <ExerciseIllustration exerciseId={e.id} name={e.name} compact />
        </Link>
      ))}
    </div>
  );
}

export default function ExerciseLibrary() {
  return (
    <div className="space-y-4">
      <PageHeader title="Exercise guide" subtitle="Every exercise the plan can use: setup, steps, posture, common mistakes and a video. Your plan picks the versions that match your equipment." />
      <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">Gym (with diagrams)</h2>
      <Grid list={exercises} />
      <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">Home &amp; no-equipment</h2>
      <Grid list={homeExercises} />
    </div>
  );
}
