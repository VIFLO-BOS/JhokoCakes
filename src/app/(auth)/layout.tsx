import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getContent } from "@/modules/content";
import { LogoLink } from "@/components/brand/logo";
import { MediaImg } from "@/components/brand/media-image";

/** Sign-in and registration: the form on one side, a photograph on the other from `lg` up. */
export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const home = await getContent("home");
  const image = home.sections.find((section) => section.key === "custom")?.image ?? home.hero.image;

  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <div className="flex flex-col">
        <header className="container-page flex items-center justify-between gap-3 py-5">
          <LogoLink logoClassName="h-[4.5rem]" />
          <Link href="/" className="inline-flex items-center gap-1.5 text-sm font-medium text-cocoa hover:text-espresso hover:underline">
            <ArrowLeft className="size-4" aria-hidden />
            Back to site
          </Link>
        </header>
        <main id="main" className="container-page flex flex-1 items-center py-8 sm:py-12">
          <div className="mx-auto w-full max-w-md">{children}</div>
        </main>
      </div>
      <div className="relative hidden lg:block">
        {/* Not `priority`: that preloads the photo on every screen, but below `lg` it is hidden and never used. Lazy loading skips it there. */}
        {image ? <MediaImg image={image} sizes="50vw" fill alt="" /> : <div className="absolute inset-0 bg-blush" />}
        <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-deep/75 via-deep/10 to-transparent" />
        <p className="absolute inset-x-10 bottom-12 max-w-md font-serif text-4xl font-medium leading-tight text-ivory">
          Made to delight. <span className="italic text-champagne">Crafted to celebrate.</span>
        </p>
      </div>
    </div>
  );
}
