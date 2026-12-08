import { LinkButton, PageHeader } from "@/components/ui";

export default function NotFound() {
  return (
    <div>
      <PageHeader title="Page not found" subtitle="That page doesn't exist." />
      <LinkButton href="/" variant="primary">Go to Today</LinkButton>
    </div>
  );
}
