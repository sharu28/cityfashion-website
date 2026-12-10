import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ClearanceGallery } from "@/components/clearance-gallery";
import photos from "../data/clearance-photos.json";

const items = [
  { reference: "TV1", image: "/clearance/1.webp", width: 600, height: 800, displayName: "Pink Floral Long Frock" },
  { reference: "TV2", image: "/clearance/2.webp", width: 600, height: 800, displayName: "Blue Floral Long Top" },
  { reference: "TV3", image: "/clearance/3.webp", width: 600, height: 800, displayName: "Grey Embroidered Lungi Set" },
  {
    reference: "TV4",
    image: "/clearance/4.webp",
    width: 600,
    height: 800,
    displayName: "Style 3023 Orange Floral Modern Frock",
    productUrl: "/products/style-3023",
  },
];

function photoNames() {
  const grid = screen.queryByRole("region", { name: "Clearance photos" });
  return grid ? within(grid).getAllByRole("article").map((card) => card.querySelector("p")?.textContent) : [];
}

describe("clearance gallery", () => {
  it("shows only garment types that have photos, with counts", () => {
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
    expect(photoNames()).toEqual(["Pink Floral Long Frock", "Style 3023 Orange Floral Modern Frock"]);
    expect(screen.getByRole("button", { name: "Frocks (2)" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("status")).toHaveTextContent("Showing 2 of 4 photos");
  });

  it("searches names and style numbers, word by word", () => {
    render(<ClearanceGallery items={items} />);
    const search = screen.getByRole("searchbox", { name: "Search by name or style number" });

    fireEvent.change(search, { target: { value: "3023" } });
    expect(photoNames()).toEqual(["Style 3023 Orange Floral Modern Frock"]);

    fireEvent.change(search, { target: { value: "floral  top" } });
    expect(photoNames()).toEqual(["Blue Floral Long Top"]);
  });

  it("updates chip counts to follow the search", () => {
    render(<ClearanceGallery items={items} />);
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "frock" } });
    const group = screen.getByRole("group", { name: "Garment type" });
    expect(within(group).getAllByRole("button").map((button) => button.textContent)).toEqual([
      "All (2)",
      "Frocks (2)",
      "Tops (0)",
      "Lungi sets (0)",
    ]);
    expect(screen.getByRole("status")).toHaveTextContent("Showing 2 of 4 photos");
  });

  it("offers a reset and WhatsApp when nothing matches", () => {
    render(<ClearanceGallery items={items} />);
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "saree" } });
    expect(photoNames()).toEqual([]);
    expect(screen.getByRole("link", { name: "Ask us on WhatsApp" })).toHaveAttribute("href", expect.stringContaining("wa.me"));

    fireEvent.click(screen.getByRole("button", { name: "Show all clearance photos" }));
    expect(photoNames()).toHaveLength(4);
    expect(screen.getByRole("searchbox")).toHaveValue("");
  });

  it("puts every real clearance photo in exactly one garment type", () => {
    render(<ClearanceGallery />);
    const group = screen.getByRole("group", { name: "Garment type" });
    const counts = within(group)
      .getAllByRole("button")
      .slice(1)
      .map((button) => Number(button.textContent?.match(/\((\d+)\)/)?.[1]));
    expect(counts.reduce((sum, count) => sum + count, 0)).toBe(photos.length);
  });

  it("does not suggest hidden styles in the search hint", () => {
    render(<ClearanceGallery />);
    const hint = screen.getByRole("searchbox").getAttribute("placeholder") ?? "";
    for (const hidden of ["1780", "4080"]) expect(hint).not.toContain(hidden);
    const styleNumber = hint.match(/\d{3,}/)?.[0];
    expect(photos.some((photo) => photo.displayName.includes(`Style ${styleNumber}`))).toBe(true);
  });
});
