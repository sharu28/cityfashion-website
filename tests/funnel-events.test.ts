// @vitest-environment node
import { describe, expect, it } from "vitest";

import {
  funnelEventNames,
  isBotUserAgent,
  parseFunnelBody,
  parseFunnelEvent,
  sriLankaDay,
  toFunnelProductId,
} from "@/lib/funnel-events";

describe("funnel event validation", () => {
  it("accepts every event on the list", () => {
    expect(funnelEventNames).toEqual([
      "page_view",
      "view_item",
      "add_to_order",
      "open_order",
      "begin_checkout",
      "submit_order",
      "order_placed",
      "order_error",
      "whatsapp_click",
      "offer_click",
    ]);
    for (const event of funnelEventNames) {
      expect(parseFunnelEvent({ event })).toEqual({ event, productId: null, source: null, path: null });
    }
  });

  it("drops events that are not on the list or not an object", () => {
    expect(parseFunnelEvent({ event: "purchase" })).toBeNull();
    expect(parseFunnelEvent({ event: "PAGE_VIEW" })).toBeNull();
    expect(parseFunnelEvent({ event: 5 })).toBeNull();
    expect(parseFunnelEvent({})).toBeNull();
    expect(parseFunnelEvent(null)).toBeNull();
    expect(parseFunnelEvent("page_view")).toBeNull();
    expect(parseFunnelEvent([{ event: "page_view" }])).toBeNull();
  });

  it("keeps a clean product id, source and path", () => {
    expect(
      parseFunnelEvent({ event: "add_to_order", productId: "3003-V-3", source: "Facebook", path: "/products/style-1" }),
    ).toEqual({ event: "add_to_order", productId: "3003-V-3", source: "facebook", path: "/products/style-1" });
  });

  it("drops a bad product id but still counts the event", () => {
    for (const productId of ["", "a".repeat(21), "12;DROP", "<script>", "ab/cd", 1.5, {}, null]) {
      expect(parseFunnelEvent({ event: "view_item", productId })).toMatchObject({ event: "view_item", productId: null });
    }
    expect(parseFunnelEvent({ event: "view_item", productId: "a".repeat(20) })?.productId).toBe("a".repeat(20));
  });

  it("turns spaces in a style number into dashes", () => {
    expect(toFunnelProductId("3003 V-3")).toBe("3003-V-3");
    expect(toFunnelProductId(" 1390 ")).toBe("1390");
    expect(toFunnelProductId(1390)).toBe("1390");
    expect(toFunnelProductId(undefined)).toBeNull();
  });

  it("cuts the source to 60 safe characters", () => {
    expect(parseFunnelEvent({ event: "page_view", source: "x".repeat(200) })?.source).toHaveLength(60);
    expect(parseFunnelEvent({ event: "page_view", source: "news letter!<b>" })?.source).toBe("newsletterb");
    expect(parseFunnelEvent({ event: "page_view", source: "   " })?.source).toBeNull();
    expect(parseFunnelEvent({ event: "page_view", source: 7 })?.source).toBeNull();
  });

  it("removes the query string from the path and needs a leading slash", () => {
    expect(parseFunnelEvent({ event: "page_view", path: "/order?placed=CF-1001&name=Nimali" })?.path).toBe("/order");
    expect(parseFunnelEvent({ event: "page_view", path: "/#retailer-deals" })?.path).toBe("/");
    expect(parseFunnelEvent({ event: "page_view", path: "order" })?.path).toBeNull();
    expect(parseFunnelEvent({ event: "page_view", path: "https://evil.example/x" })?.path).toBeNull();
    expect(parseFunnelEvent({ event: "page_view", path: "//evil.example/x" })?.path).toBeNull();
    expect(parseFunnelEvent({ event: "page_view", path: "/a b<script>" })?.path).toBeNull();
    expect(parseFunnelEvent({ event: "page_view", path: `/${"p".repeat(100)}` })?.path).toHaveLength(60);
  });

  it("keeps no other fields, such as a name or phone number", () => {
    const event = parseFunnelEvent({
      event: "order_placed",
      customerName: "Nimali",
      whatsappNumber: "0771234567",
      userAgent: "x",
    });
    expect(event).toEqual({ event: "order_placed", productId: null, source: null, path: null });
  });

  it("reads a JSON body up to 1 KB", () => {
    expect(parseFunnelBody(JSON.stringify({ event: "page_view", path: "/" }))).toMatchObject({ event: "page_view", path: "/" });
    expect(parseFunnelBody("")).toBeNull();
    expect(parseFunnelBody("not json")).toBeNull();
    expect(parseFunnelBody(JSON.stringify({ event: "page_view", source: "x".repeat(1100) }))).toBeNull();
    // Counted in bytes, not characters.
    expect(parseFunnelBody(JSON.stringify({ event: "page_view", source: "අ".repeat(400) }))).toBeNull();
  });

  it("spots bots, previews and scripts by user agent", () => {
    for (const agent of [
      "",
      null,
      "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
      "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)",
      "WhatsApp/2.23.20.0 A",
      "curl/8.4.0",
      "python-requests/2.31.0",
      "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/120.0 Safari/537.36",
      "Mozilla/5.0 (compatible; AhrefsBot/7.0; +http://ahrefs.com/robot/)",
    ]) {
      expect(isBotUserAgent(agent)).toBe(true);
    }
  });

  it("lets real phones and computers through", () => {
    for (const agent of [
      "Mozilla/5.0 (Linux; Android 13; SM-A135F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36",
      "Mozilla/5.0 (iPhone; CPU iPhone OS 17_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/FBIOS;FBAV/440.0]",
      "Mozilla/5.0 (Linux; Android 12; CUBOT NOTE 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/119.0 Mobile Safari/537.36",
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    ]) {
      expect(isBotUserAgent(agent)).toBe(false);
    }
  });

  it("uses the Sri Lanka day", () => {
    expect(sriLankaDay(new Date("2026-12-14T18:29:59Z"))).toBe("2026-12-14");
    expect(sriLankaDay(new Date("2026-12-14T18:30:00Z"))).toBe("2026-12-15");
  });
});
