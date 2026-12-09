import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { ExerciseGuide } from "@/components/ExerciseGuide";
import { PageHeader } from "@/components/ui";
import { allExercises, exerciseById } from "@/lib/data/exercises";

export function generateStaticParams() {
  return allExercises.map((e) => ({ id: e.id }));
}

export default async function ExercisePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ex = exerciseById[id];
  if (!ex) notFound();
  return (
    <div>
      <Link href="/workout/exercises" className="mb-2 inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-primary">
        <ChevronLeft className="h-4 w-4" aria-hidden /> All exercises
      </Link>
      <PageHeader title={ex.name} subtitle={`${ex.reps}${ex.restSec ? ` · rest ${ex.restSec}s` : ""}`} />
      <ExerciseGuide exercise={ex} />
    </div>
  );
}
