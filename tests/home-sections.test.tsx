import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import Home from "@/app/page";
import { OrderCartProvider } from "@/components/order-cart-provider";
import { OrderSizesProvider } from "@/components/order-sizes-provider";
import { isDealProduct, newStylesOnly, retailerDeals } from "@/lib/catalog";
import { bundleDealFor, compareDeals, maxDealPercentOff } from "@/lib/offer";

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

  it("keeps deals out of the hero and the new arrivals grid", () => {
    const { container } = renderHome();
    const dealLinks = retailerDeals.map((product) => `/products/${product.slug}`);
    const hrefs = (root: Element | null) =>
      [...(root?.querySelectorAll("a[href^='/products/']") ?? [])].map((link) => link.getAttribute("href"));

    const hero = screen.getByRole("heading", { level: 1 }).closest("section");
    const heroLinks = hrefs(hero);
    const gridLinks = hrefs(container.querySelector("#new-arrivals"));
    expect(heroLinks.length).toBeGreaterThan(0);
    expect(gridLinks.length).toBeGreaterThan(0);
    for (const href of dealLinks) {
      expect(heroLinks).not.toContain(href);
      expect(gridLinks).not.toContain(href);
    }
    expect(newStylesOnly.some(isDealProduct)).toBe(false);
    expect(screen.getAllByRole("button", { name: /^Show style \d of / }).length).toBe(
      Math.min(5, newStylesOnly.filter((product) => product.coverImage).length),
    );
  });

  it("puts the deals band right under the category tabs, with the clearance link in it", () => {
    const { container } = renderHome();
    const band = container.querySelector("#retailer-deals");
    if (retailerDeals.length === 0) {
      expect(band).toBeNull();
      return;
    }

    const arrivals = container.querySelector("#new-arrivals")!;
    expect(band!.compareDocumentPosition(arrivals) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.queryByText("Clearance picks for your shop")).not.toBeInTheDocument();
    const clearance = screen.getByRole("link", { name: "See all clearance" });
    expect(clearance).toHaveAttribute("href", "/clearance");
    expect(band).toContainElement(clearance);
    const marquee = band!.querySelector("[data-deal-claims]")!;
    expect(band!.querySelector(".marquee")).toBeNull();
    expect(marquee.textContent).not.toMatch(/this week|ends sunday/i);
    if (retailerDeals.some((deal) => bundleDealFor(deal.id))) expect(marquee).toHaveTextContent(/^Buy 6 get 6 free/);
    if (maxDealPercentOff(retailerDeals) > 0) {
      expect(marquee).toHaveTextContent(`Up to ${maxDealPercentOff(retailerDeals)}% off old stock`);
    }
    // The band shows deals in the catalog's deal order: buy 6 get 6 first, then the biggest saving.
    const bandLinks = [...band!.querySelectorAll("a[href^='/products/']")].map((link) => link.getAttribute("href"));
    expect([...new Set(bandLinks)]).toEqual(retailerDeals.map((deal) => `/products/${deal.slug}`));
    expect([...retailerDeals].sort(compareDeals)).toEqual(retailerDeals);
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
