"use client";

import { LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { authClient } from "@/lib/auth-client";
import { cn } from "@/lib/utils";

/** Ends the session and returns to the home page. */
export function SignOutButton({ className, showIcon = true }: { className?: string; showIcon?: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() =>
        start(async () => {
          await authClient.signOut();
          router.push("/");
          router.refresh();
        })
      }
      className={cn("inline-flex items-center gap-2 text-[0.9375rem] font-medium text-cocoa transition-colors hover:text-espresso disabled:opacity-60", className)}
    >
      {showIcon ? <LogOut className="size-4" aria-hidden /> : null}
      {pending ? "Signing out…" : "Sign out"}
    </button>
  );
}
