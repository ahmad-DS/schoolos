"use client";

import { ArrowRight, Loader2 } from "lucide-react";
import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { ROLE_LABELS, type Role } from "@/lib/rbac/roles";

import { demoSignIn } from "../actions";
import { DEMO_ACCOUNTS } from "../demo-accounts";

/** One-click demo login per role, plus the visible credentials. */
export function DemoLogins({ password }: { password: string }) {
  const [pending, startTransition] = useTransition();
  const [activeRole, setActiveRole] = useState<Role | null>(null);

  function login(role: Role) {
    setActiveRole(role);
    startTransition(async () => {
      const result = await demoSignIn({ role });
      if (!result.ok) {
        toast.error("Demo login failed", { description: result.error });
        setActiveRole(null);
      }
    });
  }

  return (
    <div className="space-y-3">
      <ul className="divide-y rounded-lg border bg-card">
        {DEMO_ACCOUNTS.map((account) => {
          const busy = pending && activeRole === account.role;
          return (
            <li key={account.role} className="flex items-center gap-3 px-3 py-2.5">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">
                  {ROLE_LABELS[account.role]}
                  <span className="font-normal text-muted-foreground"> · {account.blurb}</span>
                </p>
                <p className="truncate font-mono text-xs text-muted-foreground">{account.email}</p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="lg"
                className="h-9 shrink-0"
                disabled={pending}
                onClick={() => login(account.role)}
                aria-label={`Demo login as ${ROLE_LABELS[account.role]}`}
              >
                {busy ? <Loader2 className="animate-spin" aria-hidden /> : null}
                Demo login
                {busy ? null : <ArrowRight aria-hidden />}
              </Button>
            </li>
          );
        })}
      </ul>
      <p className="text-xs text-muted-foreground">
        Shared demo password: <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-foreground">{password}</code>
        . All data is fictional.
      </p>
    </div>
  );
}
