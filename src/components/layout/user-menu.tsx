"use client";

import { LogOut } from "lucide-react";
import { useTransition } from "react";

import {
  Dropdown,
  DropdownContent,
  DropdownItem,
  DropdownLabel,
  DropdownSeparator,
  DropdownTrigger,
} from "@/components/ui/dropdown";
import { UserAvatar } from "@/components/ui/user-avatar";
import { signOut } from "@/features/auth/actions";
import { ROLE_LABELS, type Role } from "@/lib/rbac/roles";

export function UserMenu({ name, email, role }: { name: string; email: string | null; role: Role }) {
  const [pending, startTransition] = useTransition();
  return (
    <Dropdown>
      <DropdownTrigger
        className="flex items-center gap-2 rounded-full focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        aria-label={`Account menu for ${name}`}
      >
        <UserAvatar name={name} />
        <span className="hidden text-left leading-tight lg:block">
          <span className="block text-sm font-medium">{name}</span>
          <span className="block text-xs text-muted-foreground">{ROLE_LABELS[role]}</span>
        </span>
      </DropdownTrigger>
      <DropdownContent align="end" className="w-56">
        <DropdownLabel className="font-normal">
          <span className="block truncate text-sm font-medium">{name}</span>
          {email ? <span className="block truncate text-xs text-muted-foreground">{email}</span> : null}
          <span className="mt-0.5 block text-xs text-muted-foreground">{ROLE_LABELS[role]}</span>
        </DropdownLabel>
        <DropdownSeparator />
        <DropdownItem
          disabled={pending}
          onSelect={(event) => {
            event.preventDefault();
            startTransition(async () => void (await signOut({})));
          }}
        >
          <LogOut aria-hidden />
          {pending ? "Signing out…" : "Sign out"}
        </DropdownItem>
      </DropdownContent>
    </Dropdown>
  );
}
