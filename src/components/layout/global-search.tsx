"use client";

import { Search } from "lucide-react";
import { useEffect, useRef } from "react";

import { Badge } from "@/components/ui/badge";
import { toast } from "@/components/ui/toast";

/**
 * PROTOTYPE PLACEHOLDER (Phase 1): UI only, no search backend yet.
 * Press "/" anywhere (outside inputs) to focus.
 */
export function GlobalSearch() {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, [contenteditable='true']")) return;
      event.preventDefault();
      inputRef.current?.focus();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <form
      role="search"
      className="relative w-full max-w-md"
      onSubmit={(event) => {
        event.preventDefault();
        toast.info("Search is a prototype placeholder", {
          description: "Global search arrives in a later phase.",
        });
      }}
    >
      <Search
        className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
        aria-hidden
      />
      <input
        ref={inputRef}
        type="search"
        name="q"
        aria-label="Search students, staff, classes"
        placeholder="Search students, staff, classes..."
        className="h-9 w-full rounded-md border bg-muted/50 pr-24 pl-8 text-sm outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:bg-background focus-visible:ring-3 focus-visible:ring-ring/30"
      />
      <span className="pointer-events-none absolute top-1/2 right-2 flex -translate-y-1/2 items-center gap-1.5">
        <Badge variant="caution" className="h-4 px-1.5 text-[10px]" title="Prototype placeholder">
          Prototype
        </Badge>
        <kbd className="hidden h-5 min-w-5 items-center justify-center rounded border bg-background px-1 font-mono text-[11px] text-muted-foreground sm:inline-flex">
          /
        </kbd>
      </span>
    </form>
  );
}
