"use client";

import { LogOut, Menu } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";

import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { signOut } from "@/features/auth/actions";
import { navFor } from "@/lib/rbac/navigation";
import type { Role } from "@/lib/rbac/roles";
import { cn } from "@/lib/utils";

import { useIsActive } from "./nav-link";

const MAX_PRIMARY = 4;

/** Mobile navigation (< md): up to 4 primary items plus "More". */
export function BottomNav({ role }: { role: Role }) {
  const isActive = useIsActive();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const items = navFor(role);
  const primary = items.filter((i) => i.mobilePrimary).slice(0, MAX_PRIMARY);
  const more = items.filter((i) => !primary.includes(i));
  const moreActive = more.some((i) => isActive(i.href));

  const tab = "flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium";

  return (
    <>
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
      >
        <ul className="flex h-16 items-stretch">
          {primary.map((item) => {
            const active = isActive(item.href);
            const Icon = item.icon;
            return (
              <li key={item.key} className="flex flex-1">
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(tab, active ? "text-primary" : "text-muted-foreground")}
                >
                  <Icon className="size-5" aria-hidden />
                  <span className="max-w-full truncate px-1">{item.label}</span>
                </Link>
              </li>
            );
          })}
          <li className="flex flex-1">
            <button
              type="button"
              onClick={() => setOpen(true)}
              aria-haspopup="dialog"
              className={cn(tab, moreActive || open ? "text-primary" : "text-muted-foreground")}
            >
              <Menu className="size-5" aria-hidden />
              More
            </button>
          </li>
        </ul>
      </nav>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="bottom" className="rounded-t-xl pb-[env(safe-area-inset-bottom)]">
          <SheetHeader>
            <SheetTitle>More</SheetTitle>
          </SheetHeader>
          <ul className="grid gap-1 px-2 pb-4">
            {more.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);
              return (
                <li key={item.key}>
                  <Link
                    href={item.href}
                    onClick={() => setOpen(false)}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex h-11 items-center gap-3 rounded-md px-3 text-sm",
                      active ? "bg-accent font-medium text-accent-foreground" : "hover:bg-muted",
                    )}
                  >
                    <Icon className="size-5 text-muted-foreground" aria-hidden />
                    {item.label}
                  </Link>
                </li>
              );
            })}
            <li className="mt-1 border-t pt-1">
              <button
                type="button"
                disabled={pending}
                onClick={() => startTransition(async () => void (await signOut({})))}
                className="flex h-11 w-full items-center gap-3 rounded-md px-3 text-sm text-danger hover:bg-danger-soft"
              >
                <LogOut className="size-5" aria-hidden />
                {pending ? "Signing out…" : "Sign out"}
              </button>
            </li>
          </ul>
        </SheetContent>
      </Sheet>
    </>
  );
}
