import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

/**
 * A visibly disabled action that is planned for a later phase. The tooltip
 * explains why; the wrapper span keeps the tooltip reachable by keyboard.
 */
export function PrototypeButton({ children, available, size = "sm" }: { children: ReactNode; available: string; size?: "sm" | "default" }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span tabIndex={0} className="inline-flex rounded-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none" aria-label={`${children}: prototype, available ${available}`}>
          <Button variant="outline" size={size} disabled aria-disabled tabIndex={-1}>
            {children}
          </Button>
        </span>
      </TooltipTrigger>
      <TooltipContent>Prototype: available {available}</TooltipContent>
    </Tooltip>
  );
}
