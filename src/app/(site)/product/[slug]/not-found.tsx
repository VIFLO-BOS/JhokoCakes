import { BlurText, MotionRoot, Reveal } from "@/components/motion/reveal";
import { PillLink } from "@/components/noir/pill-button";
import { TagPill } from "@/components/noir/tag-pill";

/** A product address that does not exist, or a product no longer on sale. */
export default function ProductNotFound() {
  return (
    <MotionRoot>
      <section aria-labelledby="product-missing" className="container-site-narrow flex flex-col items-center pt-16 pb-24 text-center min-[50.625rem]:pt-24 min-[50.625rem]:pb-32">
        <TagPill>Not on the menu</TagPill>
        <BlurText as="h1" id="product-missing" text="We could not find that product" mode="load" className="mt-8 max-w-[46rem] text-section text-fg" />
        <BlurText as="p" text="It may have been renamed or taken off the menu. Everything we make right now is in the shop." mode="load" delay={0.2} className="mt-10 max-w-[30.25rem] text-lead text-fg-60" />
        <Reveal onLoad y={30} delay={0.4} className="mt-10 flex w-full flex-col items-stretch justify-center gap-3 xs:w-auto xs:flex-row xs:items-center">
          <PillLink href="/shop">See the menu</PillLink>
          <PillLink href="/custom-order" variant="outline">
            Request a custom cake
          </PillLink>
        </Reveal>
      </section>
    </MotionRoot>
  );
}
