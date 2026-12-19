import { createHash } from "node:crypto";

import { describe, expect, it, vi } from "vitest";

import {
  buildMetaPurchaseEvent,
  createMetaConversionsSender,
  hashPhoneForMeta,
  readCookie,
} from "@/lib/meta-conversions";
import { submitOrder } from "@/lib/order-service";

const order = {
  publicNumber: 1001,
  productTotalLkr: 9000,
  createdAt: "2026-12-19T10:00:00.000Z",
  whatsappPhone: "+94742216040",
  items: [{ productId: "1390", unitPriceLkr: 1500, quantity: 6 }],
};

const sha = (value: string) => createHash("sha256").update(value).digest("hex");

describe("Meta Conversions API", () => {
  it("hashes the phone as digits with the country code and never sends it raw", () => {
    expect(hashPhoneForMeta("+94742216040")).toBe(sha("94742216040"));

    const event = buildMetaPurchaseEvent(order, {
      ipAddress: "203.0.113.5",
      userAgent: "Mozilla/5.0",
      fbp: "fb.1.1.123",
      fbc: "fb.1.1.abc",
      sourceUrl: "https://cityfashion.shop/order",
    });

    expect(event).toMatchObject({
      event_name: "Purchase",
      event_id: "1001",
      event_time: 1797674400,
      action_source: "website",
      event_source_url: "https://cityfashion.shop/order",
      user_data: {
        ph: [sha("94742216040")],
        country: [sha("lk")],
        client_ip_address: "203.0.113.5",
        client_user_agent: "Mozilla/5.0",
        fbp: "fb.1.1.123",
        fbc: "fb.1.1.abc",
      },
      custom_data: {
        currency: "LKR",
        value: 9000,
        content_ids: ["1390"],
        contents: [{ id: "1390", quantity: 6, item_price: 1500 }],
        num_items: 6,
      },
    });
    expect(JSON.stringify(event)).not.toContain("742216040\"");
    expect(JSON.stringify(event)).not.toContain("+94");
  });

  it("is off without an access token", () => {
    expect(createMetaConversionsSender({}, { accessToken: "", pixelId: "1" })).toBeUndefined();
  });

  it("posts one Purchase to the pixel and reports Meta errors", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response("{}", { status: 200 }));
    const sender = createMetaConversionsSender(
      { ipAddress: "203.0.113.5" },
      { accessToken: "token", pixelId: "722127903874114", testEventCode: "TEST1", fetch: fetchMock },
    );
    await sender!.sendPurchase(order);

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://graph.facebook.com/v24.0/722127903874114/events?access_token=token");
    const body = JSON.parse(init.body);
    expect(body.test_event_code).toBe("TEST1");
    expect(body.data).toHaveLength(1);
    expect(body.data[0].event_id).toBe("1001");

    fetchMock.mockResolvedValueOnce(new Response("bad token", { status: 400 }));
    await expect(sender!.sendPurchase(order)).rejects.toThrow("400: bad token");
  });

  it("reads Meta's cookies from the Cookie header", () => {
    const header = "a=1; _fbp=fb.1.1.123; _fbc=fb.1.1.abc=x";
    expect(readCookie(header, "_fbp")).toBe("fb.1.1.123");
    expect(readCookie(header, "_fbc")).toBe("fb.1.1.abc=x");
    expect(readCookie(header, "_missing")).toBeUndefined();
    expect(readCookie(null, "_fbp")).toBeUndefined();
  });

  it("sends new orders only, and a Meta failure never blocks the order", async () => {
    const created = {
      id: "4bb7dcf4-6e9f-4ad1-a284-028d99751818",
      publicNumber: 1001,
      reference: "CF-1001",
      productTotalLkr: 9000,
      createdAt: "2026-12-19T10:00:00.000Z",
      duplicate: false,
    };
    const dependencies = (duplicate: boolean) => ({
      catalog: [{ id: "1390", slug: "style-1390", title: "Style 1390", unitPriceLkr: 1500 }],
      identityHash: "hash",
      notifier: { sendNewOrder: vi.fn().mockResolvedValue(undefined) },
      repository: { create: vi.fn().mockResolvedValue({ ...created, duplicate }) },
      conversions: { sendPurchase: vi.fn().mockRejectedValue(new Error("meta down")) },
      now: () => new Date("2027-01-10T10:00:00+05:30"),
    });
    const payload = {
      customerName: "Nimali",
      whatsappNumber: "0742216040",
      idempotencyKey: "9b0c79fd-cf5c-4eef-b44f-6dbf8353e75e",
      items: [{ productSlug: "style-1390", quantity: 6 }],
    };
    vi.spyOn(console, "error").mockImplementation(() => {});

    const fresh = dependencies(false);
    await expect(submitOrder(payload, fresh)).resolves.toMatchObject({ publicNumber: 1001 });
    expect(fresh.conversions.sendPurchase).toHaveBeenCalledWith({
      publicNumber: 1001,
      productTotalLkr: 9000,
      createdAt: "2026-12-19T10:00:00.000Z",
      whatsappPhone: "+94742216040",
      items: [{ productId: "1390", unitPriceLkr: 1500, quantity: 6 }],
    });

    const repeat = dependencies(true);
    await submitOrder(payload, repeat);
    expect(repeat.conversions.sendPurchase).not.toHaveBeenCalled();
  });
});
