import type { Metadata } from "next";
import { formatPhone } from "@/lib/phone";
import { pageMetadata } from "@/lib/seo";
import { getCurrentUser } from "@/server/auth/session";
import { readParam, type SearchParams } from "@/modules/analytics/params";
import { getRequestFormSetup } from "@/modules/custom-orders";
import { SectionHeading } from "@/components/brand/section-heading";
import { BakeryContactLinks } from "@/components/custom-orders/contact-links";
import { StudioForm } from "@/components/custom-orders/studio-form";
import { Alert } from "@/components/ui/alert";

export const metadata: Metadata = pageMetadata({
  title: "Custom Order Studio",
  description: "Describe the cake you imagine: the occasion, the design, your budget and the date. Our cake artists reply with questions and a clear quotation.",
  path: "/custom-order",
});
export const dynamic = "force-dynamic";

const HOW_IT_WORKS = [
  { title: "Tell us your idea", body: "The occasion, the look you love, your budget and the date. Photos help." },
  { title: "We talk it through", body: "We reply on your private request page with questions or suggestions." },
  { title: "Receive your quotation", body: "A clear price, the deposit and how long the offer stays open." },
  { title: "Confirm with a deposit", body: "Accept online and pay the deposit to secure your date." },
];

/** The Custom Order Studio (ARCHITECTURE §11.1 step 1). Guests can send a request; signed-in customers start with their details filled in. */
export default async function CustomOrderPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = await searchParams;
  const user = await getCurrentUser();
  const setup = await getRequestFormSetup({
    productSlug: readParam(params, "product") || undefined,
    eventType: readParam(params, "event") || undefined,
    user: user ? { id: user.id, name: user.name, email: user.email } : null,
  });

  return (
    <div className="container-page pb-16 pt-8 sm:pb-24 sm:pt-12">
      <SectionHeading
        as="h1"
        size="h1"
        align="left"
        eyebrow="Custom order studio"
        heading="Tell us about the cake you imagine"
        body="Every custom cake starts with a conversation. Share your idea in a few short steps and our cake artists will come back to you with questions and a quotation."
      />

      {setup.productName ? (
        <Alert tone="info" className="mt-6 max-w-2xl">
          You came from our <span className="font-medium">{setup.productName}</span>. We have noted it in your design description; change it as you like.
        </Alert>
      ) : null}

      <div className="mt-8 grid gap-8 sm:mt-10 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start xl:grid-cols-[minmax(0,1fr)_22rem] xl:gap-12">
        <StudioForm setup={{ ...setup, defaults: { ...setup.defaults, phone: setup.defaults.phone ? formatPhone(setup.defaults.phone) : "" } }} signedIn={Boolean(user)} />

        <aside aria-labelledby="studio-how" className="flex min-w-0 flex-col gap-6 lg:sticky lg:top-24">
          <section className="rounded-card bg-white p-4 shadow-card 2xs:p-5 sm:p-7">
            <h2 id="studio-how" className="text-h3">
              How it works
            </h2>
            <ol className="mt-5 flex flex-col gap-4">
              {HOW_IT_WORKS.map((item, index) => (
                <li key={item.title} className="flex gap-3">
                  <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-full bg-blush text-sm font-semibold text-espresso">
                    {index + 1}
                  </span>
                  <div className="min-w-0">
                    <p className="font-semibold text-espresso">{item.title}</p>
                    <p className="mt-0.5 text-sm text-cocoa">{item.body}</p>
                  </div>
                </li>
              ))}
            </ol>
            {setup.minNoticeDays > 0 ? (
              <p className="mt-5 border-t border-line pt-4 text-sm text-cocoa">
                Custom work needs at least <span className="font-semibold text-espresso">{setup.minNoticeDays} days&rsquo; notice</span>.
              </p>
            ) : null}
          </section>
          <section aria-labelledby="studio-talk" className="rounded-card bg-blush-soft p-4 2xs:p-5 sm:p-7">
            <h2 id="studio-talk" className="text-h3">
              Prefer to talk?
            </h2>
            <p className="mt-2 text-sm text-cocoa">We are happy to help you shape your idea before you send it.</p>
            <BakeryContactLinks contact={setup.contact} className="mt-4" />
          </section>
        </aside>
      </div>
    </div>
  );
}
