import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { getContent } from "@/modules/content";

/**
 * The staff-written notice above the navigation on public pages (Site content → Announcement bar).
 * Shown while it is switched on and has text; the whole line is the link when one is set. It
 * scrolls away with the page and has no close button.
 */
export async function AnnouncementBar() {
  const { enabled, text, href } = await getContent("announcement");
  if (!enabled || !text) return null;
  return (
    <aside aria-label="Announcement" className="on-dark bg-deep text-ivory">
      {href ? (
        <Link href={href} className="container-page flex min-h-11 items-center justify-center gap-2 py-2 text-center text-sm font-medium underline-offset-4 hover:underline">
          <span className="min-w-0 break-anywhere">{text}</span>
          <ArrowRight className="size-4 shrink-0" aria-hidden />
        </Link>
      ) : (
        <p className="container-page flex min-h-11 items-center justify-center py-2 text-center text-sm break-anywhere">{text}</p>
      )}
    </aside>
  );
}
