
import { describe, expect, it } from "vitest";

import sitemap from "@/app/sitemap";
import {
  allProducts,
  categoryHeading,
  categoryIntroParagraph,
  categoryMetaDescription,
  categorySeoTitle,
  getCategory,
  getProduct,
  populatedCategories,
  productsByCategory,
} from "@/lib/catalog";
import { buildMerchantFeed, merchantFeedProducts } from "@/lib/merchant-feed";
import {
  categoryItemListJsonLd,
  productBreadcrumbJsonLd,
  productJsonLd,
} from "@/lib/structured-data";

const NEW_ARRIVAL_IDS = [
  "3500", "3501", "3502", "3503", "3504", "3505", "3506", "3507", "3509",
  "3511", "3512", "3513", "3514", "3515", "3516", "3517", "3518", "3519", "3520",
];

describe("product JSON-LD", () => {
  it("gives Style 3520 the 6-piece total price Google should show", () => {
    const product = getProduct("style-3520-premium-collar-coord-set");
    expect(product).toBeDefined();
    const ld = productJsonLd(product!);
    expect(ld.name).toBe("Style 3520 Premium Collar Coord Set - 6 pcs");
    expect(ld.sku).toBe("3520");
    expect(ld.brand).toEqual({ "@type": "Brand", name: "City Fashion" });
    expect(ld.url).toBe("https://cityfashion.shop/products/style-3520-premium-collar-coord-set");
    expect(ld.image).toHaveLength(product!.images.length);
    expect(ld.image[0]).toBe(
      "https://cityfashion.shop/products/style-3520-premium-collar-coord-set/01-d3520-olive-shadow-leaf.webp",
    );
    expect(ld.offers).toMatchObject({
      "@type": "Offer",
      priceCurrency: "LKR",
      price: 4100 * 6,
      availability: "https://schema.org/InStock",
      itemCondition: "https://schema.org/NewCondition",
      seller: { "@type": "Organization", name: "City Fashion" },
      eligibleQuantity: { "@type": "QuantitativeValue", minValue: 6, unitText: "pieces" },
    });
  });

  it("uses per-piece price x MOQ for every product, never a hardcoded price", () => {
    for (const product of allProducts) {
      const ld = productJsonLd(product);
      expect(ld.name.endsWith(" - 6 pcs")).toBe(true);
      expect(ld.offers!.price).toBe(product.unitPriceLkr! * 6);
      expect(ld.offers!.eligibleQuantity.minValue).toBe(6);
    }
  });

  it("adds a Home > Category > Product breadcrumb", () => {
    const product = getProduct("style-3520-premium-collar-coord-set")!;
    const ld = productBreadcrumbJsonLd(product);
    expect(ld.itemListElement.map((item) => item.name)).toEqual([
      "Home",
      "Top and Pant Sets",
      product.title,
    ]);
    expect(ld.itemListElement[1].item).toBe("https://cityfashion.shop/category/top-and-pant-sets");
  });
});

describe("new arrival fabric wording", () => {
  it("says cotton, never rayon, on the confirmed cotton styles", () => {
    for (const id of NEW_ARRIVAL_IDS) {
      const product = allProducts.find((item) => item.id === id);
      expect(product, id).toBeDefined();
      expect(product!.description.toLowerCase()).not.toContain("rayon");
      expect((product!.fabric ?? "").toLowerCase()).not.toContain("rayon");
    }
    for (const slug of [
      "style-3511-sleeveless-printed-coord-set",
      "style-3519-printed-collar-coord-set",
      "style-3520-premium-collar-coord-set",
    ]) {
      expect(getProduct(slug)!.description).toContain("Soft printed cotton");
    }
  });
});

describe("category SEO copy", () => {
  it("matches the agreed example for Frocks", () => {
    const frocks = getCategory("frocks")!;
    expect(categorySeoTitle(frocks)).toBe("Wholesale Frocks in Sri Lanka | City Fashion, Pettah");
    expect(categoryHeading(frocks)).toBe("Wholesale Frocks");
  });

  it("covers every populated category with the same factual pattern", () => {
    expect(populatedCategories).toHaveLength(7);
    for (const category of populatedCategories) {
      const meta = categoryMetaDescription(category);
      expect(meta.toLowerCase()).toContain("wholesale");
      expect(meta).toContain("Pettah, Colombo 11");
      expect(meta).toContain("from 6 pieces a style");
      const intro = categoryIntroParagraph(category);
      expect(intro).toContain("6 pieces a style");
      expect(intro).toContain("mixed sizes");
      expect(intro).toContain("island-wide delivery");
      expect(intro).toContain("131 Keyzer Street");
      expect(intro).toContain("WhatsApp");
    }
  });

  it("lists the category products in an ItemList", () => {
    const products = productsByCategory("frocks");
    const ld = categoryItemListJsonLd(products);
    expect(ld["@type"]).toBe("ItemList");
    expect(ld.numberOfItems).toBe(products.length);
    expect(ld.itemListElement[0]).toMatchObject({ position: 1, name: products[0].title });
    expect(ld.itemListElement[0].url).toBe("https://cityfashion.shop/products/" + products[0].slug);
  });
});

describe("sitemap", () => {
  it("has lastmod dates and no hidden or removed styles", () => {
    const entries = sitemap();
    const urls = entries.map((entry) => entry.url);
    expect(urls).not.toContain("https://cityfashion.shop/products/style-1210");
    expect(urls).not.toContain("https://cityfashion.shop/products/style-1780");
    expect(urls).not.toContain("https://cityfashion.shop/products/style-4090-embroidered-tunic");
    const productEntries = entries.filter((entry) => entry.url.includes("/products/"));
    expect(productEntries).toHaveLength(allProducts.length);
    for (const entry of productEntries) {
      expect(entry.lastModified, entry.url).toBeTruthy();
    }
    const frocks = entries.find((entry) => entry.url.endsWith("/category/frocks"));
    expect(frocks!.lastModified).toBeTruthy();
  });
});

describe("Google Merchant feed", () => {
  const feed = buildMerchantFeed(allProducts);

  it("is well-formed XML with the g namespace", () => {
    const doc = new DOMParser().parseFromString(feed, "text/xml");
    expect(doc.getElementsByTagName("parsererror")).toHaveLength(0);
    expect(feed).toContain('xmlns:g="http://base.google.com/ns/1.0"');
    expect(doc.getElementsByTagName("item").length).toBeGreaterThan(merchantFeedProducts(allProducts).length);
  });

  it("prices every item at the 6-piece total with the agreed fields", () => {
    expect(feed).toContain("24600 LKR");
    expect(feed).toContain("utm_source=google");
    expect(feed).toContain("<g:multipack>6</g:multipack>");
    expect(feed).toContain("<g:identifier_exists>no</g:identifier_exists>");
    expect(feed).toContain("<g:brand>City Fashion</g:brand>");
    expect(feed).toContain("Apparel &amp; Accessories &gt; Clothing");
  });

  it("has colour variants grouped by style code", () => {
    expect(feed).toContain("<g:id>3520-olive-shadow-leaf</g:id>");
    expect(feed).toContain("<g:item_group_id>3520</g:item_group_id>");
    expect(feed).toContain("<g:color>Olive Shadow Leaf</g:color>");
  });

  it("excludes styles with no descriptive name", () => {
    const ids = merchantFeedProducts(allProducts).map((product) => product.slug);
    expect(ids).not.toContain("style-1710");
    expect(ids).not.toContain("style-1900");
    expect(feed).not.toContain("<g:id>1710</g:id>");
    expect(feed).not.toContain("<g:id>1900</g:id>");
  });
});
