import { describe, expect, it, vi } from "vitest";

import { validatePlaceOrderPayload } from "@/lib/order-domain";
import { submitOrder } from "@/lib/order-service";
import { colorOptions, groupColorOptions, photoCaption } from "@/lib/product-colors";

const images = [
  "/products/style-x/01-d3502-black-dotted-leaf.webp",
  "/products/style-x/02-d3502-navy-dotted-leaf.webp",
  "/products/style-x/03-d3502-green-lotus.webp",
  "/products/style-x/04-d3502-blue-lotus.webp",
  "/products/style-x/05-d3502-green-tropical.webp",
  "/products/style-x/06-d3502-red-tropical.webp",
  "/products/style-x/07-d3502-green-lotus-neckline.webp",
  "/products/style-x/08-d3502-green-tropical-back.webp",
];
const colors = ["Black Dotted Leaf", "Navy Dotted Leaf", "Green Lotus", "Blue Lotus", "Green Tropical", "Red Tropical"];

describe("product colours", () => {
  it("groups colours by print and links each to its own photo, not a close-up", () => {
    const options = colorOptions({ slug: "style-x", colors, images });
    expect(groupColorOptions(options).map((group) => [group.name, group.options.length])).toEqual([
      ["Dotted Leaf", 2],
      ["Lotus", 2],
      ["Tropical", 2],
    ]);
    expect(options.find((option) => option.name === "Green Lotus")?.image).toBe(images[2]);
    expect(options.find((option) => option.name === "Navy Dotted Leaf")?.hex).toMatch(/^#/);
  });

  it("does not group plain colour names", () => {
    const options = colorOptions({ slug: "plain", colors: ["Red", "Blue", "Black", "White", "Pink", "Navy"], images: [] });
    expect(groupColorOptions(options)).toHaveLength(1);
    expect(options[0].hex).toMatch(/^#/);
  });

  it("reads stone and chartreuse as colours, not prints", () => {
    const colors = ["Teal Blue", "Pink", "Stone Beige", "Sage", "White", "Chartreuse", "Cream", "Grey"];
    const options = colorOptions({ slug: "plain-11", colors, images: [] });
    expect(groupColorOptions(options)).toHaveLength(1);
  });

  it("captions photos with the close-up type and colour", () => {
    expect(photoCaption(images[6], colors)).toBe("Neckline · Green Lotus");
    expect(photoCaption(images[7], colors)).toBe("Back · Green Tropical");
    expect(photoCaption(images[3], colors)).toBe("Blue Lotus");
    expect(photoCaption("/products/a/ref-model.webp", colors)).toBe("");
  });
});

// Colours are for looking only. A page loaded before that change may still send them with an order.
describe("colours sent with an order", () => {
  const base = {
    customerName: "Nimali",
    whatsappNumber: "0742216040",
    idempotencyKey: "9b0c79fd-cf5c-4eef-b44f-6dbf8353e75e",
  };

  it("drops them and keeps the order", () => {
    const order = validatePlaceOrderPayload({
      ...base,
      items: [{ productSlug: "style-x", quantity: 6, colors: ["Green Lotus", "Red Tropical"] }],
    });
    expect(order.items).toEqual([{ productSlug: "style-x", quantity: 6 }]);
  });

  it("does not refuse an order over a bad colour list", () => {
    const order = validatePlaceOrderPayload({ ...base, items: [{ productSlug: "style-x", quantity: 6, colors: "Green" }] });
    expect(order.items).toEqual([{ productSlug: "style-x", quantity: 6 }]);
  });

  it("does not save them or put them in the owner email", async () => {
    const catalog = [{ id: "x", slug: "style-x", title: "Style X", unitPriceLkr: 2300, colors }];
    const repository = {
      create: vi.fn().mockResolvedValue({
        id: "id",
        publicNumber: 1001,
        reference: "CF-1001",
        productTotalLkr: 13800,
        createdAt: "2026-11-25T10:00:00.000Z",
        duplicate: false,
      }),
    };
    const notifier = { sendNewOrder: vi.fn() };
    const deps = { catalog, identityHash: "h", notifier, repository };

    // "Purple" is not a colour of this style. It used to refuse the order; now colours are not read at all.
    await submitOrder({ ...base, items: [{ productSlug: "style-x", quantity: 6, colors: ["Green Lotus", "Purple"] }] }, deps);

    expect(repository.create.mock.calls[0][0].items[0]).not.toHaveProperty("colors");
    expect(notifier.sendNewOrder.mock.calls[0][0].items[0]).not.toHaveProperty("colors");
  });
});
