import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { ProductColorSwatches } from "@/components/product-color-swatches";
import { ProductGallery } from "@/components/product-gallery";
import { ProductPageStateProvider } from "@/components/product-page-state";
import { colorOptions } from "@/lib/product-colors";

const images = [
  "/products/style-x/01-d3502-black-dotted-leaf.webp",
  "/products/style-x/02-d3502-navy-dotted-leaf.webp",
  "/products/style-x/03-d3502-green-lotus.webp",
  "/products/style-x/04-d3502-blue-lotus.webp",
  "/products/style-x/05-d3502-green-tropical.webp",
  "/products/style-x/06-d3502-red-tropical.webp",
];
const colors = ["Black Dotted Leaf", "Navy Dotted Leaf", "Green Lotus", "Blue Lotus", "Green Tropical", "Red Tropical"];
const options = colorOptions({ slug: "style-x", colors, images });

/** Renders the photos with the colour swatches and puts the big photo at the given place on the screen. */
function renderPage(photoTop: number) {
  const { container } = render(
    <ProductPageStateProvider>
      <ProductGallery images={images} colors={colors} title="Style X" />
      <ProductColorSwatches options={options} />
    </ProductPageStateProvider>,
  );
  const photo = container.querySelector<HTMLElement>("[data-gallery-photo]");
  if (!photo) throw new Error("big photo not found");
  const height = 500;
  photo.getBoundingClientRect = () =>
    ({ left: 0, top: photoTop, width: 375, height, right: 375, bottom: photoTop + height, x: 0, y: photoTop, toJSON: () => ({}) }) as DOMRect;
  const scrollIntoView = vi.fn();
  photo.scrollIntoView = scrollIntoView;
  return { photo, scrollIntoView };
}

describe("ProductGallery", () => {
  it("moves the page up to the photo when a colour is tapped and the photo is off screen", async () => {
    const user = userEvent.setup();
    // The buyer has scrolled down to the swatches, as on a phone: the photo is above the screen.
    const { photo, scrollIntoView } = renderPage(-560);

    await user.click(screen.getByRole("button", { name: "Show Green Lotus" }));

    expect(scrollIntoView).toHaveBeenCalledTimes(1);
    expect(scrollIntoView).toHaveBeenCalledWith({ block: "start" });
    await waitFor(() => expect(photo).toHaveTextContent("3 / 6"));
    expect(photo).toHaveTextContent("Green Lotus");
  });

  it("leaves the page where it is when the photo is already showing", async () => {
    const user = userEvent.setup();
    const { photo, scrollIntoView } = renderPage(64);

    await user.click(screen.getByRole("button", { name: "Show Green Lotus" }));

    await waitFor(() => expect(photo).toHaveTextContent("3 / 6"));
    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it("moves the page again for the next colour, even the same one", async () => {
    const user = userEvent.setup();
    const { scrollIntoView } = renderPage(-560);

    await user.click(screen.getByRole("button", { name: "Show Green Lotus" }));
    await user.click(screen.getByRole("button", { name: "Show Green Lotus" }));

    expect(scrollIntoView).toHaveBeenCalledTimes(2);
  });

  it("does not move the page when a small photo is tapped", async () => {
    const user = userEvent.setup();
    const { photo, scrollIntoView } = renderPage(-560);

    await user.click(screen.getByRole("button", { name: "Show photo 4: Blue Lotus" }));

    await waitFor(() => expect(photo).toHaveTextContent("4 / 6"));
    expect(scrollIntoView).not.toHaveBeenCalled();
  });
});
