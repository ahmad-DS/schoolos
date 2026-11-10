"use client";

import { RotateCcw, TriangleAlert } from "lucide-react";
import { useEffect } from "react";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <EmptyState
      icon={TriangleAlert}
      title="Something went wrong"
      description={
        <>
          This page could not be loaded. Try again, and if it keeps happening, contact support
          {error.digest ? <> with reference <code className="font-mono text-xs">{error.digest}</code></> : null}.
        </>
      }
      action={
        <Button onClick={reset} variant="outline">
          <RotateCcw aria-hidden /> Try again
        </Button>
      }
    />
  );
}
