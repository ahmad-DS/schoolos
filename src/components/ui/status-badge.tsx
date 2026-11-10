import type { ComponentProps } from "react";

import { Badge } from "@/components/ui/badge";

export type StatusTone = "danger" | "warning" | "caution" | "success" | "accent" | "neutral";

const toneToVariant = {
  danger: "danger",
  warning: "warning",
  caution: "caution",
  success: "success",
  accent: "accent",
  neutral: "secondary",
} as const;

/** Badge with a semantic tone and a leading dot. The text always carries the meaning. */
export function StatusBadge({
  tone,
  children,
  ...props
}: { tone: StatusTone } & Omit<ComponentProps<typeof Badge>, "variant">) {
  return (
    <Badge variant={toneToVariant[tone]} {...props}>
      <span aria-hidden className="size-1.5 rounded-full bg-current" />
      {children}
    </Badge>
  );
}
