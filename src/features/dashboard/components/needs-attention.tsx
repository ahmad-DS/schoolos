import { ChevronRight, PartyPopper } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { ATTENDANCE_RULES } from "@/lib/domain/attendance";
import { attentionItems, type DashboardSummary } from "@/lib/domain/pulse";
import { cn } from "@/lib/utils";

export function NeedsAttention({ summary }: { summary: DashboardSummary }) {
  const items = attentionItems(summary, { streakDays: ATTENDANCE_RULES.consecutiveAbsenceDays, lowRate: ATTENDANCE_RULES.lowRate });
  return (
    <section aria-labelledby="attention-heading" className="rounded-lg border bg-card">
      <div className="flex items-center justify-between border-b px-4 py-3">
        <h2 id="attention-heading" className="text-sm font-semibold">
          Needs attention
        </h2>
        <span className="text-xs text-muted-foreground">{items.length} items</span>
      </div>
      {items.length === 0 ? (
        <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
          <PartyPopper className="size-5 text-success" aria-hidden />
          <p className="text-sm font-medium">Nothing needs you right now</p>
          <p className="text-xs text-muted-foreground">New issues appear here as they happen.</p>
        </div>
      ) : (
        <ul className="divide-y">
          {items.map((item) => (
            <li key={item.key} className="flex items-center gap-2 pr-3">
              <Link
                href={item.href}
                className="group flex min-w-0 flex-1 items-center gap-3 px-4 py-3 hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:outline-none"
              >
                <span
                  aria-hidden
                  className={cn(
                    "size-2 shrink-0 rounded-full",
                    item.tone === "danger" && "bg-danger",
                    item.tone === "warning" && "bg-warning",
                    item.tone === "caution" && "bg-caution",
                  )}
                />
                <span className="min-w-0 flex-1 text-sm">{item.title}</span>
                <ChevronRight className="size-4 shrink-0 text-muted-foreground group-hover:text-foreground" aria-hidden />
              </Link>
              {item.taskable ? (
                <span className="hidden sm:inline-flex">
                  <Button asChild size="sm" variant="outline">
                    <Link href={`/tasks?title=${encodeURIComponent(`Follow up: ${item.title}`)}`}>Create task</Link>
                  </Button>
                </span>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
