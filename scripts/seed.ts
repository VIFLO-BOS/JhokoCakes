import { readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { ensureAccount } from "@/server/auth/provision";
import { closeMongo, col, mongoDb, newId } from "@/server/db/mongo";
import { prisma } from "@/server/db/prisma";
import { env } from "@/server/env";
import { createCategory, createProduct, listCategories, listOptionTemplates, saveOptionTemplate } from "@/modules/catalog";
import type { MediaImage } from "@/modules/catalog/types";
import { DEFAULT_CONTENT, DEFAULT_FAQS } from "@/modules/content/defaults";
import type { ContentKey } from "@/modules/content/types";
import { IMAGE_FOCUS, SEED_CATEGORIES, SEED_GALLERY, SEED_INVENTORY, SEED_PRODUCTS, SEED_SLOTS, SEED_ZONES, cakeColours, cakeExtras, cakeFilling, cakeFinish, cakeFlavour, cakeMessage } from "./seed-data";
import { syncMongo } from "./sync-mongo";

/**
 * Fills an empty installation with a SAMPLE catalogue, sample delivery set-up, default content
 * and (outside production) demo accounts, so the whole system can be seen working.
 *
 *   pnpm seed                    add anything that is missing; never overwrites existing data
 *   pnpm seed --remove-samples   delete everything that is still marked as a sample
 *
 * Everything seeded is marked `isSample` where the collection supports it. Editing a sample
 * in the dashboard turns it into real data.
 */

const DEMO_PASSWORD = "JhokoCakes2026!";

type ManifestEntry = { slug: string; file: string; width: number; height: number; alt: string };

let manifest: Map<string, ManifestEntry> | null = null;
const colourCache = new Map<string, string>();

async function loadManifest(): Promise<Map<string, ManifestEntry>> {
  if (manifest) return manifest;
  const raw = await readFile(path.join(process.cwd(), "seed-assets", "manifest.json"), "utf8");
  manifest = new Map((JSON.parse(raw) as ManifestEntry[]).map((entry) => [entry.slug, entry]));
  return manifest;
}

async function dominantColour(file: string): Promise<string> {
  const cached = colourCache.get(file);
  if (cached) return cached;
  const { dominant } = await sharp(path.join(process.cwd(), "seed-assets", file)).resize(64, 64, { fit: "inside" }).stats();
  const hex = `#${[dominant.r, dominant.g, dominant.b].map((value) => value.toString(16).padStart(2, "0")).join("")}`;
  colourCache.set(file, hex);
  return hex;
}

/** A stored image reference for a seeded photograph. Served locally by /media/seed/<slug>. */
async function seedImage(slug: string, altOverride?: string): Promise<MediaImage> {
  const entry = (await loadManifest()).get(slug);
  if (!entry) throw new Error(`Seed image "${slug}" is not in seed-assets/manifest.json`);
  return {
    provider: "local",
    publicId: `seed/${slug}`,
    width: entry.width,
    height: entry.height,
    alt: (altOverride ?? entry.alt).slice(0, 200),
    dominantColour: await dominantColour(entry.file),
    ...(IMAGE_FOCUS[slug] !== undefined ? { focusY: IMAGE_FOCUS[slug] } : {}),
  };
}

const log = (line: string) => console.log(`  ${line}`);

async function seedCatalogue() {
  console.log("Catalogue");
  const existing = new Map((await listCategories()).map((category) => [category.slug, category]));
  for (const entry of SEED_CATEGORIES) {
    if (existing.has(entry.slug)) continue;
    const { imageSlug, ...data } = entry;
    const created = await createCategory({ ...data, image: await seedImage(imageSlug), isActive: true, seoTitle: "", seoDescription: "" });
    existing.set(created.slug, created);
    log(`category  ${created.name}`);
  }

  const products = await col("products");
  const createdIds = new Map<string, { id: string; category: string }>();
  for (const entry of SEED_PRODUCTS) {
    const { category, imageSlugs, ...input } = entry;
    const duplicate = await products.findOne({ name: input.name }, { projection: { _id: 1 } });
    if (duplicate) {
      createdIds.set(input.name, { id: duplicate._id.toHexString(), category });
      continue;
    }
    const images = await Promise.all(imageSlugs.map((slug) => seedImage(slug)));
    const product = await createProduct({ ...input, categoryId: existing.get(category)!.id, images }, { isSample: true, status: "published" });
    createdIds.set(input.name, { id: product.id, category });
    log(`product   ${product.name}`);
  }

  // Related products: the other samples in the same category.
  for (const [name, entry] of createdIds) {
    const related = [...createdIds].filter(([otherName, other]) => other.category === entry.category && otherName !== name).map(([, other]) => other.id).slice(0, 4);
    await products.updateOne({ name, isSample: true, relatedProductIds: { $size: 0 } }, { $set: { relatedProductIds: related } });
  }

  if ((await listOptionTemplates()).length === 0) {
    for (const [name, build] of [
      ["Cake flavours", cakeFlavour],
      ["Cake fillings", cakeFilling],
      ["Cake finishes", cakeFinish],
      ["Colour themes", cakeColours],
      ["Message on the cake", cakeMessage],
      ["Finishing touches", cakeExtras],
    ] as const) {
      await saveOptionTemplate(null, name, build());
    }
    log("option templates  6");
  }
  return createdIds;
}

async function seedDelivery() {
  console.log("Delivery");
  const now = new Date();
  const zones = await col("deliveryZones");
  if ((await zones.countDocuments()) === 0) {
    await zones.insertMany(SEED_ZONES.map((zone, position) => ({ _id: newId(), ...zone, isActive: true, position, isSample: true, createdAt: now, updatedAt: now })));
    log(`zones     ${SEED_ZONES.length} (samples)`);
  }
  const slots = await col("timeSlots");
  if ((await slots.countDocuments()) === 0) {
    const docs = (["DELIVERY", "PICKUP"] as const).flatMap((method) =>
      // Monday to Saturday.
      [1, 2, 3, 4, 5, 6].flatMap((dayOfWeek) => SEED_SLOTS[method].map(([start, end]) => ({ _id: newId(), method, dayOfWeek, start, end, capacity: method === "DELIVERY" ? 6 : 10, isActive: true, createdAt: now, updatedAt: now }))),
    );
    await slots.insertMany(docs);
    log(`slots     ${docs.length}`);
  }
  const pickup = await col("pickupLocations");
  if ((await pickup.countDocuments()) === 0) {
    await pickup.insertOne({ _id: newId(), name: "Jhoko Cakes kitchen", address: "Sample address: replace with your pickup address", instructions: "Bring your order number when you collect.", isActive: true, isSample: true, createdAt: now, updatedAt: now });
    log("pickup    1 (sample)");
  }
}

async function seedContent(productIds: Map<string, { id: string; category: string }>) {
  console.log("Content");
  const content = await col("content");
  const now = new Date();
  const put = async (key: ContentKey, value: unknown) => {
    const exists = await content.findOne({ key }, { projection: { _id: 1 } });
    if (exists) return;
    await content.insertOne({ _id: newId(), key, published: value, draft: null, version: 1, updatedAt: now, updatedBy: null, publishedAt: now });
    log(`content   ${key}`);
  };

  const home = structuredClone(DEFAULT_CONTENT.home);
  home.hero.image = await seedImage("hero-main");
  const sectionImages: Record<string, string> = { custom: "hero-custom", small_chops: "chops-platter", drinks: "drink-chapman", story: "story-kitchen", catering: "hero-catering" };
  for (const section of home.sections) {
    const slug = sectionImages[section.key];
    if (slug) section.image = await seedImage(slug);
    if (section.key === "signature") {
      section.productIds = ["Red velvet celebration cake", "Chocolate drip cake", "Vanilla bean floral cake", "Berry naked cake"].map((name) => productIds.get(name)?.id).filter((id): id is string => Boolean(id));
    }
  }
  await put("home", home);
  await put("about", { ...DEFAULT_CONTENT.about, image: await seedImage("story-kitchen"), secondaryImage: await seedImage("story-ingredients") });
  await put("collection:cakes", { ...DEFAULT_CONTENT["collection:cakes"], image: await seedImage("cake-berry-naked") });
  await put("collection:small-chops", { ...DEFAULT_CONTENT["collection:small-chops"], image: await seedImage("chops-platter-2") });
  await put("collection:drinks", { ...DEFAULT_CONTENT["collection:drinks"], image: await seedImage("drink-bottled-juices") });
  for (const key of ["announcement", "footer", "policy:privacy", "policy:terms", "policy:delivery", "policy:refunds"] as const) await put(key, DEFAULT_CONTENT[key]);

  const faqs = await col("faqs");
  if ((await faqs.countDocuments()) === 0) {
    const positions = new Map<string, number>();
    await faqs.insertMany(
      DEFAULT_FAQS.map((faq) => {
        const position = positions.get(faq.group) ?? 0;
        positions.set(faq.group, position + 1);
        return { _id: newId(), ...faq, position, isPublished: true, createdAt: now, updatedAt: now };
      }),
    );
    log(`faqs      ${DEFAULT_FAQS.length}`);
  }

  // Sample testimonials say plainly that they are placeholders. They are hidden in production.
  const testimonials = await col("testimonials");
  if ((await testimonials.countDocuments()) === 0) {
    const samples = [
      { quote: "This is where a customer's words about their cake will appear. Add real testimonials from the dashboard under Content.", authorDetail: "Occasion, e.g. 30th birthday" },
      { quote: "A second sample testimonial, shown so you can see how the section looks with more than one. Replace it with a real one.", authorDetail: "Occasion, e.g. wedding" },
      { quote: "A third sample. Testimonials marked as samples are never shown on the live site.", authorDetail: "Occasion, e.g. corporate event" },
    ];
    await testimonials.insertMany(samples.map((sample, position) => ({ _id: newId(), ...sample, authorName: "Customer name", rating: 5, image: null, position, isPublished: true, isSample: true, createdAt: now, updatedAt: now })));
    log("testimonials  3 (samples)");
  }

  const gallery = await col("gallery");
  if ((await gallery.countDocuments()) === 0) {
    const docs = [];
    for (const [position, item] of SEED_GALLERY.entries()) {
      docs.push({ _id: newId(), image: await seedImage(item.slug), caption: item.caption, tag: item.tag, position, isPublished: true, isSample: true, createdAt: now, updatedAt: now });
    }
    await gallery.insertMany(docs);
    log(`gallery   ${docs.length} (samples)`);
  }

  const inventory = await col("inventoryItems");
  if ((await inventory.countDocuments()) === 0) {
    await inventory.insertMany(SEED_INVENTORY.map((item) => ({ _id: newId(), ...item, note: "Sample item", isActive: true, createdAt: now, updatedAt: now })));
    log(`inventory ${SEED_INVENTORY.length} (samples)`);
  }
}

async function seedPromotions() {
  console.log("Promotions");
  if ((await prisma.coupon.count()) > 0) return;
  await prisma.coupon.createMany({
    data: [
      { code: "WELCOME10", description: "10% off your first order", campaign: "Sample", type: "PERCENT", value: 10, maxDiscount: 500000, minSubtotal: 1000000, perCustomerLimit: 1, isActive: true },
      { code: "FREEDELIVERY", description: "Free delivery on orders over ₦30,000", campaign: "Sample", type: "FREE_DELIVERY", value: 0, minSubtotal: 3000000, isActive: true },
    ],
  });
  log("coupons   WELCOME10, FREEDELIVERY (samples)");
}

async function seedAccounts() {
  if (env.isProduction) {
    console.log("Accounts\n  skipped: demo accounts are never created in production. Use `pnpm admin:create`.");
    return;
  }
  console.log("Accounts (development only)");
  const accounts = [
    { name: "Jhoko Admin", email: "admin@jhokocakes.test", role: "admin" as const },
    { name: "Mara Manager", email: "manager@jhokocakes.test", role: "manager" as const },
    { name: "Kitchen Staff", email: "staff@jhokocakes.test", role: "staff" as const },
    { name: "Ada Customer", email: "customer@jhokocakes.test", role: "customer" as const },
  ];
  for (const account of accounts) {
    const result = await ensureAccount({ ...account, password: DEMO_PASSWORD, emailVerified: true });
    log(`${result.created ? "created" : "exists "}  ${account.email}  (${account.role})`);
  }
  log(`password for all demo accounts: ${DEMO_PASSWORD}`);
}

async function removeSamples() {
  console.log("Removing everything still marked as a sample");
  for (const name of ["products", "deliveryZones", "pickupLocations", "testimonials", "gallery"] as const) {
    const result = await (await col(name)).deleteMany({ isSample: true } as never);
    log(`${name}: ${result.deletedCount}`);
  }
  const inventory = await (await col("inventoryItems")).deleteMany({ note: "Sample item" });
  log(`inventoryItems: ${inventory.deletedCount}`);
  const coupons = await prisma.coupon.deleteMany({ where: { campaign: "Sample", usedCount: 0 } });
  log(`coupons: ${coupons.count}`);
}

export default async function main(args: string[]) {
  const db = await mongoDb();
  console.log(`Seeding MongoDB "${db.databaseName}" and PostgreSQL\n`);
  await syncMongo(db, () => undefined);

  if (args.includes("--remove-samples")) {
    await removeSamples();
  } else {
    const productIds = await seedCatalogue();
    await seedDelivery();
    await seedContent(productIds);
    await seedPromotions();
    await seedAccounts();
  }

  await closeMongo();
  await prisma.$disconnect();
  console.log("\nDone.");
}
