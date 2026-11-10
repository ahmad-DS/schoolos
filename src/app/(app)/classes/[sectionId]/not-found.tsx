import { BookOpen } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

export default function SectionNotFound() {
  return (
    <EmptyState
      icon={BookOpen}
      title="Section not found"
      description="This section doesn't exist, or isn't one of yours."
      action={
        <Button asChild variant="outline">
          <Link href="/classes">Back to classes</Link>
        </Button>
      }
    />
  );
}
