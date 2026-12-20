import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const beacon = vi.fn((_url: string, _body: string) => true);

async function loadAnalytics() {
  // Reload the page module without clearing the tab’s session storage.
  vi.resetModules();
  return import("@/lib/analytics");
}

function sent(index = 0) {
  return JSON.parse(String(beacon.mock.calls[index][1])) as Record<string, unknown>;
}

function clearSourceCookie() {
  document.cookie = "cf_source=; Max-Age=0; Path=/";
}

beforeEach(() => {
  beacon.mockClear();
  Object.defineProperty(navigator, "sendBeacon", { configurable: true, writable: true, value: beacon });
  clearSourceCookie();
  window.sessionStorage.clear();
  window.localStorage.clear();
  window.history.replaceState(null, "", "/");
  delete window.gtag;
});

afterEach(() => {
  clearSourceCookie();
  window.sessionStorage.clear();
  window.localStorage.clear();
  window.history.replaceState(null, "", "/");
});

describe("funnel tracking in the browser", () => {
  it("posts the event, path and a direct source, with no cookie consent needed", async () => {
    const { trackFunnelEvent } = await loadAnalytics();
    window.history.replaceState(null, "", "/order?placed=CF-1001");

    trackFunnelEvent("page_view");

    expect(beacon).toHaveBeenCalledOnce();
    expect(beacon.mock.calls[0][0]).toBe("/api/events");
    expect(sent()).toEqual({ event: "page_view", source: "direct", path: "/order" });
  });

  it("uses utm_source first", async () => {
    document.cookie = "cf_source=meta; Path=/";
    window.history.replaceState(null, "", "/?utm_source=WhatsApp%20Blast&utm_medium=chat");
    const { trackFunnelEvent } = await loadAnalytics();

    trackFunnelEvent("page_view");

    expect(sent().source).toBe("whatsappblast");
  });

  it("keeps the landing campaign through a fresh checkout page load", async () => {
    document.cookie = "cf_source=meta; Path=/";
    window.history.replaceState(null, "", "/?utm_source=tdvz&utm_medium=qr");
    const landing = await loadAnalytics();
    landing.trackFunnelEvent("page_view");

    window.history.replaceState(null, "", "/products/style-x");
    landing.trackAnalyticsEvent("add_to_order", { item_id: "1205" });

    window.history.replaceState(null, "", "/order");
    const checkout = await loadAnalytics();
    checkout.trackFunnelEvent("begin_checkout");
    checkout.trackFunnelEvent("order_placed");

    expect(beacon.mock.calls.map((_, index) => sent(index).source)).toEqual([
      "tdvz", "tdvz", "tdvz", "tdvz",
    ]);
  });

  it("keeps the campaign for 7 days in a new tab, and a newer code replaces it", async () => {
    window.history.replaceState(null, "", "/?utm_source=w3my");
    (await loadAnalytics()).trackFunnelEvent("page_view");

    window.sessionStorage.clear();
    window.history.replaceState(null, "", "/order");
    (await loadAnalytics()).trackFunnelEvent("order_placed");

    window.history.replaceState(null, "", "/?utm_source=gh7h");
    (await loadAnalytics()).trackFunnelEvent("page_view");

    expect(beacon.mock.calls.map((_, index) => sent(index).source)).toEqual(["w3my", "w3my", "gh7h"]);
  });

  it("forgets a campaign older than 7 days", async () => {
    window.localStorage.setItem(
      "city-fashion:funnel-campaign",
      JSON.stringify({ code: "w3my", at: Date.now() - 8 * 24 * 60 * 60 * 1000 }),
    );
    (await loadAnalytics()).trackFunnelEvent("page_view");

    expect(sent().source).toBe("direct");
  });

  it("marks a staff phone as staff until it is turned off", async () => {
    window.history.replaceState(null, "", "/?staff=1");
    (await loadAnalytics()).trackFunnelEvent("page_view");

    window.history.replaceState(null, "", "/order?utm_source=tdvz");
    (await loadAnalytics()).trackFunnelEvent("order_placed");

    window.history.replaceState(null, "", "/?staff=0");
    (await loadAnalytics()).trackFunnelEvent("page_view");

    expect(beacon.mock.calls.map((_, index) => sent(index).source)).toEqual(["staff", "staff", "direct"]);
  });

  it("falls back to the channel the attribution tracker saved", async () => {
    document.cookie = "cf_source=meta; Path=/";
    const { trackFunnelEvent } = await loadAnalytics();

    trackFunnelEvent("page_view");

    expect(sent().source).toBe("meta");
  });

  it("sends gtag and the funnel event together, with the style number", async () => {
    const gtag = vi.fn();
    window.gtag = gtag;
    const { trackAnalyticsEvent } = await loadAnalytics();
    window.history.replaceState(null, "", "/products/style-x");

    trackAnalyticsEvent("add_to_order", { item_id: "3003 V-3", quantity: 6 });

    expect(gtag).toHaveBeenCalledWith("event", "add_to_order", expect.objectContaining({ item_id: "3003 V-3" }));
    expect(sent()).toEqual({ event: "add_to_order", productId: "3003-V-3", source: "direct", path: "/products/style-x" });
  });

  it("works when gtag is missing, and skips names that are not funnel events", async () => {
    const { trackAnalyticsEvent } = await loadAnalytics();

    trackAnalyticsEvent("view_item", { item_id: "1390" });
    trackAnalyticsEvent("something_else", {});

    expect(beacon).toHaveBeenCalledOnce();
    expect(sent().event).toBe("view_item");
  });

  it("never sends from the owner dashboard", async () => {
    const { trackFunnelEvent } = await loadAnalytics();
    window.history.replaceState(null, "", "/admin/orders");

    trackFunnelEvent("page_view");

    expect(beacon).not.toHaveBeenCalled();
  });

  it("falls back to fetch with keepalive when the beacon is refused", async () => {
    beacon.mockReturnValueOnce(false);
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetchMock);
    const { trackFunnelEvent } = await loadAnalytics();

    trackFunnelEvent("offer_click");

    expect(fetchMock).toHaveBeenCalledWith("/api/events", expect.objectContaining({ method: "POST", keepalive: true }));
    vi.unstubAllGlobals();
  });

  it("sends generate_lead once per order, with style and pieces and no funnel call", async () => {
    const gtag = vi.fn();
    window.gtag = gtag;
    const { trackGenerateLead } = await loadAnalytics();

    trackGenerateLead({ style: "4125", pieces: 12 }, "CF-1001");
    trackGenerateLead({ style: "4125", pieces: 12 }, "CF-1001");
    trackGenerateLead({ style: "4130", pieces: 6 }, "CF-1002");

    const leadCalls = gtag.mock.calls.filter(([kind, name]) => kind === "event" && name === "generate_lead");
    expect(leadCalls).toHaveLength(2);
    expect(leadCalls[0][2]).toEqual(expect.objectContaining({ style: "4125", pieces: 12 }));
    expect(beacon).not.toHaveBeenCalled();
  });
});
