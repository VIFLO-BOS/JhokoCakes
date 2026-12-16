"use client";

import { ArrowDown, ArrowUp } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition, type ReactNode, type RefObject } from "react";
import type { ActionFail, ActionResult } from "@/lib/result";
import { cn } from "@/lib/utils";
import { ErrorState } from "@/components/data/error-state";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { toast } from "@/components/ui/toaster";

/** Small pieces shared by the dashboard's catalogue, content and settings screens. */

export interface RunOptions<T> {
  /** Toast shown when the action succeeds. */
  success?: string;
  onOk?: (data: T) => void;
  /** Replaces the default error toast, e.g. to put field errors onto a form. */
  onFail?: (failure: ActionFail) => void;
  /** Reload the page's server data afterwards. On by default. */
  refresh?: boolean;
}

/**
 * Runs Server Actions inside a transition: shows the outcome as a toast, refreshes the page data,
 * and resolves `true` on success (so a `ConfirmDialog` stays open when the action fails).
 */
export function useAction() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const run = useCallback(
    <T,>(call: () => Promise<ActionResult<T>>, options: RunOptions<T> = {}): Promise<boolean> =>
      new Promise<boolean>((resolve) => {
        startTransition(async () => {
          let result: ActionResult<T>;
          try {
            result = await call();
          } catch {
            toast.error("We could not reach the server. Check your connection and try again.");
            resolve(false);
            return;
          }
          if (!result.ok) {
            if (options.onFail) options.onFail(result);
            else toast.error(result.message);
            resolve(false);
            return;
          }
          if (options.success) toast.success(options.success);
          options.onOk?.(result.data);
          if (options.refresh !== false) router.refresh();
          resolve(true);
        });
      }),
    [router],
  );

  return { pending, run };
}

/** A copy of `list` with the item at `index` moved one place up (-1) or down (1). */
export function moved<T>(list: readonly T[], index: number, by: -1 | 1): T[] {
  const next = [...list];
  const target = index + by;
  if (target < 0 || target >= next.length) return next;
  [next[index], next[target]] = [next[target] as T, next[index] as T];
  return next;
}

export interface MoveButtonsProps {
  index: number;
  count: number;
  onMove: (by: -1 | 1) => void;
  /** What is being moved, for the accessible names: "Move Cakes up". */
  label: string;
  disabled?: boolean;
  /** 36px buttons for dense table rows; 44px otherwise. */
  dense?: boolean;
  className?: string;
}

export function MoveButtons({ index, count, onMove, label, disabled, dense, className }: MoveButtonsProps) {
  const size = dense ? "icon-sm" : "icon";
  return (
    <span className={cn("inline-flex shrink-0 gap-1", className)}>
      <Button variant="ghost" size={size} aria-label={`Move ${label} up`} disabled={disabled || index === 0} onClick={() => onMove(-1)}>
        <ArrowUp aria-hidden="true" />
      </Button>
      <Button variant="ghost" size={size} aria-label={`Move ${label} down`} disabled={disabled || index >= count - 1} onClick={() => onMove(1)}>
        <ArrowDown aria-hidden="true" />
      </Button>
    </span>
  );
}

/** Marks seeded sample records so staff can find and replace them. */
export function SampleBadge({ className }: { className?: string }) {
  return (
    <Badge tone="champagne" size="sm" className={className}>
      Sample
    </Badge>
  );
}

export interface LinkTab {
  href: string;
  label: string;
  active: boolean;
  /** A count shown beside the label, e.g. reviews waiting. */
  count?: number;
}

/**
 * Tabs that are links: the selected tab lives in the address, so the server renders the right list.
 * When the row is wider than the screen it scrolls sideways, and the selected tab is brought into
 * view within the row (the page itself never moves).
 */
export function LinkTabs({ tabs, label, className }: { tabs: readonly LinkTab[]; label: string; className?: string }) {
  const ref = useRef<HTMLElement>(null);
  const activeHref = tabs.find((tab) => tab.active)?.href;

  useEffect(() => {
    const nav = ref.current;
    const current = nav?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!nav || !current || nav.scrollWidth <= nav.clientWidth) return;
    const navBox = nav.getBoundingClientRect();
    const tabBox = current.getBoundingClientRect();
    nav.scrollLeft += tabBox.left - navBox.left - (navBox.width - tabBox.width) / 2;
  }, [activeHref]);

  return (
    <nav ref={ref} aria-label={label} className={cn("scroll-x w-fit max-w-full gap-1 rounded-full border border-line bg-white p-1", className)}>
      {tabs.map((tab) => (
        <Link
          key={tab.href}
          href={tab.href}
          scroll={false}
          aria-current={tab.active ? "page" : undefined}
          className={cn(
            "relative inline-flex min-h-9 shrink-0 snap-start items-center justify-center gap-2 rounded-full px-4 text-sm font-medium whitespace-nowrap text-cocoa",
            "transition-colors duration-200 ease-brand after:absolute after:inset-x-0 after:-inset-y-1 hover:text-espresso",
            tab.active && "bg-deep text-ivory hover:text-ivory",
          )}
        >
          {tab.label}
          {tab.count ? (
            <span className={cn("grid min-w-5 place-items-center rounded-full px-1.5 text-[0.6875rem] leading-5 font-semibold tabular-nums", tab.active ? "bg-champagne text-deep" : "bg-blush text-espresso")}>
              {tab.count}
            </span>
          ) : null}
        </Link>
      ))}
    </nav>
  );
}

/** A count of characters used against a limit, for fields with a recommended or hard length. */
export function CharCount({ value, max, className }: { value: string; max: number; className?: string }) {
  const length = value.length;
  return (
    <span className={cn("text-xs tabular-nums", length > max ? "font-medium text-danger" : "text-muted", className)}>
      {length} / {max}
    </span>
  );
}

/** A titled block inside a form panel. */
export function FormSection({ title, description, children, className }: { title: string; description?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={cn("min-w-0", className)}>
      <h3 className="font-semibold break-anywhere text-espresso">{title}</h3>
      {description ? <p className="mt-1 text-sm text-muted">{description}</p> : null}
      <div className="mt-4 grid min-w-0 gap-4">{children}</div>
    </div>
  );
}

// ─────────────────────────────── Confirming an action ───────────────────────────────

export interface ConfirmActionProps {
  /** Opens the dialog. Leave out and pass `open` / `onOpenChange` to open it from elsewhere (a menu item). */
  trigger?: ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  title: string;
  description: ReactNode;
  confirmLabel: string;
  tone?: "danger" | "default";
  /** The Server Action to run. A refusal (e.g. "This category still has 3 products") is shown inside the dialog. */
  action: () => Promise<ActionResult<unknown>>;
  /** Toast shown on success. */
  success?: string;
  onDone?: () => void;
  /** Reload the page's server data afterwards. On by default. */
  refresh?: boolean;
  children?: ReactNode;
}

/**
 * A confirmation that runs a Server Action and keeps the dialog open with the server's
 * explanation when the action is refused.
 */
export function ConfirmAction({ trigger, open: openProp, onOpenChange, title, description, confirmLabel, tone = "danger", action, success, onDone, refresh = true, children }: ConfirmActionProps) {
  const router = useRouter();
  const [openState, setOpenState] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const open = openProp ?? openState;

  const setOpen = (next: boolean) => {
    if (pending) return;
    setError(null);
    if (openProp === undefined) setOpenState(next);
    onOpenChange?.(next);
  };

  const confirm = async () => {
    setPending(true);
    setError(null);
    let result: ActionResult<unknown>;
    try {
      result = await action();
    } catch {
      setPending(false);
      setError("We could not reach the server. Check your connection and try again.");
      return;
    }
    setPending(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    if (success) toast.success(success);
    if (openProp === undefined) setOpenState(false);
    onOpenChange?.(false);
    onDone?.();
    if (refresh) router.refresh();
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {trigger ? <DialogTrigger asChild>{trigger}</DialogTrigger> : null}
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {children ? <div className="mt-4 min-w-0">{children}</div> : null}
        {error ? (
          <Alert tone="danger" role="alert" className="mt-4">
            {error}
          </Alert>
        ) : null}
        <DialogFooter>
          <Button variant="ghost" disabled={pending} onClick={() => setOpen(false)}>
            Cancel
          </Button>
          {tone === "danger" ? (
            <Button variant="destructive" loading={pending} onClick={confirm} className="bg-danger text-white not-disabled:hover:bg-danger/90">
              {confirmLabel}
            </Button>
          ) : (
            <Button loading={pending} onClick={confirm}>
              {confirmLabel}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─────────────────────────────── Unsaved changes ───────────────────────────────

/**
 * Warns before leaving a form with unsaved changes: closing or reloading the tab, and following a
 * link inside the app. Set the returned ref's `current` to `true` just before an intentional
 * navigation (after saving, or when reloading on purpose).
 */
export function useUnsavedChangesGuard(dirty: boolean): RefObject<boolean> {
  const allow = useRef(false);

  useEffect(() => {
    if (!dirty) return;
    allow.current = false;

    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (allow.current) return;
      event.preventDefault();
      event.returnValue = "";
    };

    const onClick = (event: MouseEvent) => {
      if (allow.current || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const target = event.target instanceof Element ? event.target : null;
      const anchor = target?.closest("a[href]");
      if (!(anchor instanceof HTMLAnchorElement)) return;
      if (anchor.target === "_blank" || anchor.hasAttribute("download")) return;
      const url = new URL(anchor.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      if (url.pathname === window.location.pathname && url.search === window.location.search) return;
      if (!window.confirm("You have unsaved changes. Leave this page without saving them?")) {
        event.preventDefault();
        event.stopPropagation();
      }
    };

    window.addEventListener("beforeunload", onBeforeUnload);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, [dirty]);

  return allow;
}

// ─────────────────────────────── Errors ───────────────────────────────

/** The body of an `error.tsx` boundary for a dashboard section. */
export function SectionError({ reset, what }: { reset: () => void; what: string }) {
  return (
    <ErrorState
      title={`We could not load ${what}`}
      description="Something went wrong while loading this page. Your data is safe. Please try again in a moment."
      retry={reset}
      className="mt-2"
    />
  );
}

/** An honest line about when something was last changed, in Lagos time. */
export function Muted({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn("text-sm text-muted", className)}>{children}</p>;
}
