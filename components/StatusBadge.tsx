import { Badge } from "@/components/ui";

export function StatusBadge({ status }: { status?: string }) {
  if (status === "completed") return <Badge tone="success">Completed</Badge>;
  if (status === "in-progress") return <Badge tone="primary">In progress</Badge>;
  if (status === "skipped") return <Badge tone="warn">Skipped</Badge>;
  if (status === "rescheduled") return <Badge tone="accent">Rescheduled</Badge>;
  return <Badge>Planned</Badge>;
}
