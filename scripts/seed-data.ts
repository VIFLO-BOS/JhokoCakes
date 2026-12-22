import type { OptionGroup, ProductInput, Variant } from "@/modules/catalog/types";

/**
 * The SAMPLE catalogue. Every product here is created with `isSample: true` so staff can find
 * and replace it. Names, prices and descriptions are plausible placeholders, not Jhoko Cakes's
 * real menu.
 */

const naira = (amount: number) => amount * 100;

let counter = 0;
const id = (prefix: string) => `${prefix}${(counter += 1).toString(36)}`;

function variant(label: string, price: number, attributes: Variant["attributes"] = {}, extra: Partial<Variant> = {}): Variant {
  return { id: id("v"), label, sku: "", price: naira(price), attributes, stock: 0, isDefault: false, isActive: true, ...extra };
}

function choices(list: [label: string, add?: number, swatch?: string][], defaultIndex: number | null = 0): OptionGroup["choices"] {
  return list.map(([label, add = 0, swatch], index) => ({ id: id("c"), label, priceMode: "flat" as const, priceDelta: naira(add), swatch, isDefault: index === defaultIndex, isActive: true }));
}

function group(key: string, label: string, kind: OptionGroup["kind"], extra: Partial<OptionGroup> = {}): OptionGroup {
  return { id: id("g"), key, label, helpText: "", kind, required: false, priceDelta: 0, appliesToVariantIds: [], choices: [], ...extra };
}

// ── Reusable option groups (also saved as templates) ────────────────────────

export const cakeFlavour = () =>
  group("flavour", "Flavour", "single", {
    required: true,
    choices: choices([["Vanilla bean"], ["Rich chocolate"], ["Red velvet", 1500], ["Lemon zest"], ["Coconut", 1000]]),
  });

export const cakeFilling = () =>
  group("filling", "Filling", "single", {
    helpText: "Spread between the layers.",
    choices: choices([["Classic buttercream"], ["Cream cheese", 1500], ["Chocolate ganache", 2000], ["Strawberry compote", 2000]]),
  });

export const cakeFinish = () =>
  group("finish", "Finish", "single", {
    required: true,
    choices: choices([["Smooth buttercream"], ["Whipped cream"], ["Fondant", 5000]]),
  });

export const cakeColours = () =>
  group("colours", "Colour theme", "colour", {
    helpText: "Choose up to two.",
    max: 2,
    choices: choices(
      [
        ["Ivory", 0, "#F5EFE6"],
        ["Blush", 0, "#EAD8D0"],
        ["Champagne gold", 0, "#D6BD92"],
        ["Sage", 0, "#A8B5A0"],
        ["Sky", 0, "#A9C4D6"],
        ["Cocoa", 0, "#755344"],
      ],
      null,
    ),
  });

export const cakeMessage = () => group("message", "Message on the cake", "text", { helpText: "Piped by hand. Up to 40 characters.", maxLength: 40 });

export const cakeExtras = () =>
  group("extras", "Finishing touches", "multi", {
    choices: choices(
      [
        ["Number candles", 1000],
        ["Sparkler candle", 1500],
        ["Acrylic cake topper", 3500],
      ],
      null,
    ),
  });

export const referenceImages = () => group("reference", "Reference photos", "image", { helpText: "Share a photo of a look you like.", max: 3 });

const cakeOptions = () => [cakeFlavour(), cakeFilling(), cakeFinish(), cakeColours(), cakeMessage(), cakeExtras(), referenceImages()];

const cakeSizes = (six: number, eight: number, ten: number): Variant[] => [
  variant("6 inch", six, { sizeInches: 6, servings: 10 }),
  variant("8 inch", eight, { sizeInches: 8, servings: 20 }, { isDefault: true }),
  variant("10 inch", ten, { sizeInches: 10, servings: 30 }),
];

const CAKE_ALLERGENS = ["Wheat (gluten)", "Eggs", "Milk"];
const CAKE_STORAGE = "Keep cool and out of direct sunlight. Refrigerate if not serving within a few hours, and bring to room temperature before slicing.";

type SeedProduct = Omit<ProductInput, "categoryId" | "images"> & {
  category: "cakes" | "small-chops" | "drinks";
  /** Slugs from seed-assets/manifest.json, in display order. */
  imageSlugs: string[];
};

const base = { slug: "", relatedProductIds: [], boughtTogetherIds: [], seoTitle: "", seoDescription: "", dietaryTags: [] as string[], quoteOnly: false };
const noBadges = { bestseller: false, isNew: false, featured: false, limited: false };
const madeToOrder = (leadTimeHours: number, extra: Partial<ProductInput["availability"]> = {}): ProductInput["availability"] => ({
  mode: "made_to_order",
  lowStockThreshold: 5,
  leadTimeHours,
  sameDayEligible: false,
  minQty: 1,
  maxQty: 10,
  qtyStep: 1,
  availableFrom: null,
  availableUntil: null,
  ...extra,
});
const stocked = (extra: Partial<ProductInput["availability"]> = {}): ProductInput["availability"] => ({
  mode: "stocked",
  lowStockThreshold: 6,
  leadTimeHours: 3,
  sameDayEligible: true,
  minQty: 1,
  maxQty: 48,
  qtyStep: 1,
  availableFrom: null,
  availableUntil: null,
  ...extra,
});
const anyFulfilment = { pickup: true, delivery: true, excludedZoneIds: [] as string[] };

export const SEED_PRODUCTS: SeedProduct[] = [
  // ───────────── Cakes ─────────────
  {
    ...base,
    category: "cakes",
    name: "Red velvet celebration cake",
    tagline: "Four layers with cream cheese frosting",
    shortDescription: "Red velvet sponge with a little cocoa, layered with cream cheese frosting.",
    description:
      "Four layers of red velvet sponge with a little cocoa, filled and covered with cream cheese frosting.\n\nBaked to order and decorated on the morning it leaves our kitchen. Choose your size, filling and finish, and add a message piped by hand.",
    type: "cake",
    imageSlugs: ["cake-red-velvet", "cake-red-velvet-2"],
    variants: cakeSizes(24000, 34000, 48000),
    optionGroups: cakeOptions(),
    badges: { ...noBadges, bestseller: true, featured: true },
    availability: madeToOrder(48),
    fulfilment: anyFulfilment,
    ingredients: ["Flour", "Butter", "Sugar", "Eggs", "Buttermilk", "Cocoa", "Cream cheese", "Vanilla"],
    allergens: CAKE_ALLERGENS,
    storageNote: CAKE_STORAGE,
    tags: ["red velvet", "birthday", "celebration", "cream cheese"],
  },
  {
    ...base,
    category: "cakes",
    name: "Chocolate drip cake",
    tagline: "Chocolate sponge with a dark chocolate drip",
    shortDescription: "Dark chocolate sponge with chocolate ganache and a chocolate drip.",
    description:
      "Chocolate sponge layered with chocolate buttercream, finished with a dark chocolate drip and chocolates on top.\n\nA rich cake that is not heavy.",
    type: "cake",
    imageSlugs: ["cake-chocolate-drip", "cake-chocolate-drip-2"],
    variants: cakeSizes(25000, 36000, 50000),
    optionGroups: cakeOptions(),
    badges: { ...noBadges, bestseller: true, featured: true },
    availability: madeToOrder(48),
    fulfilment: anyFulfilment,
    ingredients: ["Flour", "Butter", "Sugar", "Eggs", "Dark chocolate", "Cocoa", "Cream"],
    allergens: [...CAKE_ALLERGENS, "Soy (in chocolate)"],
    storageNote: CAKE_STORAGE,
    tags: ["chocolate", "birthday", "drip cake"],
  },
  {
    ...base,
    category: "cakes",
    name: "Vanilla bean floral cake",
    tagline: "Vanilla sponge with fresh flowers",
    shortDescription: "Vanilla bean sponge in smooth buttercream, decorated with fresh flowers.",
    description:
      "Light vanilla bean sponge with smooth buttercream, finished with seasonal flowers arranged by hand.\n\nSuits bridal showers, anniversaries and small weddings. Flowers vary with the season. Tell us your colours and we will match them as closely as we can.",
    type: "cake",
    imageSlugs: ["cake-vanilla-floral", "cake-vanilla-floral-2"],
    variants: cakeSizes(26000, 38000, 54000),
    optionGroups: cakeOptions(),
    badges: { ...noBadges, featured: true },
    availability: madeToOrder(72),
    fulfilment: anyFulfilment,
    ingredients: ["Flour", "Butter", "Sugar", "Eggs", "Milk", "Vanilla bean", "Fresh flowers (decoration, not edible)"],
    allergens: CAKE_ALLERGENS,
    storageNote: `${CAKE_STORAGE} Remove flowers before serving.`,
    tags: ["vanilla", "floral", "anniversary", "bridal shower"],
  },
  {
    ...base,
    category: "cakes",
    name: "Lemon zest cake",
    tagline: "Lemon sponge with lemon curd",
    shortDescription: "Lemon sponge with lemon curd and a light buttercream.",
    description: "Lemon sponge brushed with lemon syrup, layered with curd and finished in a light buttercream. A light cake to serve after a heavy meal.",
    type: "cake",
    imageSlugs: ["cake-lemon"],
    variants: cakeSizes(22000, 32000, 45000),
    optionGroups: [cakeFilling(), cakeFinish(), cakeMessage(), cakeExtras()],
    badges: { ...noBadges, isNew: true },
    availability: madeToOrder(48),
    fulfilment: anyFulfilment,
    ingredients: ["Flour", "Butter", "Sugar", "Eggs", "Lemons", "Milk"],
    allergens: CAKE_ALLERGENS,
    storageNote: CAKE_STORAGE,
    tags: ["lemon", "citrus", "light"],
  },
  {
    ...base,
    category: "cakes",
    name: "Classic carrot cake",
    tagline: "Carrot, walnuts and cream cheese frosting",
    shortDescription: "Carrot sponge with cinnamon, toasted walnuts and cream cheese frosting.",
    description: "Freshly grated carrots, warm spices and toasted walnuts in a moist sponge, layered with cream cheese frosting.",
    type: "cake",
    imageSlugs: ["cake-carrot"],
    variants: cakeSizes(23000, 33000, 46000),
    optionGroups: [cakeMessage(), cakeExtras()],
    badges: noBadges,
    availability: madeToOrder(48),
    fulfilment: anyFulfilment,
    ingredients: ["Flour", "Carrots", "Sugar", "Eggs", "Vegetable oil", "Walnuts", "Cinnamon", "Cream cheese"],
    allergens: [...CAKE_ALLERGENS, "Tree nuts (walnuts)"],
    storageNote: CAKE_STORAGE,
    tags: ["carrot", "spiced", "nuts"],
  },
  {
    ...base,
    category: "cakes",
    name: "Birthday sprinkle cake",
    tagline: "Vanilla sponge with sprinkles",
    shortDescription: "Vanilla sponge in buttercream, finished with a band of sprinkles.",
    description: "Soft vanilla sponge in buttercream, finished with a band of sprinkles. Add number candles and a message for the birthday.",
    type: "cake",
    imageSlugs: ["cake-birthday"],
    variants: cakeSizes(21000, 30000, 43000),
    optionGroups: [cakeFlavour(), cakeColours(), cakeMessage(), cakeExtras()],
    badges: { ...noBadges, bestseller: true },
    availability: madeToOrder(36),
    fulfilment: anyFulfilment,
    ingredients: ["Flour", "Butter", "Sugar", "Eggs", "Milk", "Vanilla", "Sprinkles"],
    allergens: CAKE_ALLERGENS,
    storageNote: CAKE_STORAGE,
    tags: ["birthday", "kids", "sprinkles"],
  },
  {
    ...base,
    category: "cakes",
    name: "Berry naked cake",
    tagline: "Lightly frosted, topped with fresh berries",
    shortDescription: "Lightly frosted vanilla layers topped with fresh berries.",
    description: "Vanilla sponge layers with whipped cream and berry compote, left lightly frosted so the layers show, and topped with fresh berries.\n\nBest eaten on the day it is delivered.",
    type: "cake",
    imageSlugs: ["cake-berry-naked"],
    variants: cakeSizes(27000, 39000, 55000),
    optionGroups: [cakeMessage(), cakeExtras()],
    badges: { ...noBadges, featured: true, limited: true },
    availability: madeToOrder(48),
    fulfilment: anyFulfilment,
    ingredients: ["Flour", "Butter", "Sugar", "Eggs", "Cream", "Mixed berries"],
    allergens: CAKE_ALLERGENS,
    storageNote: "Keep refrigerated and serve within 24 hours.",
    tags: ["berries", "naked cake", "fresh fruit"],
  },
  {
    ...base,
    category: "cakes",
    name: "Baked vanilla cheesecake",
    tagline: "Baked cheesecake on a biscuit base",
    shortDescription: "Slow-baked vanilla cheesecake on a crisp biscuit base.",
    description: "A dense, creamy baked cheesecake with real vanilla on a buttery biscuit base. Choose a topping or have it plain.",
    type: "cake",
    imageSlugs: ["cake-cheesecake"],
    variants: [variant("7 inch", 28000, { sizeInches: 7, servings: 8 }, { isDefault: true }), variant("9 inch", 40000, { sizeInches: 9, servings: 14 })],
    optionGroups: [
      group("topping", "Topping", "single", {
        choices: choices([["Classic (no topping)"], ["Strawberry compote", 2500], ["Salted caramel", 2500], ["Mixed berries", 3500]]),
      }),
    ],
    badges: noBadges,
    availability: madeToOrder(48),
    fulfilment: anyFulfilment,
    ingredients: ["Cream cheese", "Cream", "Eggs", "Sugar", "Biscuit", "Butter", "Vanilla"],
    allergens: CAKE_ALLERGENS,
    storageNote: "Keep refrigerated. Best within three days.",
    tags: ["cheesecake", "dessert"],
  },
  {
    ...base,
    category: "cakes",
    name: "Buttercream cupcakes",
    tagline: "Boxes of 6, 12 or 24",
    shortDescription: "Freshly baked cupcakes with swirled buttercream, sold by the box.",
    description: "Soft cupcakes topped with swirled buttercream. Choose one flavour per box, or ask for our assorted box.",
    type: "cake",
    imageSlugs: ["cake-cupcakes", "cake-cupcakes-2"],
    variants: [variant("Box of 6", 9500, { pieces: 6 }, { isDefault: true }), variant("Box of 12", 18000, { pieces: 12 }), variant("Box of 24", 34000, { pieces: 24 })],
    optionGroups: [
      group("flavour", "Flavour", "single", { required: true, choices: choices([["Assorted"], ["Vanilla bean"], ["Rich chocolate"], ["Red velvet", 500]]) }),
      cakeColours(),
    ],
    badges: { ...noBadges, isNew: true },
    availability: madeToOrder(24, { maxQty: 20 }),
    fulfilment: anyFulfilment,
    ingredients: ["Flour", "Butter", "Sugar", "Eggs", "Milk", "Vanilla", "Cocoa"],
    allergens: CAKE_ALLERGENS,
    storageNote: "Keep in the box at cool room temperature. Best within two days.",
    tags: ["cupcakes", "party", "gift"],
  },
  {
    ...base,
    category: "cakes",
    name: "Tiered wedding cake",
    tagline: "Priced by quotation",
    shortDescription: "Two tiers or more, designed with you and priced by quotation.",
    description:
      "Every wedding cake is designed for the couple. Tell us your date, guest count, flavours and the look you want, and share any photos you like. We will reply with a quotation and adjust the design with you.\n\nThe price shown is a typical starting point for a two-tier cake. Your quotation depends on size, flavours and decoration.",
    type: "cake",
    imageSlugs: ["cake-wedding-tiered", "cake-wedding-tiered-2"],
    variants: [variant("Two tiers", 120000, { tiers: 2, servings: 60 }, { isDefault: true }), variant("Three tiers", 195000, { tiers: 3, servings: 110 })],
    optionGroups: [],
    badges: { ...noBadges, featured: true },
    availability: madeToOrder(24 * 14),
    fulfilment: anyFulfilment,
    ingredients: [],
    allergens: CAKE_ALLERGENS,
    storageNote: "",
    quoteOnly: true,
    tags: ["wedding", "tiered", "custom"],
  },

  // ───────────── Small chops ─────────────
  {
    ...base,
    category: "small-chops",
    name: "Crispy spring rolls",
    tagline: "Rolled by hand, fried on the day",
    shortDescription: "Hand-rolled vegetable spring rolls, fried until golden and crisp.",
    description: "Thin pastry filled with seasoned cabbage, carrot and green pepper, rolled by hand and fried on the day of your event. Served with sweet chilli dip.",
    type: "small_chops",
    imageSlugs: ["chops-spring-rolls"],
    variants: [variant("Pack of 20", 8000, { pieces: 20 }, { isDefault: true }), variant("Pack of 50", 19000, { pieces: 50 }), variant("Pack of 100", 36000, { pieces: 100 })],
    optionGroups: [group("filling", "Filling", "single", { required: true, choices: choices([["Vegetable"], ["Chicken", 1500], ["Beef", 1500]]) })],
    badges: { ...noBadges, bestseller: true },
    availability: madeToOrder(24, { maxQty: 20 }),
    fulfilment: anyFulfilment,
    ingredients: ["Wheat pastry", "Cabbage", "Carrot", "Green pepper", "Onion", "Seasoning", "Vegetable oil"],
    allergens: ["Wheat (gluten)", "Soy"],
    storageNote: "Best served warm on the day. Reheat in a hot oven for a few minutes to restore the crunch.",
    tags: ["spring rolls", "finger food", "party"],
  },
  {
    ...base,
    category: "small-chops",
    name: "Beef samosas",
    tagline: "Crisp pastry with spiced minced beef",
    shortDescription: "Triangles of crisp pastry filled with spiced minced beef.",
    description: "Minced beef cooked with onion, curry and a little heat, folded into crisp pastry triangles and fried on the day.",
    type: "small_chops",
    imageSlugs: ["chops-samosas"],
    variants: [variant("Pack of 20", 8500, { pieces: 20 }, { isDefault: true }), variant("Pack of 50", 20000, { pieces: 50 }), variant("Pack of 100", 38000, { pieces: 100 })],
    optionGroups: [group("heat", "Spice level", "single", { required: true, choices: choices([["Mild"], ["Medium"], ["Hot"]], 1) })],
    badges: noBadges,
    availability: madeToOrder(24, { maxQty: 20 }),
    fulfilment: anyFulfilment,
    ingredients: ["Wheat pastry", "Minced beef", "Onion", "Curry", "Chilli", "Seasoning", "Vegetable oil"],
    allergens: ["Wheat (gluten)"],
    storageNote: "Best served warm on the day.",
    tags: ["samosa", "finger food", "party"],
  },
  {
    ...base,
    category: "small-chops",
    name: "Puff-puff",
    tagline: "Fried in small batches",
    shortDescription: "Soft fried dough balls, lightly sweet, with an airy middle.",
    description: "Our puff-puff is mixed fresh, rested, and fried in small batches until golden. Lightly sweet with a soft, airy middle.",
    type: "small_chops",
    imageSlugs: ["chops-puff-puff"],
    variants: [variant("Pack of 30", 4500, { pieces: 30 }, { isDefault: true }), variant("Pack of 100", 13000, { pieces: 100 }), variant("Pack of 250", 30000, { pieces: 250 })],
    optionGroups: [group("dusting", "Dusting", "single", { choices: choices([["Plain"], ["Cinnamon sugar", 500], ["Icing sugar", 500]]) })],
    badges: { ...noBadges, bestseller: true },
    availability: madeToOrder(24, { maxQty: 20 }),
    fulfilment: anyFulfilment,
    ingredients: ["Flour", "Sugar", "Yeast", "Nutmeg", "Vegetable oil"],
    allergens: ["Wheat (gluten)"],
    storageNote: "Best eaten warm on the day.",
    tags: ["puff puff", "party", "sweet"],
  },
  {
    ...base,
    category: "small-chops",
    name: "Mini meat pies",
    tagline: "Beef, potato and carrot in buttery pastry",
    shortDescription: "Flaky pastry filled with seasoned minced beef, potato and carrot.",
    description: "Short, buttery pastry around a filling of minced beef, potato and carrot, baked until golden. Sized for two bites.",
    type: "small_chops",
    imageSlugs: ["chops-meat-pies"],
    variants: [variant("Box of 12", 9000, { pieces: 12 }, { isDefault: true }), variant("Box of 24", 17000, { pieces: 24 }), variant("Box of 50", 34000, { pieces: 50 })],
    optionGroups: [],
    badges: noBadges,
    availability: madeToOrder(24, { maxQty: 20 }),
    fulfilment: anyFulfilment,
    ingredients: ["Flour", "Butter", "Minced beef", "Potato", "Carrot", "Onion", "Eggs", "Seasoning"],
    allergens: ["Wheat (gluten)", "Milk", "Eggs"],
    storageNote: "Serve warm. Keeps for a day at cool room temperature or three days refrigerated.",
    tags: ["meat pie", "pastry", "party"],
  },
  {
    ...base,
    category: "small-chops",
    name: "Grilled chicken skewers",
    tagline: "Marinated overnight, then grilled",
    shortDescription: "Marinated chicken, peppers and onion, grilled on skewers.",
    description: "Chicken marinated overnight in our house spice blend, threaded with peppers and onion, and grilled until lightly charred.",
    type: "small_chops",
    imageSlugs: ["chops-skewers"],
    variants: [variant("10 skewers", 12000, { pieces: 10 }, { isDefault: true }), variant("25 skewers", 28000, { pieces: 25 }), variant("50 skewers", 54000, { pieces: 50 })],
    optionGroups: [group("heat", "Spice level", "single", { required: true, choices: choices([["Mild"], ["Medium"], ["Hot"]], 1) })],
    badges: { ...noBadges, isNew: true },
    availability: madeToOrder(24, { maxQty: 10 }),
    fulfilment: anyFulfilment,
    ingredients: ["Chicken", "Bell peppers", "Onion", "Spice blend", "Vegetable oil"],
    allergens: [],
    storageNote: "Serve warm on the day.",
    tags: ["chicken", "grill", "protein"],
  },
  {
    ...base,
    category: "small-chops",
    name: "Celebration small chops platter",
    tagline: "Spring rolls, samosas, puff-puff and meat pies",
    shortDescription: "A mixed platter of our small chops, sized by guest count.",
    description:
      "Spring rolls, samosas, puff-puff and mini meat pies arranged on a platter, sized for the number of guests you are expecting. Add peppered gizzard or grilled chicken skewers if you want more.\n\nFor very large events, send us a custom order request and we will put together a package for you.",
    type: "small_chops",
    imageSlugs: ["chops-platter", "chops-platter-2"],
    variants: [
      variant("Serves 10", 28000, { guests: 10, pieces: 60, trayCount: 1 }, { isDefault: true }),
      variant("Serves 20", 52000, { guests: 20, pieces: 120, trayCount: 2 }),
      variant("Serves 40", 98000, { guests: 40, pieces: 240, trayCount: 4 }),
    ],
    optionGroups: [
      group("addons", "Add to your platter", "multi", {
        choices: choices(
          [
            ["Peppered gizzard", 9000],
            ["Grilled chicken skewers", 12000],
            ["Extra dips", 2000],
          ],
          null,
        ),
      }),
      group("guests", "Number of guests", "number", { helpText: "Helps us portion and pack your order.", min: 1, max: 2000 }),
      group("notes", "Serving notes", "text", { helpText: "Anything we should know: dietary needs, serving time.", maxLength: 200 }),
    ],
    badges: { ...noBadges, featured: true, bestseller: true },
    availability: madeToOrder(36, { maxQty: 10 }),
    fulfilment: anyFulfilment,
    ingredients: ["See individual items"],
    allergens: ["Wheat (gluten)", "Milk", "Eggs", "Soy"],
    storageNote: "Best served on the day.",
    tags: ["platter", "party", "event", "catering"],
  },

  // ───────────── Drinks ─────────────
  {
    ...base,
    category: "drinks",
    name: "Zobo hibiscus drink",
    tagline: "Hibiscus with ginger, pineapple and cloves",
    shortDescription: "Hibiscus petals steeped with ginger, pineapple and cloves, served chilled.",
    description: "Dried hibiscus steeped slowly with fresh ginger, pineapple and warm spices, lightly sweetened and bottled cold.",
    type: "drink",
    imageSlugs: ["drink-hibiscus"],
    variants: [
      variant("500 ml bottle", 1800, { volumeMl: 500 }, { isDefault: true, stock: 48 }),
      variant("1 litre bottle", 3200, { volumeMl: 1000 }, { stock: 24 }),
      variant("Party pack (12 × 500 ml)", 20000, { volumeMl: 500, packSize: 12 }, { stock: 8 }),
    ],
    optionGroups: [group("sweetness", "Sweetness", "single", { required: true, choices: choices([["Lightly sweetened"], ["Unsweetened"], ["Sweet"]]) })],
    badges: { ...noBadges, bestseller: true },
    availability: stocked(),
    fulfilment: anyFulfilment,
    ingredients: ["Hibiscus petals", "Water", "Ginger", "Pineapple", "Cloves", "Sugar"],
    allergens: [],
    dietaryTags: ["Vegan", "No artificial colours"],
    storageNote: "Keep refrigerated. Best within five days of delivery. Shake before serving.",
    tags: ["zobo", "hibiscus", "non-alcoholic"],
  },
  {
    ...base,
    category: "drinks",
    name: "Classic chapman",
    tagline: "Citrus, blackcurrant and bitters",
    shortDescription: "A sparkling citrus punch with a dash of bitters.",
    description: "Citrus sodas, a splash of blackcurrant, aromatic bitters and plenty of fizz. Serve over ice with slices of cucumber and orange.",
    type: "drink",
    imageSlugs: ["drink-chapman"],
    variants: [variant("500 ml bottle", 2200, { volumeMl: 500 }, { isDefault: true, stock: 36 }), variant("1 litre bottle", 4000, { volumeMl: 1000 }, { stock: 18 })],
    optionGroups: [],
    badges: { ...noBadges, featured: true },
    availability: stocked(),
    fulfilment: anyFulfilment,
    ingredients: ["Citrus sodas", "Blackcurrant cordial", "Aromatic bitters", "Lemon", "Grenadine"],
    allergens: [],
    storageNote: "Keep refrigerated and serve very cold.",
    tags: ["chapman", "mocktail", "party"],
  },
  {
    ...base,
    category: "drinks",
    name: "Pineapple and ginger juice",
    tagline: "Pineapple and ginger, nothing added",
    shortDescription: "Fresh-pressed pineapple juice with ginger.",
    description: "Ripe pineapples pressed fresh and blended with ginger. Nothing added.",
    type: "drink",
    imageSlugs: ["drink-pineapple-ginger"],
    variants: [variant("500 ml bottle", 2000, { volumeMl: 500 }, { isDefault: true, stock: 30 }), variant("1 litre bottle", 3600, { volumeMl: 1000 }, { stock: 12 })],
    optionGroups: [],
    badges: noBadges,
    availability: stocked(),
    fulfilment: anyFulfilment,
    ingredients: ["Pineapple", "Ginger"],
    allergens: [],
    dietaryTags: ["Vegan", "No added sugar"],
    storageNote: "Keep refrigerated. Best within three days. Natural separation is normal: shake well.",
    tags: ["pineapple", "ginger", "fresh juice"],
  },
  {
    ...base,
    category: "drinks",
    name: "Tigernut milk",
    tagline: "Made with dates and coconut, dairy-free",
    shortDescription: "Tigernuts blended with dates and coconut into a smooth, dairy-free milk.",
    description: "Soaked tigernuts blended with dates and a little coconut, then strained until smooth. Naturally sweet and dairy-free.",
    type: "drink",
    imageSlugs: ["drink-tigernut"],
    variants: [variant("500 ml bottle", 2500, { volumeMl: 500 }, { isDefault: true, stock: 5 }), variant("1 litre bottle", 4600, { volumeMl: 1000 }, { stock: 0 })],
    optionGroups: [],
    badges: { ...noBadges, limited: true },
    availability: stocked({ lowStockThreshold: 6 }),
    fulfilment: anyFulfilment,
    ingredients: ["Tigernuts", "Dates", "Coconut", "Water"],
    allergens: [],
    dietaryTags: ["Vegan", "Dairy-free"],
    storageNote: "Keep refrigerated and drink within three days.",
    tags: ["tigernut", "kunu aya", "dairy-free"],
  },
  {
    ...base,
    category: "drinks",
    name: "Mango smoothie",
    tagline: "Mango, yoghurt and lime",
    shortDescription: "Ripe mango blended with yoghurt and a squeeze of lime.",
    description: "Blended to order from ripe mango, natural yoghurt and lime. Thick enough for a spoon.",
    type: "drink",
    imageSlugs: ["drink-mango-smoothie"],
    variants: [variant("350 ml cup", 2800, { volumeMl: 350 }, { isDefault: true }), variant("500 ml cup", 3800, { volumeMl: 500 })],
    optionGroups: [group("base", "Base", "single", { required: true, choices: choices([["Natural yoghurt"], ["Coconut milk (dairy-free)", 300]]) })],
    badges: { ...noBadges, isNew: true },
    availability: madeToOrder(3, { sameDayEligible: true, maxQty: 20 }),
    fulfilment: { pickup: true, delivery: true, excludedZoneIds: [] },
    ingredients: ["Mango", "Yoghurt", "Lime", "Honey"],
    allergens: ["Milk"],
    storageNote: "Made to drink straight away.",
    tags: ["smoothie", "mango", "fresh"],
  },
  {
    ...base,
    category: "drinks",
    name: "Cold-pressed green trio",
    tagline: "Three 330 ml bottles",
    shortDescription: "A set of three cold-pressed green juices.",
    description: "Three bottles of our cold-pressed green blend: cucumber, apple, spinach, ginger and lemon. Pressed in small batches.",
    type: "drink",
    imageSlugs: ["drink-bottled-juices"],
    variants: [variant("Set of 3 (330 ml each)", 7500, { volumeMl: 330, packSize: 3 }, { isDefault: true, stock: 14 })],
    optionGroups: [],
    badges: noBadges,
    availability: stocked({ maxQty: 10 }),
    fulfilment: anyFulfilment,
    ingredients: ["Cucumber", "Apple", "Spinach", "Ginger", "Lemon"],
    allergens: [],
    dietaryTags: ["Vegan", "No added sugar"],
    storageNote: "Keep refrigerated and drink within three days.",
    tags: ["cold-pressed", "green juice", "healthy"],
  },
];

/** Vertical focus for portrait photos, so square crops keep the subject (0 = top, 100 = bottom). */
export const IMAGE_FOCUS: Record<string, number> = {
  "cake-red-velvet": 68,
  "cake-chocolate-drip": 32,
  "cake-vanilla-floral": 45,
  "cake-vanilla-floral-2": 28,
  "cake-wedding-tiered": 45,
  "cake-wedding-tiered-2": 45,
  "cake-lemon": 50,
  "cake-carrot": 50,
  "cake-birthday": 66,
  "cake-cheesecake": 55,
  "chops-puff-puff": 50,
  "drink-hibiscus": 55,
  "drink-chapman": 55,
  "drink-pineapple-ginger": 38,
  "drink-tigernut": 55,
  "drink-mango-smoothie": 55,
  "story-slice": 55,
  "gallery-wedding-table": 45,
};

export const SEED_CATEGORIES = [
  { slug: "cakes", name: "Cakes", description: "Baked to order in several sizes.", defaultProductType: "cake" as const, glyph: "cake" as const, imageSlug: "cake-vanilla-floral" },
  { slug: "small-chops", name: "Small chops", description: "Platters and packs, made on the day.", defaultProductType: "small_chops" as const, glyph: "chops" as const, imageSlug: "chops-platter" },
  { slug: "drinks", name: "Drinks", description: "Zobo, chapman and juices, bottled cold.", defaultProductType: "drink" as const, glyph: "drink" as const, imageSlug: "drink-chapman" },
];

export const SEED_ZONES = [
  { name: "Within town", areas: ["Sample area: replace with the neighbourhoods you cover"], fee: naira(2000), minOrder: naira(5000), freeDeliveryAbove: naira(100000), sameDayAllowed: true, extraLeadTimeHours: 0 },
  { name: "Outskirts", areas: ["Sample area: replace with the neighbourhoods you cover"], fee: naira(3500), minOrder: naira(10000), freeDeliveryAbove: null, sameDayAllowed: true, extraLeadTimeHours: 0 },
  { name: "Neighbouring towns", areas: ["Sample area: replace with the towns you cover"], fee: naira(6000), minOrder: naira(20000), freeDeliveryAbove: null, sameDayAllowed: false, extraLeadTimeHours: 4 },
];

export const SEED_SLOTS = {
  DELIVERY: [
    [10 * 60, 13 * 60],
    [13 * 60, 16 * 60],
    [16 * 60, 19 * 60],
  ],
  PICKUP: [
    [9 * 60, 12 * 60],
    [12 * 60, 15 * 60],
    [15 * 60, 18 * 60],
  ],
} as const;

export const SEED_GALLERY: { slug: string; caption: string; tag: "cakes" | "weddings" | "celebrations" | "small-chops" | "drinks" | "behind-the-scenes" }[] = [
  { slug: "gallery-dessert-table", caption: "Dessert table for an outdoor party", tag: "celebrations" },
  { slug: "cake-wedding-tiered", caption: "Four-tier wedding cake with orchids", tag: "weddings" },
  { slug: "gallery-celebration", caption: "Birthday cake with candles", tag: "celebrations" },
  { slug: "gallery-macarons", caption: "Macarons for a dessert table", tag: "cakes" },
  { slug: "hero-custom", caption: "Frosting a cake in the kitchen", tag: "behind-the-scenes" },
  { slug: "gallery-wedding-table", caption: "Three-tier wedding cake with peonies", tag: "weddings" },
  { slug: "chops-platter-2", caption: "Small chops on a serving tray", tag: "small-chops" },
  { slug: "gallery-gift-box", caption: "Gift box of macarons", tag: "celebrations" },
  { slug: "story-ingredients", caption: "Eggs and flour in the kitchen", tag: "behind-the-scenes" },
  { slug: "drink-chapman", caption: "Iced chapman with lemon and mint", tag: "drinks" },
];

export const SEED_INVENTORY = [
  { name: "Cake flour", kind: "ingredient" as const, unit: "kg" as const, onHand: 42, reorderLevel: 15, costPerUnit: naira(1800), supplier: "" },
  { name: "Unsalted butter", kind: "ingredient" as const, unit: "kg" as const, onHand: 9, reorderLevel: 10, costPerUnit: naira(9500), supplier: "" },
  { name: "Granulated sugar", kind: "ingredient" as const, unit: "kg" as const, onHand: 30, reorderLevel: 10, costPerUnit: naira(2200), supplier: "" },
  { name: "Eggs", kind: "ingredient" as const, unit: "trays" as const, onHand: 12, reorderLevel: 6, costPerUnit: naira(6500), supplier: "" },
  { name: "Cream cheese", kind: "ingredient" as const, unit: "kg" as const, onHand: 4, reorderLevel: 5, costPerUnit: naira(14000), supplier: "" },
  { name: "Dark chocolate", kind: "ingredient" as const, unit: "kg" as const, onHand: 7, reorderLevel: 4, costPerUnit: naira(16000), supplier: "" },
  { name: "Cake boxes (10 inch)", kind: "packaging" as const, unit: "pieces" as const, onHand: 60, reorderLevel: 30, costPerUnit: naira(900), supplier: "" },
  { name: "Cake boards (10 inch)", kind: "packaging" as const, unit: "pieces" as const, onHand: 55, reorderLevel: 30, costPerUnit: naira(450), supplier: "" },
  { name: "500 ml bottles with caps", kind: "packaging" as const, unit: "pieces" as const, onHand: 180, reorderLevel: 100, costPerUnit: naira(180), supplier: "" },
  { name: "Frying oil", kind: "ingredient" as const, unit: "l" as const, onHand: 25, reorderLevel: 20, costPerUnit: naira(3200), supplier: "" },
];
