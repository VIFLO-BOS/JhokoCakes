import type { Metadata } from "next";
import { formatPhone } from "@/lib/phone";
import { pageMetadata } from "@/lib/seo";
import { getCurrentUser } from "@/server/auth/session";
import { readParam, type SearchParams } from "@/modules/analytics/params";
import { getRequestFormSetup } from "@/modules/custom-orders";
import { PageIntro, pageCrumbs } from "@/components/content/page-intro";
import { StepDisc } from "@/components/content/parts";
import { BakeryContactLinks } from "@/components/custom-orders/contact-links";
import { StudioForm } from "@/components/custom-orders/studio-form";
import { MotionRoot, Reveal } from "@/components/motion/reveal";
import { Alert } from "@/components/ui/alert";

export const metadata: Metadata = pageMetadata({
  title: "Request a custom cake",
  description: "Tell us the occasion, the design, your budget and the date. We reply with questions and a quotation.",
  path: "/custom-order",
});
export const dynamic = "force-dynamic";

const HOW_IT_WORKS = [
  { title: "Tell us your idea", body: "The occasion, the look you want, your budget and the date. Photos help." },
  { title: "We talk it through", body: "We reply on your private request page with questions or suggestions." },
  { title: "Receive your quotation", body: "The price, the deposit and how long the offer stays open." },
  { title: "Confirm with a deposit", body: "Accept online and pay the deposit to book your date." },
];

/** The custom order form (ARCHITECTURE §11.1 step 1). Guests can send a request; signed-in customers start with their details filled in. */
export default async function CustomOrderPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = await searchParams;
  const user = await getCurrentUser();
  const setup = await getRequestFormSetup({
    productSlug: readParam(params, "product") || undefined,
    eventType: readParam(params, "event") || undefined,
    user: user ? { id: user.id, name: user.name, email: user.email } : null,
  });

  return (
    <MotionRoot>
      <PageIntro
        crumbs={pageCrumbs("Custom cakes", "/custom-order")}
        tag="Custom cakes"
        title="Tell us about the cake you want"
        intro="Describe your idea in a few short steps. We will come back to you with questions and a quotation."
      />

      <div className="container-site pt-14 pb-10 min-[50.625rem]:pt-20">
        {setup.productName ? (
          <Alert tone="info" className="mb-6 max-w-2xl text-base">
            You came from our <span className="font-medium">{setup.productName}</span>. We have noted it in your design description; change it as you like.
          </Alert>
        ) : null}

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start xl:grid-cols-[minmax(0,1fr)_22rem] xl:gap-8">
          <Reveal onLoad y={30} delay={0.5} className="min-w-0">
            <StudioForm setup={{ ...setup, defaults: { ...setup.defaults, phone: setup.defaults.phone ? formatPhone(setup.defaults.phone) : "" } }} signedIn={Boolean(user)} />
          </Reveal>

          <Reveal onLoad y={30} delay={0.6} className="min-w-0 lg:sticky lg:top-[calc(var(--nav-h)+1rem)]">
            <aside aria-labelledby="studio-how" className="flex min-w-0 flex-col gap-2">
              <section className="card-noir p-4 2xs:p-6">
                <h2 id="studio-how" className="text-item-title text-fg">
                  How it works
                </h2>
                <ol className="mt-6 flex flex-col gap-5">
                  {HOW_IT_WORKS.map((item, index) => (
                    <li key={item.title} className="flex gap-3.5">
                      <StepDisc>{index + 1}</StepDisc>
                      <div className="min-w-0">
                        <p className="font-medium text-fg">{item.title}</p>
                        <p className="mt-1 text-fg-60">{item.body}</p>
                      </div>
                    </li>
                  ))}
                </ol>
                {setup.minNoticeDays > 0 ? (
                  <>
                    <div aria-hidden="true" className="rule-fade-start mt-6" />
                    <p className="mt-5 text-fg-80">
                      Custom work needs at least <span className="font-medium text-fg">{setup.minNoticeDays} days&rsquo; notice</span>.
                    </p>
                  </>
                ) : null}
              </section>
              <section aria-labelledby="studio-talk" className="card-noir p-4 2xs:p-6">
                <h2 id="studio-talk" className="text-item-title text-fg">
                  Talk to us first
                </h2>
                <p className="mt-3 text-fg-60">Call or message us if you want to talk through your idea before you send it.</p>
                <BakeryContactLinks contact={setup.contact} tone="noir" className="mt-5 lg:flex-col" />
              </section>
            </aside>
          </Reveal>
        </div>
      </div>
    </MotionRoot>
  );
}
