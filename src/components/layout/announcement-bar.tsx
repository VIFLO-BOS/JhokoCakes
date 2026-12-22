import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { getContent } from "@/modules/content";
import { GoldDot } from "@/components/noir/surface";

/**
 * The staff-written notice above the navigation on public pages (Site content, Announcement bar).
 * Shown while it is switched on and has text; the whole line is the link when one is set. It
 * scrolls away with the page and has no close button. A quiet dark strip with a hairline under
 * it: the navigation's cart is the only pale thing at the top of the page.
 */
export async function AnnouncementBar() {
  const { enabled, text, href } = await getContent("announcement");
  if (!enabled || !text) return null;
  const line = "container-site flex min-h-11 items-center justify-center gap-2.5 py-2.5 text-center text-sm leading-[1.4] tracking-[-0.02em] text-fg-80";
  return (
    <aside aria-label="Announcement" className="relative z-40 border-b border-hair-10 bg-noir-raised">
      {href ? (
        <Link href={href} className={`${line} transition-colors duration-200 hover:text-fg`}>
          <GoldDot size={6} />
          <span className="min-w-0 break-anywhere">{text}</span>
          <ArrowUpRight aria-hidden="true" className="size-4 shrink-0 text-gold-bright" strokeWidth={1.5} />
        </Link>
      ) : (
        <p className={line}>
          <GoldDot size={6} />
          <span className="min-w-0 break-anywhere">{text}</span>
        </p>
      )}
    </aside>
  );
}
