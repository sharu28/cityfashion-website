import fs from "node:fs";
import path from "node:path";

import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ClearanceGallery, type ClearanceStyle } from "@/components/clearance-gallery";
import styles from "../data/clearance-styles.json";
import products from "../data/generated/products.generated.json";

const photo = (image: string) => ({ image, width: 600, height: 800 });

const items: ClearanceStyle[] = [
  {
    id: "pink-floral-long-frock",
    name: "Pink Floral Long Frock",
    colours: ["Pink", "Lilac"],
    photos: [photo("/clearance/frock-1.webp"), photo("/clearance/frock-2.webp"), photo("/clearance/frock-3.webp")],
  },
  { id: "blue-floral-long-top", name: "Blue Floral Long Top", colours: ["Blue"], photos: [photo("/clearance/top-1.webp")] },
  { id: "embroidered-lungi-set", name: "Embroidered Lungi Set", colours: ["Grey", "Maroon"], photos: [photo("/clearance/set-1.webp")] },
  { id: "checked-frock", name: "Checked Frock", colours: ["Sage", "Maroon"], photos: [photo("/clearance/checked-1.webp")] },
];

function styleNames() {
  const grid = screen.queryByRole("region", { name: "Clearance styles" });
  return grid ? within(grid).getAllByRole("article").map((card) => within(card).getByRole("heading").textContent) : [];
}

describe("clearance gallery", () => {
  it("shows one card per style, not per photo", () => {
    render(<ClearanceGallery items={items} />);
    expect(styleNames()).toEqual(["Pink Floral Long Frock", "Blue Floral Long Top", "Embroidered Lungi Set", "Checked Frock"]);
    expect(screen.getByRole("status")).toHaveTextContent("Showing 4 of 4 styles");
  });

  it("switches photos inside a style and asks about the photo shown", () => {
    render(<ClearanceGallery items={items} />);
    const card = document.getElementById("pink-floral-long-frock")!;
    const thumbs = within(card).getByRole("group", { name: "Pink Floral Long Frock photos" });
    expect(within(thumbs).getAllByRole("button")).toHaveLength(3);

    fireEvent.click(within(thumbs).getByRole("button", { name: "Show photo 2 of 3" }));
    expect(within(thumbs).getByRole("button", { name: "Show photo 2 of 3" })).toHaveAttribute("aria-pressed", "true");
    expect(within(card).getByRole("link", { name: "Open Pink Floral Long Frock photo" })).toHaveAttribute("href", "/clearance/frock-2.webp");
    const ask = decodeURIComponent(within(card).getByRole("link", { name: "Ask for clearance offer" }).getAttribute("href") ?? "");
    expect(ask).toContain("Pink Floral Long Frock");
    expect(ask).toContain("/clearance/frock-2.webp");
  });

  it("has no photo buttons for a style with one photo", () => {
    render(<ClearanceGallery items={items} />);
    const card = document.getElementById("blue-floral-long-top")!;
    expect(within(card).queryByRole("group")).toBeNull();
  });

  it("shows only garment types that have styles, with counts", () => {
    render(<ClearanceGallery items={items} />);
    const group = screen.getByRole("group", { name: "Garment type" });
    expect(within(group).getAllByRole("button").map((button) => button.textContent)).toEqual([
      "All (4)",
      "Frocks (2)",
      "Tops (1)",
      "Lungi sets (1)",
    ]);
  });

  it("filters by garment type", () => {
    render(<ClearanceGallery items={items} />);
    fireEvent.click(screen.getByRole("button", { name: "Frocks (2)" }));
    expect(styleNames()).toEqual(["Pink Floral Long Frock", "Checked Frock"]);
    expect(screen.getByRole("button", { name: "Frocks (2)" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("status")).toHaveTextContent("Showing 2 of 4 styles");
  });

  it("searches names and colours, word by word", () => {
    render(<ClearanceGallery items={items} />);
    const search = screen.getByRole("searchbox", { name: "Search by name or colour" });

    fireEvent.change(search, { target: { value: "maroon" } });
    expect(styleNames()).toEqual(["Embroidered Lungi Set", "Checked Frock"]);

    fireEvent.change(search, { target: { value: "floral  top" } });
    expect(styleNames()).toEqual(["Blue Floral Long Top"]);
  });

  it("offers a reset and WhatsApp when nothing matches", () => {
    render(<ClearanceGallery items={items} />);
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "saree" } });
    expect(styleNames()).toEqual([]);
    expect(screen.getByRole("link", { name: "Ask us on WhatsApp" })).toHaveAttribute("href", expect.stringContaining("wa.me"));

    fireEvent.click(screen.getByRole("button", { name: "Show all clearance styles" }));
    expect(styleNames()).toHaveLength(4);
    expect(screen.getByRole("searchbox")).toHaveValue("");
  });

  it("shows style number, fabric, sizes and wholesale price when known, and finds it by number", () => {
    const priced: ClearanceStyle = {
      id: "slub-linen-printed-long-top",
      styleNumber: "D1205",
      name: "Slub Linen Printed Long Top",
      fabric: "Slub printed linen",
      sizeRange: "M - 3XL",
      wholesalePriceLkr: 1400,
      colours: ["Pink Paisley", "Lilac Floral"],
      photos: [photo("/clearance/slub-1.webp"), photo("/clearance/slub-2.webp")],
    };
    render(<ClearanceGallery items={[...items, priced]} />);
    const card = document.getElementById("slub-linen-printed-long-top")!;
    expect(card).toHaveTextContent("D1205");
    expect(card).toHaveTextContent("Slub printed linen · Sizes M - 3XL");
    expect(card).toHaveTextContent("Rs. 1,400 wholesale per piece");
    const ask = decodeURIComponent(within(card).getByRole("link", { name: "Ask for clearance offer" }).getAttribute("href") ?? "");
    expect(ask).toContain("D1205 Slub Linen Printed Long Top");
    expect(ask).toContain("Rs. 1,400 per piece");

    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "1205" } });
    expect(styleNames()).toEqual(["Slub Linen Printed Long Top"]);
  });

  it("puts every real clearance style in exactly one garment type", () => {
    render(<ClearanceGallery />);
    const group = screen.getByRole("group", { name: "Garment type" });
    const counts = within(group)
      .getAllByRole("button")
      .slice(1)
      .map((button) => Number(button.textContent?.match(/\((\d+)\)/)?.[1]));
    expect(counts.reduce((sum, count) => sum + count, 0)).toBe(styles.length);
  });
});

describe("clearance data", () => {
  it("never shows the old TV photo codes in names, ids or photo paths", () => {
    for (const style of styles) {
      expect(style.name).not.toMatch(/\btv\b|tv\d/i);
      expect(style.id).not.toMatch(/\btv\b|tv\d/i);
      for (const { image } of style.photos) expect(image).not.toMatch(/clearance-tv|\/tv\d/i);
    }
  });

  it("uses unique ids and existing photo files, each photo once", () => {
    expect(new Set(styles.map((style) => style.id)).size).toBe(styles.length);
    const images = styles.flatMap((style) => style.photos.map((entry) => entry.image));
    expect(new Set(images).size).toBe(images.length);
    for (const image of images) expect(fs.existsSync(path.join(process.cwd(), "public", image)), image).toBe(true);
  });

  it("lists D1205 on clearance and the printed long top as live style 1215", () => {
    const slub = styles.find((style) => style.id === "slub-linen-printed-long-top");
    expect(slub).toMatchObject({ styleNumber: "D1205", sizeRange: "M - 3XL", wholesalePriceLkr: 1400 });
    expect(slub?.photos).toHaveLength(3);
    expect(products.some((product) => product.id === "1205")).toBe(false);
    expect(products.find((product) => product.id === "1215")?.slug).toBe("style-1215-printed-long-top");
  });

  it("keeps styles already on the main site off clearance", () => {
    const liveNumbers = products.map((product) => product.id.match(/^\d+/)?.[0]).filter(Boolean);
    for (const style of styles) {
      const number = (style as ClearanceStyle).styleNumber?.replace(/^D/i, "");
      if (number) expect(liveNumbers).not.toContain(number);
      for (const number of liveNumbers) expect(style.name).not.toMatch(new RegExp(`\\b${number}\\b`));
      for (const { image } of style.photos) expect(image.startsWith("/products/clearance/")).toBe(true);
    }
  });
});
