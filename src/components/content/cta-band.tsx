import Link from "next/link";
import { cn } from "@/lib/utils";
import { ArrowLink } from "@/components/brand/arrow-button";
import { SectionHeading } from "@/components/brand/section-heading";
import { Button } from "@/components/ui/button";

type CtaLink = { href: string; label: string };

/** The closing call to action of a content page: a blush panel with one primary link and up to two secondary ones. */
export function CtaBand({
  id,
  eyebrow,
  heading,
  body,
  primary,
  secondary = [],
  afterSection = false,
  className,
}: {
  id: string;
  eyebrow: string;
  heading: string;
  body: string;
  primary: CtaLink;
  secondary?: CtaLink[];
  /** True when the section above already ends with its own padding: the band then adds space only below. */
  afterSection?: boolean;
  className?: string;
}) {
  return (
    <section aria-labelledby={id} className={cn("container-page", afterSection ? "pb-14 sm:pb-20" : "py-14 sm:py-20", className)}>
      <div className="flex flex-col gap-7 rounded-card bg-blush p-4 2xs:p-6 sm:p-12 lg:flex-row lg:items-center lg:justify-between lg:gap-12">
        <SectionHeading id={id} eyebrow={eyebrow} heading={heading} body={body} align="left" />
        <div className="flex w-full flex-col items-stretch gap-3 xs:w-auto xs:flex-row xs:flex-wrap xs:items-center lg:shrink-0 lg:flex-col lg:items-stretch">
          {/* Narrower start padding below 320px keeps the label whole on the smallest screens. */}
          <ArrowLink href={primary.href} size="lg" className="pl-4 2xs:pl-6">
            {primary.label}
          </ArrowLink>
          {secondary.map((link) => (
            <Button key={link.href} asChild variant="secondary" size="lg">
              <Link href={link.href}>{link.label}</Link>
            </Button>
          ))}
        </div>
      </div>
    </section>
  );
}
