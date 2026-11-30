import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { OrderPage } from "@/components/order-page";
import { OrderCartProvider } from "@/components/order-cart-provider";
import { OrderSizesProvider } from "@/components/order-sizes-provider";

const storageKey = "city-fashion-order-cart-v1";
const sizesKey = "city-fashion-order-sizes-v1";
const productSlug = "style-1390-printed-long-frock";

function renderWith(entries: Array<{ productSlug: string; quantity: number }>) {
  localStorage.setItem(storageKey, JSON.stringify(entries));
  return render(
    <OrderCartProvider>
      <OrderSizesProvider>
        <OrderPage />
      </OrderSizesProvider>
    </OrderCartProvider>,
  );
}

function renderOrderPage() {
  return renderWith([{ productSlug, quantity: 6 }]);
}

describe("OrderPage", () => {
  beforeEach(() => {
    localStorage.clear();
    window.history.replaceState(null, "", "/order");
  });
  afterEach(() => vi.unstubAllGlobals());

  it("shows the placed order again after a refresh", async () => {
    localStorage.setItem(
      "city-fashion-placed-order-v1",
      JSON.stringify({
        reference: "CF-1002",
        productTotalLkr: 9000,
        createdAt: "2026-09-02T10:00:00.000Z",
        customerName: "Nimali",
        whatsappPhone: "+94742216040",
        items: [
          {
            productSlug,
            productId: "1390",
            title: "Style 1390 Printed Long Frock",
            coverImage: null,
            unitPriceLkr: 1500,
            quantity: 6,
            lineTotalLkr: 9000,
            // Saved by the old page, when buyers could pick colours. It is no longer shown or sent.
            colors: ["Blue Teal", "Rust Cream"],
          },
        ],
      }),
    );
    window.history.replaceState(null, "", "/order?placed=CF-1002");
    renderWith([]);

    expect(await screen.findByText("CF-1002")).toBeVisible();
    expect(screen.getByText("074 221 6040")).toBeVisible();
    expect(screen.queryByText("Your order is empty")).toBeNull();
    expect(screen.queryByText(/Blue Teal/)).toBeNull();
    const sendLink = screen.getByRole("link", { name: "Send my order on WhatsApp" });
    expect(new URL(sendLink.getAttribute("href")!).searchParams.get("text")).not.toMatch(/Blue Teal|colour/i);
  });

  it("does not show an old order when the link names a different one", async () => {
    localStorage.setItem(
      "city-fashion-placed-order-v1",
      JSON.stringify({ reference: "CF-1002", productTotalLkr: 0, createdAt: "", customerName: "A", whatsappPhone: "", items: [] }),
    );
    window.history.replaceState(null, "", "/order?placed=CF-9999");
    renderWith([]);

    expect(await screen.findByText("Your order is empty")).toBeVisible();
  });

  it("submits only name, phone, idempotency key, and cart lines with their sizes", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        id: "4bb7dcf4-6e9f-4ad1-a284-028d99751818",
        publicNumber: 1001,
        reference: "CF-1001",
        productTotalLkr: 9000,
        createdAt: "2026-09-02T10:00:00.000Z",
        duplicate: false,
      }),
    });
    vi.stubGlobal("fetch", fetchMock);
    const user = userEvent.setup();
    // Colour picks left in the browser by the old product page. They must not show or be sent.
    localStorage.setItem("city-fashion-order-colors-v1", JSON.stringify({ [productSlug]: ["Blue Teal", "Rust Cream"] }));
    renderOrderPage();

    await screen.findByText("Style 1390 Printed Long Frock");
    expect(screen.queryByText(/colour/i)).toBeNull();
    await user.type(screen.getByLabelText("Name"), "Nimali");
    await user.type(screen.getByLabelText("WhatsApp number"), "0742216040");
    await user.click(screen.getByRole("button", { name: "Place order" }));

    expect(await screen.findByRole("heading", { level: 1, name: "Thank you, Nimali" })).toBeVisible();
    expect(screen.getByText("Your order is placed.")).toBeVisible();
    expect(screen.getByText("CF-1001")).toBeVisible();
    // The buyer can check the number staff will call and the styles they ordered.
    expect(screen.getByText("074 221 6040")).toBeVisible();
    expect(screen.getByText("Style 1390 Printed Long Frock")).toBeVisible();
    expect(screen.getByText("M 1, L 2, XL 2, 2XL 1")).toBeVisible();
    expect(screen.getByText("Delivery not included")).toBeVisible();
    expect(window.location.search).toBe("?placed=CF-1001");
    const sendLink = screen.getByRole("link", { name: "Send my order on WhatsApp" });
    const message = new URL(sendLink.getAttribute("href")!).searchParams.get("text")!;
    expect(message).toContain("I placed order CF-1001.");
    expect(message).toContain("- Style 1390 Printed Long Frock: 6 pcs (M 1, L 2, XL 2, 2XL 1) = Rs. 9,000");
    expect(message).toContain("Name: Nimali");
    expect(message).not.toMatch(/colour|Blue Teal/i);
    expect(screen.queryByText(/Blue Teal/)).toBeNull();
    expect(screen.getByRole("link", { name: "Message us on WhatsApp" })).toHaveAttribute(
      "href",
      expect.stringContaining("CF-1001"),
    );
    const [, options] = fetchMock.mock.calls[0];
    expect(JSON.parse(String(options.body))).toEqual({
      customerName: "Nimali",
      whatsappNumber: "0742216040",
      idempotencyKey: expect.stringMatching(/^[0-9a-f-]{36}$/),
      // Nothing was changed, so the style goes with its starter mix of sizes.
      items: [
        {
          productSlug,
          quantity: 6,
          sizes: [
            { size: "M", quantity: 1 },
            { size: "L", quantity: 2 },
            { size: "XL", quantity: 2 },
            { size: "2XL", quantity: 1 },
          ],
        },
      ],
    });
    expect(localStorage.getItem(storageKey)).toBe("[]");
  });

  it("keeps the cart and shows recovery copy when submission fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        json: async () => ({
          message:
            "We could not place your order. Your items are still saved. Try again or message us on WhatsApp.",
        }),
      }),
    );
    const user = userEvent.setup();
    renderOrderPage();

    await screen.findByText("Style 1390 Printed Long Frock");
    await user.type(screen.getByLabelText("Name"), "Nimali");
    await user.type(screen.getByLabelText("WhatsApp number"), "0742216040");
    await user.click(screen.getByRole("button", { name: "Place order" }));

    expect(await screen.findByText(/We could not place your order/)).toBeVisible();
    expect(screen.getByText("Style 1390 Printed Long Frock")).toBeVisible();
    await waitFor(() => expect(localStorage.getItem(storageKey)).toContain(productSlug));
  });

  it("lists sizes inline for a sized style", async () => {
    localStorage.setItem(sizesKey, JSON.stringify({ [productSlug]: { M: 1, L: 2, XL: 2, "2XL": 1 } }));
    renderOrderPage();

    expect(await screen.findByRole("heading", { name: "Check your styles" })).toBeInTheDocument();
    expect(screen.getByText("M 1 · L 2 · XL 2 · 2XL 1")).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Quantity, size L" })).toHaveValue("2");
  });

  it("saves a size change straight to the order", async () => {
    const user = userEvent.setup();
    renderOrderPage();

    await user.click(await screen.findByRole("button", { name: "Add one piece, size M" }));

    await waitFor(() => expect(localStorage.getItem(storageKey)).toContain('"quantity":7'));
    expect(screen.getByText("M 2 · L 2 · XL 2 · 2XL 1")).toBeInTheDocument();
  });

  it("keeps showing the saved sizes while a change is under 6", async () => {
    const user = userEvent.setup();
    renderOrderPage();

    await user.click(await screen.findByRole("button", { name: "Remove one piece, size M" }));

    expect(screen.getByText("Minimum 6 pieces for this style")).toBeInTheDocument();
    expect(screen.getByText("M 1 · L 2 · XL 2 · 2XL 1")).toBeInTheDocument();
    expect(localStorage.getItem(storageKey)).toContain('"quantity":6');
  });

  it("blocks placing the order while a size change is under 6", async () => {
    const user = userEvent.setup();
    renderOrderPage();

    await user.click(await screen.findByRole("button", { name: "Remove one piece, size M" }));

    expect(screen.getByRole("button", { name: "Place order" })).toBeDisabled();
    expect(screen.getByText("Each style needs 6 pieces or more before you place the order.")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Add one piece, size L" }));

    expect(screen.getByRole("button", { name: "Place order" })).toBeEnabled();
    expect(screen.queryByText("Each style needs 6 pieces or more before you place the order.")).not.toBeInTheDocument();
  });

  it("keeps the single quantity control for a style without sizes", async () => {
    const user = userEvent.setup();
    renderWith([{ productSlug: "style-1710", quantity: 6 }]);

    await user.click(await screen.findByRole("button", { name: "Add one piece" }));

    expect(screen.getByRole("textbox", { name: "Quantity" })).toHaveValue("7");
    await waitFor(() => expect(localStorage.getItem(storageKey)).toContain('"quantity":7'));
  });

  it("shows a way back to the styles when the order is empty", async () => {
    renderWith([]);

    expect(await screen.findByText("Your order is empty")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Browse styles" })).toBeInTheDocument();
    expect(screen.getAllByRole("article").length).toBeGreaterThan(0);
  });
});
