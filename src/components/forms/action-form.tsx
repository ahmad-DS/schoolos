"use client";

import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition, type ComponentProps, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { toast } from "@/components/ui/toast";
import type { ActionResult } from "@/lib/actions/result";

type Action = (input: never) => Promise<ActionResult<unknown>>;

function useRun() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const run = (action: Action, input: unknown, success: string, done?: () => void) =>
    startTransition(async () => {
      try {
        // The action validates its input with Zod, so form values are passed as they are.
        const r = await action(input as never);
        if (!r.ok) return void toast.error(r.error);
        toast.success(success);
        done?.();
        router.refresh();
      } catch {
        toast.error("Couldn't reach the server. Check your connection and try again.");
      }
    });
  return { pending, run };
}

/** A form whose named fields are sent to a server action. The action validates them. */
export function ActionForm({
  action,
  values,
  success,
  submit,
  reset = true,
  className,
  confirm,
  children,
}: {
  action: Action;
  /** Fixed input sent along with the fields. */
  values?: Record<string, string>;
  success: string;
  submit: string;
  reset?: boolean;
  className?: string;
  /** Ask first when the fields make this irreversible. */
  confirm?: { when: { field: string; equals: string }; title: string; description: string };
  children: ReactNode;
}) {
  const { pending, run } = useRun();
  const [held, setHeld] = useState<HTMLFormElement | null>(null);
  const send = (form: HTMLFormElement) =>
    run(action, { ...Object.fromEntries(new FormData(form)), ...values }, success, reset ? () => form.reset() : undefined);
  return (
    <form
      className={className ?? "space-y-3"}
      onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget;
        if (confirm && new FormData(form).get(confirm.when.field) === confirm.when.equals) return setHeld(form);
        send(form);
      }}
    >
      {children}
      <Button type="submit" size="lg" className="h-10 sm:h-9" disabled={pending}>
        {pending ? <Loader2 className="animate-spin" aria-hidden /> : null}
        {submit}
      </Button>
      {confirm ? (
        <ConfirmDialog
          open={!!held}
          onOpenChange={(open) => !open && setHeld(null)}
          title={confirm.title}
          description={confirm.description}
          confirmLabel={submit}
          onConfirm={() => send(held!)}
        />
      ) : null}
    </form>
  );
}

/** A button that runs one server action. */
export function ActionButton({
  action,
  input,
  success,
  ...props
}: { action: Action; input: Record<string, string>; success: string } & ComponentProps<typeof Button>) {
  const { pending, run } = useRun();
  return <Button type="button" size="sm" variant="outline" className="h-10 sm:h-7" {...props} disabled={pending || props.disabled} onClick={() => run(action, input, success)} />;
}
