import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { ExerciseIllustration } from "@/components/illustrations/ExerciseIllustration";
import { PageHeader } from "@/components/ui";
import { exercises } from "@/lib/data/exercises";

export default function ExerciseLibrary() {
  return (
    <div className="space-y-4">
      <PageHeader title="Exercise guide" subtitle="Every exercise in your plan with a labeled equipment diagram, start & finish positions, muscles, setup tips and a video." />
      <div className="grid gap-3 md:grid-cols-2">
        {exercises.map((e) => (
          <Link key={e.id} href={`/workout/exercises/${e.id}`} className="block rounded-2xl border border-border bg-surface p-3 hover:border-primary">
            <div className="mb-2 flex items-center justify-between">
              <div>
                <h2 className="font-bold">{e.name}</h2>
                <p className="text-sm text-muted">{e.primaryMuscles.join(", ")}</p>
              </div>
              <ChevronRight className="h-5 w-5 text-faint" aria-hidden />
            </div>
            <ExerciseIllustration exerciseId={e.id} name={e.name} compact />
          </Link>
        ))}
      </div>
    </div>
  );
}
