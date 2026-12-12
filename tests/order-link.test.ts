import { describe, expect, it } from "vitest";

import { mergeCartEntries, parseOrderLink } from "@/lib/order-cart";

const products = [
  { id: "3505", slug: "style-3505-printed-yoke-long-frock" },
  { id: "4100", slug: "style-4100-gold-print-pleat-long-frock" },
  { id: "3003 V-3", slug: "style-3003-v-3" },
];

describe("order link", () => {
  it("reads style numbers with optional pieces", () => {
    expect(parseOrderLink("3505:12,4100", products)).toEqual([
      { productSlug: "style-3505-printed-yoke-long-frock", quantity: 12 },
      { productSlug: "style-4100-gold-print-pleat-long-frock", quantity: 6 },
    ]);
  });

  it("matches style numbers with spaces written as dashes, any case", () => {
    expect(parseOrderLink("3003-v-3:7", products)).toEqual([{ productSlug: "style-3003-v-3", quantity: 7 }]);
  });

  it("raises pieces below 6 to 6 and caps very large numbers", () => {
    expect(parseOrderLink("3505:2", products)[0].quantity).toBe(6);
    expect(parseOrderLink("3505:999", products)[0].quantity).toBe(999);
    expect(parseOrderLink("3505:1000", products)).toEqual([]);
  });

  it("drops unknown styles, bad pieces and repeats", () => {
    expect(parseOrderLink("9999,3505:abc,4100:6,4100:12,3505:1:2", products)).toEqual([
      { productSlug: "style-4100-gold-print-pleat-long-frock", quantity: 6 },
    ]);
    expect(parseOrderLink("", products)).toEqual([]);
    expect(parseOrderLink(null, products)).toEqual([]);
  });

  it("merges into the cart: link pieces win for a style already there, others are added", () => {
    const current = [
      { productSlug: "style-3505-printed-yoke-long-frock", quantity: 6, sizes: { M: 6 } },
      { productSlug: "style-1390", quantity: 8 },
    ];
    expect(
      mergeCartEntries(current, [
        { productSlug: "style-3505-printed-yoke-long-frock", quantity: 12 },
        { productSlug: "style-4100-gold-print-pleat-long-frock", quantity: 6 },
      ]),
    ).toEqual([
      { productSlug: "style-3505-printed-yoke-long-frock", quantity: 12 },
      { productSlug: "style-1390", quantity: 8 },
      { productSlug: "style-4100-gold-print-pleat-long-frock", quantity: 6 },
    ]);
  });
});
