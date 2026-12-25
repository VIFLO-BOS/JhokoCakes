import type { Viewport } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getContent } from "@/modules/content";
import { MediaImg } from "@/components/brand/media-image";
import { MotionRoot } from "@/components/motion/reveal";
import { StarField } from "@/components/noir/backdrops";

/** The browser's own chrome (address bar, status bar) matches the dark page. */
export const viewport: Viewport = { themeColor: "#0A0703" };

/**
 * Sign-in, registration and password pages: one compact card in the middle of the screen, over the
 * photograph staff have chosen, with a way back in the corner. The photograph is darkened evenly so
 * the card leads and the link reads on any picture. With no photograph the page is the storefront's
 * warm black with a few still stars.
 */
export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  // The photo staff choose under Site content, Homepage, "Sign-in and registration pages". It is stored on the custom cakes section.
  const home = await getContent("home");
  const image = home.sections.find((section) => section.key === "custom")?.image ?? null;

  return (
    <div data-theme="noir" className="isolate">
      <MotionRoot>
        {/* Equal space above and below keeps the card in the exact middle and clear of the link. */}
        <div className="relative flex min-h-dvh flex-col items-center justify-center overflow-clip px-(--gutter) py-16">
          {image ? (
            // Fixed: the photograph keeps to the screen while a long form scrolls over it.
            <div aria-hidden className="fixed inset-0 -z-10">
              {/* Dark until it has loaded: the photo's own pale placeholder would flash behind the card. */}
              <MediaImg image={image} sizes="100vw" fill priority alt="" className="bg-noir-sunken!" />
              <div className="absolute inset-0 bg-noir/55" />
              <div className="absolute inset-0 bg-gradient-to-b from-noir/70 via-transparent to-noir/60" />
            </div>
          ) : (
            <>
              <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[30rem] bg-[radial-gradient(70%_100%_at_50%_0%,rgb(var(--glow)/0.09),transparent_72%)]" />
              <StarField count={34} seed={23} className="-z-10 opacity-70" />
            </>
          )}
          <Link href="/" className="absolute top-2.5 left-(--gutter) inline-flex min-h-11 items-center gap-1.5 rounded-[4px] text-fg transition-colors duration-200 hover:text-gold-bright md:top-5">
            <ArrowLeft className="size-4 shrink-0" aria-hidden />
            Back to site
          </Link>
          {/* A form with paired fields asks for the wider card with `data-wide`. */}
          <main id="main" className="card-noir w-full max-w-[25rem] min-w-0 p-4 2xs:p-5 xs:p-7 has-data-wide:max-w-[30rem]">
            {children}
          </main>
        </div>
      </MotionRoot>
    </div>
  );
}
