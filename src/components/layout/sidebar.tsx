"use client";

import Link from "next/link";

import { navFor, type NavItem } from "@/lib/rbac/navigation";
import { homeFor } from "@/lib/rbac/permissions";
import type { Role } from "@/lib/rbac/roles";
import { cn } from "@/lib/utils";

import { Brand } from "./brand";
import { useIsActive } from "./nav-link";

const GROUP_LABELS: Record<NavItem["group"], string | null> = {
  main: null,
  manage: "Manage",
  system: "System",
};

/** Desktop navigation (≥ md). Items come only from lib/rbac/navigation.ts. */
export function Sidebar({ role, schoolName }: { role: Role; schoolName: string }) {
  const isActive = useIsActive();
  const items = navFor(role);
  const groups = (["main", "manage", "system"] as const)
    .map((g) => ({ group: g, items: items.filter((i) => i.group === g) }))
    .filter((g) => g.items.length > 0);

  return (
    <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r bg-sidebar md:flex">
      <div className="flex h-14 items-center border-b px-4">
        <Link href={homeFor(role)} className="rounded-md focus-visible:ring-2 focus-visible:ring-ring">
          <Brand />
        </Link>
      </div>
      <div className="px-4 pt-3 pb-1">
        <p className="truncate text-xs font-medium text-muted-foreground" title={schoolName}>
          {schoolName}
        </p>
      </div>
      <nav aria-label="Main" className="flex-1 overflow-y-auto px-2 py-2">
        {groups.map(({ group, items }) => (
          <div key={group} className="mb-3">
            {GROUP_LABELS[group] ? (
              <p className="px-2 pt-2 pb-1 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                {GROUP_LABELS[group]}
              </p>
            ) : null}
            <ul className="space-y-0.5">
              {items.map((item) => {
                const active = isActive(item.href);
                const Icon = item.icon;
                return (
                  <li key={item.key}>
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex h-8 items-center gap-2.5 rounded-md px-2 text-sm text-sidebar-foreground transition-colors",
                        "hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                        active && "bg-accent font-medium text-accent-foreground hover:bg-accent hover:text-accent-foreground",
                      )}
                    >
                      <Icon className={cn("size-4", active ? "text-primary" : "text-muted-foreground")} aria-hidden />
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
    </aside>
  );
}
