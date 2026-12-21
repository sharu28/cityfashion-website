import { createHash } from "node:crypto";

import { metaPixelId } from "@/lib/ad-tracking";

/**
 * Meta Conversions API: the server sends the same Purchase the browser pixel sends, so Meta still
 * counts orders when an ad blocker or iPhone privacy setting stops the pixel.
 *
 * Rules:
 * - Only for buyers who did not turn measurement off (the order page sends its cookie choice).
 * - The WhatsApp number is SHA-256 hashed here before it leaves the server. The name is never sent.
 * - The event id is the public order number, the same id the pixel uses, so Meta counts it once.
 * - Off when META_CAPI_ACCESS_TOKEN is not set. A failure never blocks the order.
 */

const graphApiVersion = "v24.0";

export type MetaPurchase = {
  publicNumber: number;
  productTotalLkr: number;
  createdAt: string;
  whatsappPhone: string;
  items: Array<{ productId: string; unitPriceLkr: number; quantity: number }>;
};

export type MetaRequestContext = {
  ipAddress?: string;
  userAgent?: string;
  /** Meta's browser cookie `_fbp`. */
  fbp?: string;
  /** Meta's ad-click cookie `_fbc`. */
  fbc?: string;
  /** The page the order was placed from. */
  sourceUrl?: string;
};

export type MetaConversionsSender = {
  sendPurchase(order: MetaPurchase): Promise<void>;
};

function sha256(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

/** Meta wants the phone as digits with the country code, no "+" or spaces, before hashing. */
export function hashPhoneForMeta(e164Phone: string) {
  return sha256(e164Phone.replace(/\D/g, ""));
}

export function buildMetaPurchaseEvent(order: MetaPurchase, context: MetaRequestContext) {
  const createdSeconds = Math.floor(new Date(order.createdAt).getTime() / 1000);
  const pieces = order.items.reduce((total, item) => total + item.quantity, 0);

  return {
    event_name: "Purchase",
    event_time: Number.isFinite(createdSeconds) ? createdSeconds : Math.floor(Date.now() / 1000),
    event_id: String(order.publicNumber),
    action_source: "website",
    ...(context.sourceUrl ? { event_source_url: context.sourceUrl } : {}),
    user_data: {
      ph: [hashPhoneForMeta(order.whatsappPhone)],
      country: [sha256("lk")],
      ...(context.ipAddress ? { client_ip_address: context.ipAddress } : {}),
      ...(context.userAgent ? { client_user_agent: context.userAgent } : {}),
      ...(context.fbp ? { fbp: context.fbp } : {}),
      ...(context.fbc ? { fbc: context.fbc } : {}),
    },
    custom_data: {
      currency: "LKR",
      value: order.productTotalLkr,
      content_type: "product",
      content_ids: order.items.map((item) => item.productId),
      contents: order.items.map((item) => ({
        id: item.productId,
        quantity: item.quantity,
        item_price: item.unitPriceLkr,
      })),
      num_items: pieces,
    },
  };
}

export function createMetaConversionsSender(
  context: MetaRequestContext,
  options: {
    accessToken?: string;
    pixelId?: string;
    testEventCode?: string;
    fetch?: typeof fetch;
  } = {},
): MetaConversionsSender | undefined {
  const accessToken = options.accessToken ?? process.env.META_CAPI_ACCESS_TOKEN?.trim();
  const pixelId = options.pixelId ?? metaPixelId;
  if (!accessToken || !pixelId) return undefined;

  const testEventCode = options.testEventCode ?? process.env.META_CAPI_TEST_EVENT_CODE?.trim();
  const send = options.fetch ?? fetch;

  return {
    async sendPurchase(order) {
      const response = await send(
        `https://graph.facebook.com/${graphApiVersion}/${pixelId}/events?access_token=${encodeURIComponent(accessToken)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            data: [buildMetaPurchaseEvent(order, context)],
            ...(testEventCode ? { test_event_code: testEventCode } : {}),
          }),
        },
      );
      if (!response.ok) {
        // Meta's error text names the problem (bad token, bad field). It never echoes the token.
        throw new Error(`Meta Conversions API returned ${response.status}: ${(await response.text()).slice(0, 300)}`);
      }
    },
  };
}

/** Reads one cookie from a request's Cookie header. */
export function readCookie(cookieHeader: string | null, name: string) {
  if (!cookieHeader) return undefined;
  for (const part of cookieHeader.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) {
      const value = rest.join("=").trim();
      return value || undefined;
    }
  }
  return undefined;
}
