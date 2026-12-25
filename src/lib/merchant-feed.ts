
import type { CatalogProductView } from "@/lib/catalog";
import { colorOptions } from "@/lib/product-colors";
import { getAbsoluteUrl, siteDescription, siteName } from "@/lib/site";
import { moqPieces } from "@/lib/structured-data";

const FEED_LINK_PARAMS =
  "?utm_source=google&utm_medium=organic&utm_campaign=shopping_free";

function escapeXml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function slugify(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** True when the title is only the style code, with no descriptive name. */
export function isBareProductTitle(product: Pick<CatalogProductView, "id" | "title">) {
  const rest = product.title.replace(/^Style\s+/i, "").trim();
  return rest.toLowerCase() === product.id.trim().toLowerCase();
}

/**
 * Products that belong in the Google Merchant feed: published styles with a
 * descriptive name, a price and a photo. Draft or removed styles never reach
 * the generated catalog, so they are excluded by construction.
 */
export function merchantFeedProducts(products: CatalogProductView[]) {
  return products.filter(
    (product) =>
      !isBareProductTitle(product) &&
      typeof product.unitPriceLkr === "number" &&
      Number.isInteger(product.unitPriceLkr) &&
      product.unitPriceLkr > 0 &&
      Boolean(product.coverImage) &&
      product.images.length > 0,
  );
}

type FeedItem = {
  id: string;
  groupId?: string;
  title: string;
  description: string;
  link: string;
  image: string;
  additionalImages: string[];
  priceLkr: number;
  pieces: number;
  availability: string;
  color?: string;
  size?: string;
};

function field(name: string, value: string) {
  return "      <g:" + name + ">" + escapeXml(value) + "</g:" + name + ">";
}

function itemXml(item: FeedItem) {
  const lines = ["    <item>"];
  lines.push(field("id", item.id));
  if (item.groupId) lines.push(field("item_group_id", item.groupId));
  lines.push(field("title", item.title));
  lines.push(field("description", item.description));
  lines.push(field("link", item.link));
  lines.push(field("image_link", item.image));
  for (const image of item.additionalImages) {
    lines.push(field("additional_image_link", image));
  }
  lines.push(field("price", item.priceLkr + " LKR"));
  lines.push(field("availability", item.availability));
  lines.push(field("condition", "new"));
  lines.push(field("brand", siteName));
  lines.push(field("identifier_exists", "no"));
  lines.push(field("multipack", String(item.pieces)));
  lines.push(field("google_product_category", "Apparel & Accessories > Clothing"));
  lines.push(field("gender", "female"));
  lines.push(field("age_group", "adult"));
  if (item.color) lines.push(field("color", item.color));
  if (item.size) lines.push(field("size", item.size));
  lines.push("    </item>");
  return lines.join("\n");
}

function feedItemsFor(product: CatalogProductView): FeedItem[] {
  const pieces = moqPieces(product.moq);
  const base = {
    title: product.title + " - " + pieces + " pcs",
    description: product.description,
    link: getAbsoluteUrl("/products/" + product.slug) + FEED_LINK_PARAMS,
    priceLkr: (product.unitPriceLkr ?? 0) * pieces,
    pieces,
    availability: product.orderable ? "in_stock" : "out_of_stock",
    size: product.sizeRange ? product.sizeRange : undefined,
  };
  const variants = colorOptions(product).filter((option) => option.image);

  if (variants.length > 0) {
    return variants.map((variant) => ({
      ...base,
      id: product.id + "-" + slugify(variant.name),
      groupId: product.id,
      image: getAbsoluteUrl(variant.image ?? ""),
      additionalImages: product.images
        .filter((image) => image !== variant.image)
        .map((image) => getAbsoluteUrl(image)),
      color: variant.name.split("/")[0].trim(),
    }));
  }

  return [
    {
      ...base,
      id: product.id,
      image: getAbsoluteUrl(product.coverImage ?? ""),
      additionalImages: product.images
        .filter((image) => image !== product.coverImage)
        .map((image) => getAbsoluteUrl(image)),
      color: product.colors.length === 1 ? product.colors[0] : undefined,
    },
  ];
}

/**
 * Google Merchant Center RSS feed for free listings. Prices are the
 * minimum-order total (per-piece price x MOQ pieces), matching the site.
 * Regenerated from the catalog on every build; no changes are needed here
 * when products change.
 */
export function buildMerchantFeed(products: CatalogProductView[]) {
  const items = merchantFeedProducts(products).flatMap(feedItemsFor);
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">',
    "  <channel>",
    "    <title>" + escapeXml(siteName) + "</title>",
    "    <link>" + escapeXml(getAbsoluteUrl("/")) + "</link>",
    "    <description>" + escapeXml(siteDescription) + "</description>",
    ...items.map(itemXml),
    "  </channel>",
    "</rss>",
    "",
  ].join("\n");
}
