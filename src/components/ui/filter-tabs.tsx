import Link from "next/link";

import { cn } from "@/lib/utils";

/** Pill-style links that set a `filter` query param. */
export function FilterTabs({ base, active, options }: { base: string; active: string; options: { value: string; label: string; count?: number }[] }) {
  return (
    <nav aria-label="Filter" className="flex flex-wrap gap-2">
      {options.map((o, i) => (
        <Link
          key={o.value}
          href={i === 0 ? base : `${base}?filter=${o.value}`}
          aria-current={active === o.value ? "page" : undefined}
          className={cn(
            "inline-flex h-8 items-center rounded-full border px-3 text-sm",
            active === o.value ? "border-primary/30 bg-accent font-medium text-accent-foreground" : "bg-card text-muted-foreground hover:text-foreground",
          )}
        >
          {o.label}
        </Link>
      ))}
    </nav>
  );
}
