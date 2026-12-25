import type { CatalogProductView } from "@/lib/catalog";
import { getAbsoluteUrl, siteName } from "@/lib/site";

/** JSON-LD text safe to inline in a script tag. */
export function jsonLdString(data: unknown) {
  return JSON.stringify(data).replace(/</g, "\u003c");
}

export function moqPieces(moq: string) {
  const parsed = Number.parseInt(moq, 10);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : 6;
}

/**
 * Product structured data for /products/[slug].
 * Owner rule for Google: the price shown is the 6-piece total (the minimum
 * order), i.e. per-piece price x MOQ pieces, matching the "pcs - Rs. X"
 * order button total. The public catalog holds no stock count, so
 * availability follows whether the style can be ordered on the site:
 * InStock when orderable, otherwise OutOfStock. No stock figures are exposed.
 */
export function productJsonLd(product: CatalogProductView) {
  const url = getAbsoluteUrl("/products/" + product.slug);
  const price = product.unitPriceLkr;
  const hasPrice = typeof price === "number" && Number.isInteger(price) && price > 0;

  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.title + " - " + moqPieces(product.moq) + " pcs",
    image: product.images.map((image) => getAbsoluteUrl(image)),
    description: product.description,
    sku: product.id,
    brand: { "@type": "Brand", name: siteName },
    url,
    ...(hasPrice
      ? {
          offers: {
            "@type": "Offer",
            url,
            priceCurrency: "LKR",
            price: price * moqPieces(product.moq),
            availability: product.orderable
              ? "https://schema.org/InStock"
              : "https://schema.org/OutOfStock",
            itemCondition: "https://schema.org/NewCondition",
            seller: { "@type": "Organization", name: siteName },
            eligibleQuantity: {
              "@type": "QuantitativeValue",
              minValue: moqPieces(product.moq),
              unitText: "pieces",
            },
          },
        }
      : {}),
  };
}

export function productBreadcrumbJsonLd(product: CatalogProductView) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: getAbsoluteUrl("/") },
      {
        "@type": "ListItem",
        position: 2,
        name: product.categoryMeta.name,
        item: getAbsoluteUrl("/category/" + product.categoryMeta.slug),
      },
      {
        "@type": "ListItem",
        position: 3,
        name: product.title,
        item: getAbsoluteUrl("/products/" + product.slug),
      },
    ],
  };
}

export function categoryItemListJsonLd(products: CatalogProductView[]) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    numberOfItems: products.length,
    itemListElement: products.map((product, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: product.title,
      url: getAbsoluteUrl("/products/" + product.slug),
    })),
  };
}
