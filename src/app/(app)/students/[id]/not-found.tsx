import { UserX } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

/** Same response for unknown ids and for students outside the caller's school or scope. */
export default function StudentNotFound() {
  return (
    <EmptyState
      icon={UserX}
      title="Student not found"
      description="This student doesn't exist, or isn't in your school or sections."
      action={
        <Button asChild variant="outline">
          <Link href="/students">Back to students</Link>
        </Button>
      }
    />
  );
}
