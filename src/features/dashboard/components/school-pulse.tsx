import { Activity } from "lucide-react";

import { schoolPulse, type DashboardSummary, type PulseStatus } from "@/lib/domain/pulse";
import { cn } from "@/lib/utils";

const DOT: Record<PulseStatus, string> = { green: "bg-success", amber: "bg-warning", red: "bg-danger" };
const WORD: Record<PulseStatus, string> = { green: "Good", amber: "Watch", red: "Act" };

export function SchoolPulse({ summary }: { summary: DashboardSummary }) {
  const pulse = schoolPulse(summary);
  return (
    <section aria-labelledby="pulse-heading" className="rounded-lg border bg-card">
      <div className="flex items-start gap-3 border-b p-4">
        <span
          className={cn(
            "mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full",
            pulse.overall === "green" && "bg-success-soft text-success",
            pulse.overall === "amber" && "bg-warning-soft text-warning",
            pulse.overall === "red" && "bg-danger-soft text-danger",
          )}
        >
          <Activity className="size-4" aria-hidden />
        </span>
        <div>
          <h2 id="pulse-heading" className="text-sm font-semibold">
            School pulse
          </h2>
          <p className="text-sm text-muted-foreground">{pulse.verdict}</p>
        </div>
      </div>
      <ul className="divide-y">
        {pulse.signals.map((s) => (
          <li key={s.key} className="flex flex-wrap items-center gap-x-3 gap-y-0.5 px-4 py-2.5 sm:flex-nowrap">
            <span aria-hidden className={cn("size-2.5 shrink-0 rounded-full", DOT[s.status])} />
            <span className="shrink-0 text-sm font-medium sm:w-40">{s.label}</span>
            <span className="w-full min-w-0 pl-5.5 text-sm text-muted-foreground sm:w-auto sm:flex-1 sm:truncate sm:pl-0">{s.detail}</span>
            <span className="sr-only">Status: {WORD[s.status]}</span>
            <span
              aria-hidden
              className={cn(
                "hidden shrink-0 text-xs font-medium sm:inline",
                s.status === "green" && "text-success",
                s.status === "amber" && "text-warning",
                s.status === "red" && "text-danger",
              )}
            >
              {WORD[s.status]}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
