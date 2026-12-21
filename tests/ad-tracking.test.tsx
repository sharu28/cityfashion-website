import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ConsentAwareMetaPixel, CookieConsent } from "@/components/cookie-consent";
import {
  consentStorageKey,
  ecommerceProperties,
  metaPixelId,
  startMetaPixel,
  toGa4EcommerceEvent,
  toMetaEvent,
  trackMetaEvent,
  trackMetaPageView,
} from "@/lib/ad-tracking";
import { trackAnalyticsEvent } from "@/lib/analytics";

let pathname = "/";
vi.mock("next/navigation", () => ({ usePathname: () => pathname }));

const pixelScripts = () => document.querySelectorAll("script[src*='connect.facebook.net']");
// The pixel file is added once the page has loaded and the browser is idle, a moment after start-up.
const tick = () => act(async () => void (await new Promise((resolve) => setTimeout(resolve, 5))));
const flush = async () => {
  await tick();
  await tick();
};

/** Stands in for the loaded pixel, so calls can be read. */
function fakePixel() {
  const fbq = vi.fn();
  window.fbq = fbq as unknown as Window["fbq"];
  return fbq;
}

const order = ecommerceProperties(
  [
    { id: "445", name: "Style 445 Lungi Top Set", priceLkr: 1950, quantity: 12 },
    { id: "1390", name: "Style 1390", priceLkr: 1500, quantity: 6 },
  ],
  32400,
);

beforeEach(() => {
  pathname = "/";
  window.localStorage.clear();
  window.history.replaceState(null, "", "/");
  delete window.fbq;
  delete window._fbq;
  delete window.gtag;
  pixelScripts().forEach((script) => script.remove());
});

afterEach(() => window.history.replaceState(null, "", "/"));

describe("event mapping", () => {
  it("uses the documented pixel id by default", () => {
    expect(metaPixelId).toBe("722127903874114");
  });

  it("builds items, value and currency from the order lines", () => {
    expect(order).toEqual({
      currency: "LKR",
      value: 32400,
      items: [
        { item_id: "445", item_name: "Style 445 Lungi Top Set", price: 1950, quantity: 12 },
        { item_id: "1390", item_name: "Style 1390", price: 1500, quantity: 6 },
      ],
    });
    expect(ecommerceProperties([{ id: "1390", priceLkr: 1500, quantity: 6 }]).value).toBe(9000);
    expect(ecommerceProperties([{ id: "ask", priceLkr: null, quantity: 6 }])).toEqual({
      currency: "LKR",
      items: [{ item_id: "ask", quantity: 6 }],
    });
  });

  it("maps each site event to its Meta standard event", () => {
    const one = ecommerceProperties([{ id: "1390", name: "Style 1390", priceLkr: 1500, quantity: 1 }]);

    expect(toMetaEvent("view_item", { item_id: "1390", ...one })).toEqual({
      name: "ViewContent",
      params: {
        content_ids: ["1390"],
        content_type: "product",
        contents: [{ id: "1390", quantity: 1, item_price: 1500 }],
        value: 1500,
        currency: "LKR",
      },
    });
    expect(toMetaEvent("add_to_order", { item_id: "1390", ...one })?.name).toBe("AddToCart");
    expect(toMetaEvent("begin_checkout", order)).toMatchObject({
      name: "InitiateCheckout",
      params: { content_ids: ["445", "1390"], content_type: "product", num_items: 18, value: 32400, currency: "LKR" },
    });
    expect(toMetaEvent("whatsapp_click", { item_id: "1390" })).toEqual({
      name: "Contact",
      params: { content_ids: ["1390"], content_type: "product" },
    });
    expect(toMetaEvent("whatsapp_click")).toEqual({ name: "Contact", params: {} });
  });

  it("sends Purchase with the product total and the public order number as the event id", () => {
    expect(toMetaEvent("order_placed", { transaction_id: "1001", ...order })).toEqual({
      name: "Purchase",
      eventId: "1001",
      params: {
        content_ids: ["445", "1390"],
        content_type: "product",
        contents: [
          { id: "445", quantity: 12, item_price: 1950 },
          { id: "1390", quantity: 6, item_price: 1500 },
        ],
        num_items: 18,
        value: 32400,
        currency: "LKR",
      },
    });
  });

  it("sends nothing to Meta for other events, and never passes extra fields through", () => {
    for (const name of ["page_view", "open_order", "submit_order", "order_error", "offer_click", "toString"]) {
      expect(toMetaEvent(name, order)).toBeNull();
    }
    const event = toMetaEvent("order_placed", {
      ...order,
      transaction_id: "1001",
      customerName: "Nimali",
      whatsappPhone: "0771234567",
    });
    expect(JSON.stringify(event)).not.toMatch(/Nimali|0771234567|customer|phone/i);
  });

  it("gives GA4 its standard ecommerce names", () => {
    expect(toGa4EcommerceEvent("add_to_order", { item_id: "1390", value: 9000, items: order.items })).toEqual({
      name: "add_to_cart",
      params: { currency: "LKR", value: 9000, items: order.items },
    });
    expect(toGa4EcommerceEvent("order_placed", { transaction_id: "1001", ...order })).toEqual({
      name: "purchase",
      params: { currency: "LKR", value: 32400, transaction_id: "1001", items: order.items },
    });
    // These two already carry the GA4 standard name.
    expect(toGa4EcommerceEvent("view_item", order)).toBeNull();
    expect(toGa4EcommerceEvent("begin_checkout", order)).toBeNull();
  });
});

describe("Meta Pixel and cookie consent", () => {
  it("loads the pixel on the first page view with no choice saved, and sends PageView", async () => {
    render(<ConsentAwareMetaPixel />);
    await flush();

    expect(pixelScripts()).toHaveLength(1);
    const calls = window.fbq!.queue!.map((call) => [...call]);
    expect(calls).toContainEqual(["init", metaPixelId]);
    expect(calls).toContainEqual(["consent", "grant"]);
    expect(calls.filter((call) => call[1] === "PageView")).toHaveLength(1);
  });

  it("keeps an event sent before the layout starts the pixel, instead of dropping it", async () => {
    // A product page can send ViewContent before the layout's pixel effect runs.
    trackAnalyticsEvent("view_item", { item_id: "1390" });
    render(<ConsentAwareMetaPixel />);
    await flush();

    expect(pixelScripts()).toHaveLength(1);
    const calls = window.fbq!.queue!.map((call) => [...call]);
    expect(calls.filter((call) => call[0] === "init")).toHaveLength(1);
    expect(calls).toContainEqual(["track", "ViewContent", expect.objectContaining({ content_ids: ["1390"] })]);
    expect(calls.filter((call) => call[1] === "PageView")).toHaveLength(1);
  });

  it("loads nothing and makes no pixel call after the visitor turned it off", async () => {
    window.localStorage.setItem(consentStorageKey, "declined");

    expect(startMetaPixel()).toBe(false);
    render(<ConsentAwareMetaPixel />);
    await flush();
    trackMetaPageView();
    trackAnalyticsEvent("add_to_order", { item_id: "1390" });
    trackAnalyticsEvent("order_placed", { transaction_id: "1001", ...order });

    expect(window.fbq).toBeUndefined();
    expect(pixelScripts()).toHaveLength(0);

    // Even a pixel already on the page gets no calls.
    const fbq = fakePixel();
    trackMetaEvent("view_item", { item_id: "1390" });
    expect(fbq).not.toHaveBeenCalled();
  });

  it("loads the pixel with the id only, then sends one PageView per page", async () => {
    window.localStorage.setItem(consentStorageKey, "accepted");
    const { rerender } = render(<ConsentAwareMetaPixel />);
    await flush();

    expect(pixelScripts()).toHaveLength(1);
    const calls = () => window.fbq!.queue!.map((call) => [...call]);
    // No advanced matching: init gets the pixel id and no user data.
    expect(calls()).toContainEqual(["init", metaPixelId]);
    expect(calls().filter((call) => call[0] === "init")).toHaveLength(1);
    expect(calls().filter((call) => call[1] === "PageView")).toHaveLength(1);

    pathname = "/products/style-1390";
    rerender(<ConsentAwareMetaPixel />);
    await flush();
    expect(calls().filter((call) => call[1] === "PageView")).toHaveLength(2);
    expect(pixelScripts()).toHaveLength(1);
  });

  it("stops when the visitor taps Turn off, and starts again with OK", async () => {
    const user = userEvent.setup();
    render(
      <>
        <CookieConsent />
        <ConsentAwareMetaPixel />
      </>,
    );
    await flush();
    // On by default: loaded with no tap.
    expect(pixelScripts()).toHaveLength(1);
    const calls = () => window.fbq!.queue!.map((call) => [...call]);
    expect(calls().filter((call) => call[1] === "PageView")).toHaveLength(1);

    trackAnalyticsEvent("order_placed", { transaction_id: "1001", ...order });
    expect(calls()).toContainEqual(["track", "Purchase", expect.objectContaining({ value: 32400, currency: "LKR" }), { eventID: "1001" }]);

    // The small cookie button opens the choice card.
    await user.click(screen.getByRole("button", { name: "Cookie choices" }));
    await user.click(screen.getByRole("button", { name: "Turn off" }));
    await flush();
    expect(window.localStorage.getItem(consentStorageKey)).toBe("declined");
    expect(calls()).toContainEqual(["consent", "revoke"]);
    const before = calls().length;

    trackAnalyticsEvent("add_to_order", { item_id: "1390" });
    trackMetaPageView();
    expect(calls()).toHaveLength(before);

    await act(async () => void window.dispatchEvent(new Event("cityfashion:open-cookie-settings")));
    await user.click(screen.getByRole("button", { name: "OK" }));
    await flush();
    expect(calls().slice(before)).toContainEqual(["consent", "grant"]);
    expect(calls().filter((call) => call[1] === "PageView")).toHaveLength(2);
    expect(pixelScripts()).toHaveLength(1);
  });

  it("never measures the owner dashboard", async () => {
    window.localStorage.setItem(consentStorageKey, "accepted");
    const fbq = fakePixel();
    pathname = "/admin/orders";
    window.history.replaceState(null, "", "/admin/orders");

    render(<ConsentAwareMetaPixel />);
    await flush();
    trackMetaEvent("whatsapp_click");

    expect(fbq).not.toHaveBeenCalled();
  });
});

describe("Google Analytics ecommerce events", () => {
  it("sends the site event and the GA4 standard event, and keeps our own count", () => {
    const gtag = vi.fn();
    window.gtag = gtag;
    const beacon = vi.fn((_url: string, _body: string) => true);
    Object.defineProperty(navigator, "sendBeacon", { configurable: true, writable: true, value: beacon });

    trackAnalyticsEvent("order_placed", { transaction_id: "1001", ...order });

    expect(gtag).toHaveBeenCalledWith("event", "order_placed", expect.objectContaining({ value: 32400 }));
    expect(gtag).toHaveBeenCalledWith(
      "event",
      "purchase",
      expect.objectContaining({ transaction_id: "1001", value: 32400, currency: "LKR", items: order.items }),
    );
    expect(JSON.parse(String(beacon.mock.calls[0][1]))).toMatchObject({ event: "order_placed" });
  });

  it("keeps the order number from Google when the visitor turned measurement off, and still counts the order ourselves", () => {
    window.localStorage.setItem(consentStorageKey, "declined");
    const gtag = vi.fn();
    window.gtag = gtag;
    const beacon = vi.fn((_url: string, _body: string) => true);
    Object.defineProperty(navigator, "sendBeacon", { configurable: true, writable: true, value: beacon });

    trackAnalyticsEvent("order_placed", { transaction_id: "1001", ...order });

    const purchase = gtag.mock.calls.find((call) => call[1] === "purchase")!;
    expect(purchase[2]).toMatchObject({ value: 32400, currency: "LKR" });
    for (const call of gtag.mock.calls) expect(call[2]).not.toHaveProperty("transaction_id");
    expect(beacon).toHaveBeenCalledOnce();
  });
});
