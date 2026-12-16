import type { Metadata } from "next";
import { requireStaff } from "@/server/auth/session";
import { env } from "@/server/env";
import { readEnum, type SearchParams } from "@/modules/analytics";
import { listProductOptions } from "@/modules/catalog";
import { DEFAULT_CONTENT, getContent, getContentForEdit, listFaqs, listGallery, listTestimonials, type ContentForEdit, type HomeSectionKey } from "@/modules/content";
import { PageHeader } from "@/components/data/page-header";
import { LinkTabs } from "@/components/admin/catalog/shared";
import type { ContentStatus } from "@/components/admin/content/content-form";
import { FaqsManager } from "@/components/admin/content/faqs-manager";
import { GalleryManager } from "@/components/admin/content/gallery-manager";
import { HomeEditor } from "@/components/admin/content/home-editor";
import { AboutEditor, AnnouncementEditor, FooterEditor } from "@/components/admin/content/page-editors";
import { TestimonialsManager } from "@/components/admin/content/testimonials-manager";

const TABS = [
  { key: "home", label: "Homepage" },
  { key: "about", label: "About" },
  { key: "announcement", label: "Announcement bar" },
  { key: "footer", label: "Footer" },
  { key: "gallery", label: "Gallery" },
  { key: "testimonials", label: "Testimonials" },
  { key: "faqs", label: "FAQs" },
] as const;
type Tab = (typeof TABS)[number]["key"];
const TAB_KEYS = TABS.map((tab) => tab.key);

function readTab(params: SearchParams): Tab {
  return readEnum(params, "tab", TAB_KEYS) ?? "home";
}

export async function generateMetadata({ searchParams }: { searchParams: Promise<SearchParams> }): Promise<Metadata> {
  const tab = readTab(await searchParams);
  const label = TABS.find((entry) => entry.key === tab)?.label ?? "Homepage";
  return { title: `${label} · Site content` };
}

/** Whether a homepage section is switched on, so the lists can say truthfully what the homepage shows. */
async function homeSectionOn(key: HomeSectionKey): Promise<boolean> {
  const home = await getContent("home");
  return home.sections.some((section) => section.key === key && section.enabled);
}

function statusOf(data: ContentForEdit<"home" | "about" | "announcement" | "footer">): ContentStatus {
  return { hasDraft: data.hasUnpublishedChanges, publishedAt: data.publishedAt, updatedAt: data.updatedAt };
}

/** Staff editing of the storefront's words and photos. Each tab is its own address. */
export default async function AdminContentPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  await requireStaff("content:write", "/admin/content");
  const tab = readTab(await searchParams);

  return (
    <>
      <PageHeader
        title="Site content"
        description="The words and photos on the storefront. Page text is saved as a draft first and only changes the site when you publish; gallery photos, testimonials and questions change the site as soon as you save them."
      />
      <LinkTabs
        label="Content sections"
        className="mb-6"
        tabs={TABS.map((entry) => ({ href: entry.key === "home" ? "/admin/content" : `/admin/content?tab=${entry.key}`, label: entry.label, active: entry.key === tab }))}
      />
      <TabContent tab={tab} />
    </>
  );
}

async function TabContent({ tab }: { tab: Tab }) {
  switch (tab) {
    case "home": {
      const [data, products] = await Promise.all([getContentForEdit("home"), listProductOptions()]);
      return <HomeEditor published={data.published} draft={data.draft} status={statusOf(data)} sectionDefaults={DEFAULT_CONTENT.home.sections} products={products} />;
    }
    case "about": {
      const data = await getContentForEdit("about");
      return <AboutEditor published={data.published} draft={data.draft} status={statusOf(data)} />;
    }
    case "announcement": {
      const data = await getContentForEdit("announcement");
      return <AnnouncementEditor published={data.published} draft={data.draft} status={statusOf(data)} />;
    }
    case "footer": {
      const data = await getContentForEdit("footer");
      return <FooterEditor published={data.published} draft={data.draft} status={statusOf(data)} />;
    }
    case "gallery": {
      const [items, onHomepage] = await Promise.all([listGallery(), homeSectionOn("gallery")]);
      return <GalleryManager items={items} samplesHidden={env.isProduction} homeSectionOn={onHomepage} />;
    }
    case "testimonials": {
      const [items, onHomepage] = await Promise.all([listTestimonials(), homeSectionOn("testimonials")]);
      return <TestimonialsManager items={items} samplesHidden={env.isProduction} homeSectionOn={onHomepage} />;
    }
    case "faqs": {
      const [items, onHomepage] = await Promise.all([listFaqs(), homeSectionOn("faq")]);
      return <FaqsManager items={items} homeSectionOn={onHomepage} />;
    }
  }
}
