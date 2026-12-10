/**
 * Funnel events: plain counts of what happens on the site, kept in our own database.
 * No cookies, no visitor id, no IP address, no name, no phone number.
 * This file is shared by the browser and the server, so it must stay free of server-only code.
 */

export const funnelEventNames = [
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
] as const;

export type FunnelEventName = (typeof funnelEventNames)[number];

/** The buying steps in order, for the step-to-step conversion row. */
export const funnelSteps: FunnelEventName[] = [
  "page_view",
  "view_item",
  "add_to_order",
  "open_order",
  "begin_checkout",
  "submit_order",
  "order_placed",
];

export type FunnelEvent = {
  event: FunnelEventName;
  productId: string | null;
  source: string | null;
  path: string | null;
};

export const maxFunnelBodyBytes = 1024;
const maxTextLength = 60;
const productIdPattern = /^[A-Za-z0-9-]{1,20}$/;

export function isFunnelEventName(value: unknown): value is FunnelEventName {
  return typeof value === "string" && (funnelEventNames as readonly string[]).includes(value);
}

/** Style numbers such as "3003 V-3" have spaces; the stored id uses "-" instead. */
export function toFunnelProductId(value: unknown): string | null {
  if (typeof value !== "string" && typeof value !== "number") return null;
  const id = String(value).trim().replace(/\s+/g, "-");
  return productIdPattern.test(id) ? id : null;
}

function cleanSource(value: unknown): string | null {
  if (typeof value !== "string") return null;
  // Letters, numbers, dot, dash and underscore only: enough for "facebook", "google.com" or "direct".
  const source = value.trim().toLowerCase().replace(/[^a-z0-9._-]/g, "").slice(0, maxTextLength);
  return source || null;
}

function cleanPath(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const path = value.trim().split(/[?#]/)[0];
  // One leading slash only: "//host" is another website, not a page here.
  if (!path.startsWith("/") || path.startsWith("//")) return null;
  // Pages here are plain letters, numbers and dashes. Anything else is not ours to keep.
  if (!/^[A-Za-z0-9/_.~%-]+$/.test(path)) return null;
  return path.slice(0, maxTextLength);
}

/**
 * Checks one event sent by the browser. Returns null when it must be dropped.
 * A bad optional field is dropped on its own; the event is still counted.
 */
export function parseFunnelEvent(value: unknown): FunnelEvent | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;

  const event = Reflect.get(value, "event");
  if (!isFunnelEventName(event)) return null;

  return {
    event,
    productId: toFunnelProductId(Reflect.get(value, "productId")),
    source: cleanSource(Reflect.get(value, "source")),
    path: cleanPath(Reflect.get(value, "path")),
  };
}

/** Reads the raw request body. Null when it is too big, not JSON, or not a known event. */
export function parseFunnelBody(body: string): FunnelEvent | null {
  if (typeof body !== "string" || body.length === 0) return null;
  if (new TextEncoder().encode(body).length > maxFunnelBodyBytes) return null;

  try {
    return parseFunnelEvent(JSON.parse(body));
  } catch {
    return null;
  }
}

const botPattern =
  /(?<!cu)bot\b|bot\/|crawl|spider|slurp|preview|headless|lighthouse|pagespeed|gtmetrix|pingdom|uptime|monitor|scrape|python-requests|curl\/|wget\/|axios\/|node-fetch|go-http-client|facebookexternalhit|whatsapp\/|telegram|bingpreview|google-inspectiontool|chrome-lighthouse|phantomjs|playwright|puppeteer|selenium/i;

/** True for crawlers, link previews, monitors and scripts. An empty user agent counts as a bot. */
export function isBotUserAgent(userAgent: string | null | undefined) {
  if (!userAgent || userAgent.trim().length < 10) return true;
  return botPattern.test(userAgent);
}

/** The day in Sri Lanka (UTC+5:30, no daylight saving), as "2026-12-14". */
export function sriLankaDay(date: Date) {
  return new Date(date.getTime() + 5.5 * 60 * 60 * 1000).toISOString().slice(0, 10);
}
