import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { OrderCartProvider } from "@/components/order-cart-provider";
import { OrderPage } from "@/components/order-page";
import { OrderSizesProvider } from "@/components/order-sizes-provider";

const offer = { active: true, timeLeft: "3d 4h left" as string | null };
vi.mock("@/lib/use-offer-clock", () => ({ useOfferClock: () => offer }));

const beacon = vi.fn((_url: string, _body: string) => true);
const eventNames = () => beacon.mock.calls.map((call) => (JSON.parse(String(call[1])) as { event: string }).event);

const sizedSlug = "style-1390-printed-long-frock";
const plainSlug = "style-1710";

function renderOrder(entries: Array<{ productSlug: string; quantity: number }>) {
  localStorage.setItem("city-fashion-order-cart-v1", JSON.stringify(entries));
  return render(
    <OrderCartProvider>
      <OrderSizesProvider>
        <OrderPage />
      </OrderSizesProvider>
    </OrderCartProvider>,
  );
}

function summaryValue(label: string) {
  return screen.getByText(label, { selector: "dt" }).nextElementSibling;
}

beforeEach(() => {
  offer.active = true;
  localStorage.clear();
  window.history.replaceState(null, "", "/order");
  beacon.mockClear();
  Object.defineProperty(navigator, "sendBeacon", { configurable: true, writable: true, value: beacon });
});

afterEach(() => vi.unstubAllGlobals());

describe("OrderPage during the offer", () => {
  it("shows free delivery, free pieces and the note on each style", async () => {
    const plain = (await import("@/lib/catalog")).allProducts.find((product) => product.slug === plainSlug);
    renderOrder([
      { productSlug: sizedSlug, quantity: 6 },
      ...(plain ? [{ productSlug: plainSlug, quantity: 24 }] : []),
    ]);

    await screen.findByRole("heading", { name: "Check your styles" });
    expect(summaryValue("Delivery")).toHaveTextContent("Free · ends Sun 20 Dec");
    expect(summaryValue("Free pieces")).toHaveTextContent(plain ? "2" : "0");
    expect(screen.getByText("Add 6 more to get 1 free piece")).toBeInTheDocument();
    if (plain) expect(screen.getByText("You get 2 free pieces")).toBeInTheDocument();
    expect(screen.getAllByText(/No payment now/).length).toBeGreaterThan(0);
  });

  it("hides the offer lines once the offer is over", async () => {
    offer.active = false;
    renderOrder([{ productSlug: sizedSlug, quantity: 6 }]);

    await screen.findByRole("heading", { name: "Check your styles" });
    expect(screen.queryByText(/^Free · ends/)).not.toBeInTheDocument();
    expect(screen.queryByText("Free pieces")).not.toBeInTheDocument();
    expect(screen.queryByText(/free piece/)).not.toBeInTheDocument();
    expect(screen.getByText("No payment now. We call you.")).toBeInTheDocument();
  });

  it("puts the two boxes right under the styles and the no-payment line under Place order", async () => {
    renderOrder([{ productSlug: sizedSlug, quantity: 6 }]);
    await screen.findByRole("heading", { name: "Check your styles" });

    const lastStyle = screen.getAllByRole("article").at(-1)!;
    const name = screen.getByLabelText("Name");
    const phone = screen.getByLabelText("WhatsApp number");
    const total = screen.getByText("Product total");
    const button = screen.getByRole("button", { name: "Place order" });
    const note = screen.getByText("No payment now. We call you.");
    const moreStyles = screen.getByRole("link", { name: "Continue shopping" });
    const follows = (first: Element, second: Element) =>
      Boolean(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING);

    // Phone order of the page: styles, name, number, total, button, note, then the way back.
    for (const [first, second] of [
      [lastStyle, name],
      [name, phone],
      [phone, total],
      [total, button],
      [button, note],
      [note, moreStyles],
    ] as const) {
      expect(follows(first, second)).toBe(true);
    }
    expect(button.nextElementSibling).toBe(note);
    // Still only the two fields.
    expect(screen.getAllByRole("textbox").filter((box) => box.closest("form"))).toHaveLength(2);
  });

  it("counts begin_checkout when the buyer taps the WhatsApp number box first", async () => {
    const user = userEvent.setup();
    renderOrder([{ productSlug: sizedSlug, quantity: 6 }]);
    await screen.findByRole("heading", { name: "Check your styles" });

    await user.click(screen.getByLabelText("WhatsApp number"));
    await user.click(screen.getByLabelText("Name"));

    expect(eventNames().filter((name) => name === "begin_checkout")).toHaveLength(1);
  });

  it("keeps the checkout to two fields with phone-friendly settings", async () => {
    renderOrder([{ productSlug: sizedSlug, quantity: 6 }]);
    await screen.findByRole("heading", { name: "Check your styles" });

    const form = screen.getByRole("button", { name: "Place order" }).closest("form")!;
    expect(within(form).getAllByRole("textbox")).toHaveLength(2);
    const name = screen.getByLabelText("Name");
    expect(name).toHaveAttribute("autocomplete", "name");
    expect(name).toHaveAttribute("autocapitalize", "words");
    const phone = screen.getByLabelText("WhatsApp number");
    expect(phone).toHaveAttribute("type", "tel");
    expect(phone).toHaveAttribute("inputmode", "tel");
    expect(phone).toHaveAttribute("autocomplete", "tel");
  });

  it("says what to fix next to each field and does not call the server", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const user = userEvent.setup();
    renderOrder([{ productSlug: sizedSlug, quantity: 6 }]);
    await screen.findByRole("heading", { name: "Check your styles" });

    await user.click(screen.getByRole("button", { name: "Place order" }));

    expect(screen.getByText("Enter your name")).toBeInTheDocument();
    expect(screen.getByText("Enter your WhatsApp number")).toBeInTheDocument();
    expect(screen.getByLabelText(/^Name/)).toHaveFocus();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(eventNames()).toContain("order_error");
    expect(eventNames()).not.toContain("submit_order");

    await user.type(screen.getByLabelText(/^Name/), "Nimali");
    await user.type(screen.getByLabelText(/^WhatsApp number/), "0112345");
    await user.click(screen.getByRole("button", { name: "Place order" }));

    expect(screen.queryByText("Enter your name")).not.toBeInTheDocument();
    expect(screen.getByText("Enter a mobile number with 10 digits, like 077 123 4567")).toBeInTheDocument();
    expect(screen.getByLabelText(/^WhatsApp number/)).toHaveAttribute("aria-invalid", "true");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("counts each checkout step once and shows the offer on the confirmation", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        id: "4bb7dcf4-6e9f-4ad1-a284-028d99751818",
        publicNumber: 1001,
        reference: "CF-1001",
        productTotalLkr: 18000,
        createdAt: "2026-12-15T10:00:00.000Z",
        duplicate: false,
        weekOffer: true,
      }),
    });
    vi.stubGlobal("fetch", fetchMock);
    const user = userEvent.setup();
    renderOrder([{ productSlug: sizedSlug, quantity: 6 }]);
    await screen.findByRole("heading", { name: "Check your styles" });
    // 6 more pieces of size M: 12 in all, so 1 free piece.
    for (let index = 0; index < 6; index += 1) {
      await user.click(screen.getByRole("button", { name: "Add one piece, size M" }));
    }
    expect(screen.getByText("You get 1 free piece")).toBeInTheDocument();

    await user.type(screen.getByLabelText("Name"), "Nimali");
    await user.type(screen.getByLabelText("WhatsApp number"), "0742216040");
    await user.click(screen.getByLabelText("Name"));
    await user.click(screen.getByRole("button", { name: "Place order" }));

    expect(await screen.findByRole("heading", { level: 1, name: "Thank you, Nimali" })).toBeVisible();
    expect(screen.getByText("Free delivery · 1 free piece")).toBeVisible();
    expect(screen.getByText("+ 1 free piece")).toBeVisible();
    const message = new URL(screen.getByRole("link", { name: "Send my order on WhatsApp" }).getAttribute("href")!).searchParams.get("text")!;
    expect(message).toContain("Free delivery · ends Sun 20 Dec");
    expect(message).toContain("+ 1 free piece");

    const names = eventNames();
    for (const name of ["open_order", "begin_checkout", "submit_order", "order_placed"]) {
      expect(names.filter((entry) => entry === name)).toHaveLength(1);
    }
    expect(names).not.toContain("order_error");
    // Only the order itself goes through fetch, and no event carries the name or number.
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(JSON.stringify(beacon.mock.calls)).not.toMatch(/Nimali|0742216040/);
  });

  it("counts a server failure as order_error", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 503, json: async () => ({}) }));
    const user = userEvent.setup();
    renderOrder([{ productSlug: sizedSlug, quantity: 6 }]);
    await screen.findByRole("heading", { name: "Check your styles" });

    await user.type(screen.getByLabelText("Name"), "Nimali");
    await user.type(screen.getByLabelText("WhatsApp number"), "0742216040");
    await user.click(screen.getByRole("button", { name: "Place order" }));

    expect(await screen.findByText(/We could not place your order/)).toBeVisible();
    expect(eventNames()).toEqual(expect.arrayContaining(["submit_order", "order_error"]));
    expect(eventNames()).not.toContain("order_placed");
  });
});
