import { CircleAlert, CircleCheck, Info, TriangleAlert } from "lucide-react";
import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";

export type AlertTone = "info" | "success" | "warning" | "danger" | "neutral";

const tones: Record<AlertTone, { box: string; icon: string; glyph: ReactNode }> = {
  info: { box: "border-info/25 bg-info-soft", icon: "text-info", glyph: <Info aria-hidden="true" className="size-5" /> },
  success: { box: "border-success/25 bg-success-soft", icon: "text-success", glyph: <CircleCheck aria-hidden="true" className="size-5" /> },
  warning: { box: "border-warning/25 bg-warning-soft", icon: "text-warning", glyph: <TriangleAlert aria-hidden="true" className="size-5" /> },
  danger: { box: "border-danger/25 bg-danger-soft", icon: "text-danger", glyph: <CircleAlert aria-hidden="true" className="size-5" /> },
  neutral: { box: "border-line bg-ivory-deep", icon: "text-cocoa", glyph: <Info aria-hidden="true" className="size-5" /> },
};

export interface AlertProps extends Omit<HTMLAttributes<HTMLDivElement>, "title"> {
  tone?: AlertTone;
  title?: ReactNode;
  children?: ReactNode;
  /** Replaces the tone's default icon. */
  icon?: ReactNode;
  /** A button or link shown under the message. */
  action?: ReactNode;
}

/**
 * An inline notice. It is not a live region by default: pass `role="alert"` (or `role="status"`)
 * when the notice appears in response to something the person just did.
 */
export function Alert({ tone = "info", title, children, icon, action, className, ...props }: AlertProps) {
  const style = tones[tone];
  return (
    <div className={cn("flex min-w-0 gap-3 rounded-control border p-3.5 text-sm text-espresso", style.box, className)} {...props}>
      <span className={cn("mt-px shrink-0", style.icon)}>{icon ?? style.glyph}</span>
      <div className="min-w-0 flex-1 break-anywhere">
        {title ? <p className="font-semibold">{title}</p> : null}
        {children ? <div className={title ? "mt-0.5" : undefined}>{children}</div> : null}
        {action ? <div className="mt-3 flex flex-wrap gap-2">{action}</div> : null}
      </div>
    </div>
  );
}
