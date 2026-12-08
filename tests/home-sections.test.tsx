import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import Home from "@/app/page";
import { OrderCartProvider } from "@/components/order-cart-provider";
import { OrderSizesProvider } from "@/components/order-sizes-provider";
import { retailerDeals } from "@/lib/catalog";

vi.mock("next/navigation", () => ({ usePathname: () => "/" }));

function renderHome() {
  return render(
    <OrderCartProvider>
      <OrderSizesProvider>
        <Home />
      </OrderSizesProvider>
    </OrderCartProvider>,
  );
}

// The home page renders the whole catalog, which can take over 5 s in jsdom when the suite runs in parallel.
describe("home page", { timeout: 15_000 }, () => {
  it("shows new arrivals and all styles", () => {
    const { container } = renderHome();

    expect(screen.getByRole("heading", { name: "New arrivals" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "All styles" })).toBeInTheDocument();
    expect(container.querySelector("#all-styles")).not.toBeNull();
    expect(screen.getByRole("link", { name: "Shop new styles" })).toHaveAttribute("href", "#new-arrivals");
  });

  it("shows the deals section only when deals exist", () => {
    renderHome();

    const heading = screen.queryByRole("heading", { name: "Deals for shops" });
    if (retailerDeals.length > 0) {
      expect(heading).toBeInTheDocument();
    } else {
      expect(heading).not.toBeInTheDocument();
    }
  });
});
