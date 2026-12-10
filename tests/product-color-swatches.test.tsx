import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";

import { ProductColorSwatches } from "@/components/product-color-swatches";
import { ProductPageStateProvider, useProductPageState } from "@/components/product-page-state";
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

/** Stands in for the gallery: shows which photo the swatches asked for. */
function AskedPhoto() {
  const pageState = useProductPageState();
  return <output data-testid="asked-photo">{pageState?.photoRequest?.image ?? "none"}</output>;
}

function renderSwatches() {
  render(
    <ProductPageStateProvider>
      <AskedPhoto />
      <ProductColorSwatches options={options} />
    </ProductPageStateProvider>,
  );
}

describe("ProductColorSwatches", () => {
  beforeEach(() => localStorage.clear());

  it("shows the colour count and the print groups", () => {
    renderSwatches();

    expect(screen.getByText("6 colours")).toBeInTheDocument();
    for (const group of ["Dotted Leaf", "Lotus", "Tropical"]) expect(screen.getByText(group)).toBeInTheDocument();
    expect(screen.getAllByRole("button")).toHaveLength(6);
    expect(screen.getByText("Tap a colour to see it")).toBeInTheDocument();
  });

  it("shows the name and the photo of a tapped colour", async () => {
    const user = userEvent.setup();
    renderSwatches();

    await user.click(screen.getByRole("button", { name: "Show Green Lotus" }));

    expect(screen.getByText("Green Lotus")).toBeInTheDocument();
    expect(screen.getByTestId("asked-photo")).toHaveTextContent(images[2]);

    await user.click(screen.getByRole("button", { name: "Show Red Tropical" }));

    expect(screen.getByText("Red Tropical")).toBeInTheDocument();
    expect(screen.queryByText("Green Lotus")).not.toBeInTheDocument();
    expect(screen.getByTestId("asked-photo")).toHaveTextContent(images[5]);
  });

  it("does not pick colours: no count, no check mark, no Clear, nothing saved", async () => {
    const user = userEvent.setup();
    const { container } = render(
      <ProductPageStateProvider>
        <ProductColorSwatches options={options} />
      </ProductPageStateProvider>,
    );

    await user.click(screen.getByRole("button", { name: "Show Green Lotus" }));
    await user.click(screen.getByRole("button", { name: "Show Blue Lotus" }));

    expect(screen.queryByText(/pick/i)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Clear" })).not.toBeInTheDocument();
    expect(container.querySelector("svg")).toBeNull();
    expect(container.querySelector("[aria-pressed]")).toBeNull();
    expect(localStorage.length).toBe(0);
  });
});
