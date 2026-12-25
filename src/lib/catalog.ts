import products from "../../data/generated/products.generated.json";
import { compareDeals } from "@/lib/offer";
import { company, siteUrl, whatsappUrl } from "@/lib/site";

export const categories = [
  {
    slug: "frocks",
    name: "Frocks",
    shortName: "Frocks",
    description: "Easy frocks for daily shop sales.",
    intro: "Simple frocks with clear photos and ready order details.",
  },
  {
    slug: "embroidered-tops",
    name: "Embroidered Tops",
    shortName: "Embroidery",
    description: "Dressy tops with embroidery work.",
    intro: "Good for shops that need neat embroidered styles.",
  },
  {
    slug: "top-and-pant-sets",
    name: "Top and Pant Sets",
    shortName: "Sets",
    description: "Matching sets for quick retail picks.",
    intro: "Open full sets, view all colors, and order fast.",
  },
  {
    slug: "side-open-tops",
    name: "Side Open Tops",
    shortName: "Side Open",
    description: "Comfort styles with side-open cuts.",
    intro: "Popular easy-fit tops for repeat wholesale orders.",
  },
  {
    slug: "lungi-sets",
    name: "Lungi Sets",
    shortName: "Lungi Sets",
    description: "Matching tops and lungi styles.",
    intro: "Good bundle styles for retailers who sell full looks.",
  },
  {
    slug: "leggings",
    name: "Leggings",
    shortName: "Leggings",
    description: "Everyday leggings for fast-moving sales.",
    intro: "Basic leggings with clean product photos and MOQ details.",
  },
  {
    slug: "plaza-pants",
    name: "Plaza Pants",
    shortName: "Plaza Pants",
    description: "Loose-fit plaza pants for ladies wear shops.",
    intro: "Open the style, check color range, and place your order.",
  },
  {
    slug: "printed-tops",
    name: "Printed Tops",
    shortName: "Printed Tops",
    description: "Printed tops for easy everyday selling.",
    intro: "Browse printed tops with simple order flow on WhatsApp.",
  },
] as const;

export type Category = (typeof categories)[number];

export type MerchandisingLane = "deal" | "new" | "new-and-deal" | "standard";

export type CatalogProduct = {
  id: string;
  slug: string;
  title: string;
  category: string;
  startingPrice: string;
  unitPriceLkr: number | null;
  moq: string;
  fabric?: string;
  sizeRange?: string;
  description: string;
  colors: string[];
  merchandisingLane: MerchandisingLane;
  images: string[];
  cloudinaryImages?: string[];
  sourceFolder?: string;
  notes?: string;
};

export type CatalogProductView = CatalogProduct & {
  categoryMeta: Category;
  coverImage: string | null;
  badges: string[];
  orderable: boolean;
};

const laneBadges: Record<MerchandisingLane, string[]> = {
  deal: ["Retailer Deal"],
  new: ["New"],
  "new-and-deal": ["New", "Retailer Deal"],
  standard: [],
};

const laneScore: Record<MerchandisingLane, number> = {
  "new-and-deal": 3,
  new: 2,
  deal: 1,
  standard: 0,
};

const fallbackCategory: Category = {
  slug: "printed-tops",
  name: "Printed Tops",
  shortName: "Printed Tops",
  description: "Printed tops for easy everyday selling.",
  intro: "Browse printed tops with simple order flow on WhatsApp.",
};

export function getCategory(slug: string) {
  return categories.find((category) => category.slug === slug);
}

/** Search title for a category page, e.g. "Wholesale Frocks in Sri Lanka | City Fashion, Pettah". */
export function categorySeoTitle(category: Category) {
  return `Wholesale ${category.name} in Sri Lanka | City Fashion, Pettah`;
}

/** Visible H1 for a category page, e.g. "Wholesale Frocks". */
export function categoryHeading(category: Category) {
  return `Wholesale ${category.name}`;
}

export function categoryMetaDescription(category: Category) {
  return `${category.description} Wholesale ${category.name.toLowerCase()} from City Fashion, Pettah, Colombo 11, from 6 pieces a style, mixed sizes, island-wide delivery.`;
}

/** Short factual paragraph shown above the category grid. */
export function categoryIntroParagraph(category: Category) {
  return `${category.description} Minimum order is 6 pieces a style, in mixed sizes, with island-wide delivery. Visit us at 131 Keyzer Street, Pettah, Colombo 11, or order on WhatsApp.`;
}

export function formatLkr(amount: number) {
  return `Rs. ${amount.toLocaleString("en-LK")}`;
}

const normalizeProduct = (product: CatalogProduct): CatalogProductView => {
  const categoryMeta = getCategory(product.category) ?? fallbackCategory;
  const resolvedImages = product.cloudinaryImages?.length ? product.cloudinaryImages : product.images;

  return {
    ...product,
    images: resolvedImages,
    categoryMeta,
    coverImage: resolvedImages[0] ?? null,
    badges: laneBadges[product.merchandisingLane],
    orderable:
      Number.isInteger(product.unitPriceLkr) &&
      Number(product.unitPriceLkr) > 0 &&
      product.moq === "6 pcs",
  };
};

const badgeScore = (product: CatalogProductView) => laneScore[product.merchandisingLane];

export const allProducts = (products as CatalogProduct[]).map(normalizeProduct);

export const featuredProducts = [...allProducts].sort((a, b) => badgeScore(b) - badgeScore(a));

// Newest launches first: shown at the top of New arrivals and of their category.
export const spotlightSlugs = [
  "style-3540-big-flower-print-viscose-coord-set",
  "style-3535-embroidered-shirt-collar-coord-set",
  "style-3534-bead-work-button-coord-set",
  "style-4125-collared-peplum-top",
  "style-2000-lyra-churidar-leggings",
  "style-3507-geometric-print-long-frock",
  "style-3310-sequin-yoke-short-kurti",
  "style-3305-embroidered-short-kurti",
  "style-4202-silver-line-flared-pant",
  "style-116-plain-palazzo-pant",
  "style-4105-gold-print-button-long-top",
  "style-4100-gold-print-pleat-long-frock",
  "style-1820-printed-mix-long-top",
  "style-250-stripe-long-top",
  "style-999-embossed-velvet-long-frock",
  "style-3505-printed-yoke-long-frock",
  "style-3504-sequin-yoke-printed-long-frock",
  "style-3514-gold-embroidered-long-frock",
  "style-3512-embroidered-yoke-long-frock",
  "style-3509-painted-bloom-long-frock",
  "style-3506-mirror-cross-coord-set",
  "style-3513-embroidered-neck-coord-set",
  "style-3511-sleeveless-printed-coord-set",
  "style-3518-border-print-coord-set",
  "style-3519-printed-collar-coord-set",
  "style-3520-premium-collar-coord-set",
  "style-3517-premium-long-frock",
  "style-3516-bell-sleeve-long-frock",
  "style-3515-embroidered-yoke-long-frock",
  "style-3503-paisley-long-top",
  "style-3502-printed-long-top",
  "style-3501-printed-long-top",
  "style-3500-ajrakh-short-top",
  "style-4118-short-top-china",
  "style-4110-printed-button-frock",
];

const spotlightRank = (product: CatalogProductView) => {
  const rank = spotlightSlugs.indexOf(product.slug);
  return rank === -1 ? spotlightSlugs.length : rank;
};

const bySpotlight = (a: CatalogProductView, b: CatalogProductView) => spotlightRank(a) - spotlightRank(b);

/**
 * Indian imports shipment 2: designs D3500-D3520 (Desktop\Indian-Imports-Final-Sheet4.xlsx, Sheet4).
 * New arrivals shows only these styles, never deals or older batches.
 */
const isShipment2 = (product: Pick<CatalogProduct, "id">) => {
  const design = Number(product.id);
  return design >= 3500 && design <= 3520;
};

export const newArrivals = allProducts
  .filter((product) => isShipment2(product) && product.merchandisingLane !== "deal")
  .sort(bySpotlight);

export const isDealProduct = (product: Pick<CatalogProduct, "merchandisingLane">) =>
  product.merchandisingLane === "deal" || product.merchandisingLane === "new-and-deal";

/** New styles that are not deals. The home page hero and New arrivals grid show these; deals have their own band. */
export const newStylesOnly = newArrivals.filter((product) => product.merchandisingLane === "new");

/** Deals band order: buy-6-get-6 styles first, then the biggest saving a piece, then plain deals. */
export const retailerDeals = allProducts.filter(isDealProduct).sort(compareDeals);

export const productsByCategory = (slug: string) =>
  allProducts.filter((product) => product.category === slug).sort(bySpotlight);

export const populatedCategories = categories.filter((category) =>
  allProducts.some((product) => product.category === category.slug),
);

export const getProduct = (slug: string) => allProducts.find((product) => product.slug === slug);

export const getRelatedProducts = (product: CatalogProductView, limit = 4) =>
  allProducts.filter((item) => item.category === product.category && item.slug !== product.slug).slice(0, limit);

/** Campaign code for order links that ride inside the site's own WhatsApp message (experiment E7). */
export const whatsappOrderLinkSource = "wq8t";

/**
 * An order link that fills the cart with 6 pieces of one style, e.g.
 * `https://cityfashion.shop/order?styles=3505:6&utm_source=wq8t`. Spaces in a style number become dashes.
 */
export const buildOrderLink = (productId: string, source = whatsappOrderLinkSource) => {
  const style = productId.trim().replace(/\s+/g, "-");
  return `${siteUrl}/order?styles=${encodeURIComponent(style)}:6&utm_source=${source}`;
};

export const buildWhatsAppLink = (product?: CatalogProductView | CatalogProduct) => {
  // A style message carries its own order link, so the shop can answer "tap the link in your message"
  // and the buyer only types a name and number.
  const message = product
    ? `Hello City Fashion, I want ${product.title} (${product.id}). Please send price, colors, and order details.\n\nOrder link (6 pieces): ${buildOrderLink(product.id)}`
    : "Hello City Fashion, please send your latest wholesale styles and prices.";

  return `${whatsappUrl}?text=${encodeURIComponent(message)}`;
};
