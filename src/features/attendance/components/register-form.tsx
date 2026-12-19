"use client";

import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { countAttendance, type AttendanceStatus } from "@/lib/domain/attendance";
import { STATUS_OPTIONS } from "@/lib/domain/register";
import { cn } from "@/lib/utils";

import { submitRegister } from "../actions";
import type { Register } from "../queries";

const CHECKED: Record<AttendanceStatus, string> = {
  present: "has-checked:border-success has-checked:text-success",
  absent: "has-checked:border-destructive has-checked:text-destructive",
  late: "has-checked:border-warning has-checked:text-warning",
  leave: "has-checked:border-primary has-checked:text-primary",
};

export function RegisterForm({ sectionId, date, isToday, register }: { sectionId: string; date: string; isToday: boolean; register: Register }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  // Unmarked students start as present: teachers only touch the exceptions.
  const [marks, setMarks] = useState<Record<string, AttendanceStatus>>(() =>
    Object.fromEntries(register.students.map((s) => [s.id, s.status ?? "present"])),
  );
  // Lets the user save again, unchanged, to resend alerts that failed.
  const [resend, setResend] = useState(false);
  // A refresh can add students the marks don't know about yet.
  const statusOf = (s: Register["students"][number]) => marks[s.id] ?? s.status ?? "present";
  const counts = countAttendance(register.students.map((s) => ({ date, status: statusOf(s) })));
  const dirty = resend || !register.submitted || register.students.some((s) => statusOf(s) !== s.status);

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        startTransition(async () => {
          try {
            const r = await submitRegister({
              sectionId,
              date,
              version: register.version,
              entries: register.students.map((s) => ({ studentId: s.id, status: statusOf(s) })),
            });
            if (!r.ok) {
              if (r.fieldErrors?._refresh) router.refresh();
              return void toast.error(r.error);
            }
            const { notified, unreachable, failed } = r.data.alerts;
            const description = [
              notified ? `Parents of ${notified} ${notified === 1 ? "student" : "students"} alerted.` : "",
              unreachable ? `${unreachable} ${unreachable === 1 ? "student has" : "students have"} no parent on the app: please call.` : "",
            ].filter(Boolean).join(" ");
            toast.success(register.submitted ? "Attendance updated" : "Attendance submitted", { description: description || undefined });
            if (failed) toast.error("Attendance is saved, but parent alerts couldn't be sent. Save again to retry.");
            setResend(failed);
            router.refresh();
          } catch {
            // The request never reached the server; the marks stay on screen.
            toast.error("Couldn't reach the server. Check your connection and submit again.");
          }
        });
      }}
    >
      <ul className="divide-y rounded-lg border bg-card">
        {register.students.map((s) => (
          <li key={s.id} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <span className="min-w-0 truncate text-sm font-medium" id={`student-${s.id}`}>
              <span className="mr-2 inline-block w-7 tabular-nums text-muted-foreground">{s.roll_no ?? "—"}</span>
              {s.name}
            </span>
            <div role="radiogroup" aria-labelledby={`student-${s.id}`} className="grid shrink-0 grid-cols-4 gap-1.5 sm:w-80">
              {STATUS_OPTIONS.map((o) => (
                <label
                  key={o.value}
                  className={cn(
                    "flex h-10 cursor-pointer items-center justify-center rounded-md border text-xs text-muted-foreground has-checked:bg-muted has-checked:font-semibold has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
                    CHECKED[o.value],
                  )}
                >
                  <input
                    type="radio"
                    className="sr-only"
                    name={`status-${s.id}`}
                    value={o.value}
                    checked={statusOf(s) === o.value}
                    disabled={pending}
                    onChange={() => setMarks((m) => ({ ...m, [s.id]: o.value }))}
                  />
                  {o.label}
                </label>
              ))}
            </div>
          </li>
        ))}
      </ul>

      {isToday ? <p className="text-xs text-muted-foreground">Parents of absent students are alerted in the app when you save.</p> : null}

      <div className="sticky bottom-20 z-10 flex items-center justify-between gap-3 rounded-lg border bg-card p-3 shadow-md lg:bottom-4">
        <p className="text-sm tabular-nums" aria-live="polite">
          {counts.present} present · {counts.absent} absent · {counts.late} late · {counts.leave} leave
        </p>
        <Button type="submit" size="lg" disabled={pending || !dirty}>
          {pending ? <Loader2 className="animate-spin" aria-hidden /> : null}
          {register.submitted ? "Save changes" : "Submit attendance"}
        </Button>
      </div>
    </form>
  );
}
