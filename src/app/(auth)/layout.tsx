import type { Viewport } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getContent } from "@/modules/content";
import { LogoLink } from "@/components/brand/logo";
import { MediaImg } from "@/components/brand/media-image";
import { MotionRoot } from "@/components/motion/reveal";
import { StarField } from "@/components/noir/backdrops";
import { cn } from "@/lib/utils";

/** The browser's own chrome (address bar, status bar) matches the dark page. */
export const viewport: Viewport = { themeColor: "#0A0703" };

/**
 * Sign-in and registration: the brand lockup and a way back above one raised card that holds the
 * page. Dark like the rest of the storefront and quiet: a few still stars and a soft glow at the
 * top, behind the content. From `lg` up a photograph takes the other half when staff have chosen
 * one; without it the card sits in the middle of the page.
 */
export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  // The photo staff choose under Site content, Homepage, "Sign-in and registration pages". It is stored on the custom cakes section.
  const home = await getContent("home");
  const image = home.sections.find((section) => section.key === "custom")?.image ?? null;

  return (
    <div data-theme="noir" className="isolate">
      <MotionRoot>
        <div className={cn("grid min-h-dvh", image && "lg:grid-cols-2")}>
          <div className="relative flex min-w-0 flex-col justify-center overflow-clip px-(--gutter) py-8 xs:py-12">
            <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[30rem] bg-[radial-gradient(70%_100%_at_50%_0%,rgb(var(--glow)/0.09),transparent_72%)]" />
            <StarField count={34} seed={23} className="-z-10 opacity-70" />
            <div className="mx-auto w-full max-w-[420px]">
              <header className="mb-3 flex flex-wrap items-center justify-between gap-x-4">
                <LogoLink size="md" />
                <Link href="/" className="inline-flex min-h-11 items-center gap-1.5 text-fg-60 transition-colors duration-200 hover:text-gold-bright">
                  <ArrowLeft className="size-4 shrink-0" aria-hidden />
                  Back to site
                </Link>
              </header>
              <main id="main" className="card-noir min-w-0 p-4 2xs:p-5 xs:p-8">
                {children}
              </main>
            </div>
          </div>
          {image ? (
            <div className="relative hidden lg:block">
              {/* The photograph keeps to the screen while a long form scrolls beside it. */}
              <div className="sticky top-0 h-dvh overflow-clip">
                {/* Not `priority`: that preloads the photo on every screen, but below `lg` it is hidden and never used. Lazy loading skips it there. */}
                <MediaImg image={image} sizes="50vw" fill alt="" />
                {/* Two scrims: one melts the photo's inner edge into the page, one darkens its foot so the line of text reads. */}
                <div aria-hidden className="absolute inset-0 bg-gradient-to-r from-noir via-noir/30 to-transparent" />
                <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-noir via-noir/35 to-transparent" />
                <p className="text-card-title-lg absolute inset-x-10 bottom-12 max-w-md text-fg">Cakes, small chops and drinks, made fresh to order</p>
              </div>
            </div>
          ) : null}
        </div>
      </MotionRoot>
    </div>
  );
}
