"use client";

import { Info } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

/** A small "i" button that shows how a figure is counted. The hit area is 44px; the drawn circle is smaller. */
export function DefinitionButton({ figure, definition, className }: { figure: string; definition: string; className?: string }) {
  return (
    <Popover>
      <PopoverTrigger
        aria-label={`How “${figure}” is counted`}
        className={cn(
          "relative z-10 -m-3 grid size-11 shrink-0 place-items-center rounded-full text-muted transition-colors duration-150 ease-brand hover:text-espresso data-[state=open]:text-espresso",
          className,
        )}
      >
        <Info aria-hidden="true" className="size-4" />
      </PopoverTrigger>
      <PopoverContent align="end" className="text-sm">
        <p className="font-semibold text-espresso">{figure}</p>
        <p className="mt-1 text-cocoa">{definition}</p>
      </PopoverContent>
    </Popover>
  );
}
