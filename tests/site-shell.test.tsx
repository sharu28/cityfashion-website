import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { CategoryTabs } from "@/components/category-tabs";
import { OrderCartProvider } from "@/components/order-cart-provider";
import { SiteHeader } from "@/components/site-header";
import { WhatsAppFloat } from "@/components/whatsapp-float";

vi.mock("next/navigation", () => ({ usePathname: () => "/" }));

describe("site shell", () => {
  it("renders the wordmark and an order link with the style count", () => {
    render(
      <OrderCartProvider>
        <SiteHeader />
      </OrderCartProvider>,
    );

    expect(screen.getByRole("link", { name: /City Fashion home/ })).toHaveAttribute("href", "/");
    expect(decodeURIComponent(screen.getByAltText("City Fashion").getAttribute("src") ?? "")).toContain(
      "/brand/mannequin-icon.png",
    );
    const orderLink = screen.getByRole("link", { name: /Order, 0 styles/ });
    expect(orderLink).toHaveAttribute("href", "/order");
  });

  it("the menu button opens a full menu, and search opens in the header", async () => {
    const { fireEvent, within } = await import("@testing-library/react");
    render(
      <OrderCartProvider>
        <SiteHeader />
      </OrderCartProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Open menu" }));
    const menu = screen.getByRole("dialog", { name: "Menu" });
    expect(menu.parentElement).toBe(document.body);
    expect(within(menu).getByRole("link", { name: /Frocks/ })).toHaveAttribute("href", "/category/frocks");

    fireEvent.click(screen.getAllByRole("button", { name: "Close menu" })[0]);
    fireEvent.click(screen.getByRole("button", { name: "Search styles" }));
    fireEvent.change(screen.getByRole("searchbox", { name: "Search styles" }), { target: { value: "4125" } });
    expect(await screen.findByRole("link", { name: /Style 4125/ })).toHaveAttribute("href", expect.stringContaining("/products/"));
  });

  it("category tabs mark the active category", () => {
    render(<CategoryTabs activeSlug="frocks" />);

    expect(screen.getByRole("link", { name: "Frocks" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "All styles" })).toHaveAttribute("href", "/#all-styles");
  });

  it("whatsapp float links to the shop number", () => {
    render(<WhatsAppFloat />);

    const link = screen.getByRole("link", { name: "Chat on WhatsApp" });
    expect(link.getAttribute("href")).toContain("wa.me/94761949852");
  });
});
