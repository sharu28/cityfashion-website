import { existsSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { allProducts } from "@/lib/catalog";
import { productShareImage, shareMetadata } from "@/lib/share-metadata";

describe("product link previews", () => {
  it("every style with a local photo has its share.jpg in the repo", () => {
    const missing = allProducts
      .filter((product) => product.coverImage?.startsWith("/products/"))
      .filter((product) => !existsSync(path.join(process.cwd(), "public/products", product.slug, "share.jpg")))
      .map((product) => product.slug);

    expect(missing).toEqual([]);
  });

  it("product pages share one JPEG of the style, not the catalog cover", () => {
    const product = allProducts.find((item) => item.coverImage?.startsWith("/products/"));
    expect(product).toBeDefined();

    const image = productShareImage(product!);
    const meta = shareMetadata(`/products/${product!.slug}`, product!.title, "x", image);
    const images = meta.openGraph?.images as Array<{ url: string; type?: string; width?: number }>;

    expect(images).toHaveLength(1);
    expect(images[0].url).toBe(`https://cityfashion.shop/products/${product!.slug}/share.jpg`);
    expect(images[0].type).toBe("image/jpeg");
    expect(images[0].width).toBe(1200);
  });
});
