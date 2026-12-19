import { describe, expect, it } from "vitest";

import { allProducts, buildOrderLink, buildWhatsAppLink, whatsappOrderLinkSource } from "@/lib/catalog";
import { parseOrderLink } from "@/lib/order-cart";

const textOf = (link: string) => new URL(link).searchParams.get("text") ?? "";

describe("WhatsApp message carries an order link (E7)", () => {
  it("builds a 6-piece order link with its own code", () => {
    expect(buildOrderLink("3505")).toBe("https://cityfashion.shop/order?styles=3505:6&utm_source=wq8t");
    expect(whatsappOrderLinkSource).toBe("wq8t");
  });

  it("writes spaces in a style number as dashes", () => {
    expect(buildOrderLink("3003 V-3")).toBe("https://cityfashion.shop/order?styles=3003-V-3:6&utm_source=wq8t");
  });

  it("puts the order link at the end of a style message, after the old question", () => {
    const product = allProducts[0];
    const text = textOf(buildWhatsAppLink(product));

    expect(text).toContain(`I want ${product.title} (${product.id}). Please send price, colors, and order details.`);
    expect(text.endsWith(`Order link (6 pieces): ${buildOrderLink(product.id)}`)).toBe(true);
  });

  it("gives an order link that fills the cart with that style for every published style", () => {
    for (const product of allProducts) {
      const link = new URL(buildOrderLink(product.id));
      expect(parseOrderLink(link.searchParams.get("styles"), allProducts)).toEqual([
        { productSlug: product.slug, quantity: 6 },
      ]);
    }
  });

  it("keeps the general message without a link", () => {
    expect(textOf(buildWhatsAppLink())).toBe("Hello City Fashion, please send your latest wholesale styles and prices.");
  });
});
