import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * The signature call-to-action from the product card reference: a dark pill with the label
 * and a light circle holding a north-east arrow. Used for purchase actions and key links.
 */

type Tone = "dark" | "light" | "outline";
type Size = "md" | "lg";

const TONES: Record<Tone, { pill: string; badge: string }> = {
  dark: { pill: "bg-deep text-ivory hover:bg-espresso", badge: "bg-ivory text-deep" },
  light: { pill: "bg-ivory text-deep hover:bg-white", badge: "bg-deep text-ivory" },
  outline: { pill: "border border-espresso text-espresso hover:bg-espresso hover:text-ivory", badge: "bg-espresso text-ivory group-hover/arrow:bg-ivory group-hover/arrow:text-espresso" },
};

const SIZES: Record<Size, { pill: string; badge: string }> = {
  md: { pill: "min-h-11 gap-2.5 py-1.5 pl-4 pr-1.5 text-[0.9375rem]", badge: "size-8" },
  lg: { pill: "min-h-[3.25rem] gap-3 py-2 pl-6 pr-2 text-base", badge: "size-9" },
};

function classes(tone: Tone, size: Size, fullWidth: boolean, className?: string) {
  return cn(
    "group/arrow inline-flex items-center justify-between rounded-full font-semibold transition-colors duration-200 ease-brand",
    "disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:cursor-not-allowed aria-disabled:opacity-50",
    TONES[tone].pill,
    SIZES[size].pill,
    fullWidth ? "w-full" : "max-w-full",
    className,
  );
}

function Inner({ children, tone, size }: { children: ReactNode; tone: Tone; size: Size }) {
  return (
    <>
      {/* A label too long for a narrow screen wraps onto a second line instead of being cut off. */}
      <span className="min-w-0 text-left leading-snug text-pretty break-words">{children}</span>
      <span aria-hidden className={cn("grid shrink-0 place-items-center rounded-full transition-transform duration-200 ease-brand group-hover/arrow:-translate-y-0.5 group-hover/arrow:translate-x-0.5", TONES[tone].badge, SIZES[size].badge)}>
        <ArrowUpRight className="size-4" strokeWidth={2.25} />
      </span>
    </>
  );
}

type Shared = { tone?: Tone; size?: Size; fullWidth?: boolean; className?: string; children: ReactNode };

export function ArrowLink({ tone = "dark", size = "md", fullWidth = false, className, children, ...props }: Shared & Omit<ComponentProps<typeof Link>, "className" | "children">) {
  return (
    <Link {...props} className={classes(tone, size, fullWidth, className)}>
      <Inner tone={tone} size={size}>
        {children}
      </Inner>
    </Link>
  );
}

export function ArrowButton({ tone = "dark", size = "md", fullWidth = false, className, children, type = "button", ...props }: Shared & Omit<ComponentProps<"button">, "className" | "children">) {
  return (
    <button type={type} {...props} className={classes(tone, size, fullWidth, className)}>
      <Inner tone={tone} size={size}>
        {children}
      </Inner>
    </button>
  );
}
