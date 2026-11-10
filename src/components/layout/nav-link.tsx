"use client";

import { usePathname } from "next/navigation";

/** Returns a matcher for the active nav item (exact match or nested route). */
export function useIsActive() {
  const pathname = usePathname();
  return (href: string) => pathname === href || pathname.startsWith(`${href}/`);
}
