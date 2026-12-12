import { hasTrackingConsent, toGa4EcommerceEvent, trackMetaEvent } from "@/lib/ad-tracking";
import { sourceCookieName } from "@/lib/attribution";
import { type FunnelEventName, isFunnelEventName, toFunnelProductId } from "@/lib/funnel-events";

type AnalyticsProperties = Record<string, unknown>;

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

const funnelEndpoint = "/api/events";
const campaignSourceKey = "city-fashion:funnel-campaign";

let campaignSource = "";
let cachedFallbackSource: string | null = null;

function cleanSource(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9._-]/g, "").slice(0, 60);
}

function readCookie(name: string) {
  const match = document.cookie.split("; ").find((entry) => entry.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.slice(name.length + 1)) : "";
}

/** Keep only the first coarse campaign code for this tab, with no visitor ID. */
function firstCampaignSource() {
  if (campaignSource) return campaignSource;

  const taggedSource = cleanSource(new URLSearchParams(window.location.search).get("utm_source") ?? "");
  try {
    campaignSource = cleanSource(window.sessionStorage.getItem(campaignSourceKey) ?? "");
    if (campaignSource) return campaignSource;
    if (taggedSource) window.sessionStorage.setItem(campaignSourceKey, taggedSource);
  } catch {
    // If storage is unavailable, keep the campaign while this page remains loaded.
  }

  campaignSource = taggedSource;
  return campaignSource;
}

/** Use the campaign, then a saved channel, external referrer, or direct. */
function trafficSource() {
  const campaign = firstCampaignSource();
  if (campaign) return campaign;
  if (cachedFallbackSource) return cachedFallbackSource;

  let source = "";
  try {
    const channel = cleanSource(readCookie(sourceCookieName));
    if (channel && channel !== "direct" && channel !== "referral") source = channel;

    if (!source && document.referrer) {
      const host = new URL(document.referrer).hostname.replace(/^www\./, "");
      if (host && host !== window.location.hostname.replace(/^www\./, "")) source = cleanSource(host);
    }
  } catch {
    // A blocked cookie or an odd referrer must never stop the page.
  }

  cachedFallbackSource = source || "direct";
  return cachedFallbackSource;
}

/**
 * Counts one funnel step in our own database. Works without cookie consent because it
 * sends no cookies of its own, no visitor id and no personal data: only the event name,
 * the style number, a coarse source and the page path.
 */
export function trackFunnelEvent(event: FunnelEventName, options: { productId?: unknown } = {}) {
  if (typeof window === "undefined") return;

  try {
    const path = window.location.pathname;
    if (path.startsWith("/admin")) return;

    const productId = toFunnelProductId(options.productId);
    const body = JSON.stringify({
      event,
      ...(productId ? { productId } : {}),
      source: trafficSource(),
      path: path.slice(0, 60),
    });

    if (typeof navigator.sendBeacon === "function" && navigator.sendBeacon(funnelEndpoint, body)) return;

    if (typeof fetch === "function") {
      void fetch(funnelEndpoint, {
        method: "POST",
        body,
        keepalive: true,
        headers: { "Content-Type": "text/plain;charset=UTF-8" },
      }).catch(() => undefined);
    }
  } catch {
    // Measurement must never break the shop.
  }
}

/** The order number goes to Google unless the visitor turned measurement off. */
function forGoogle(properties: AnalyticsProperties) {
  if (!("transaction_id" in properties) || hasTrackingConsent()) return properties;
  const { transaction_id: _orderNumber, ...rest } = properties;
  return rest;
}

/**
 * Sends one site event to every place that counts it:
 * - Google Analytics, under its consent mode. Site events named differently from GA4's ecommerce
 *   events are sent a second time under the standard name (add_to_cart, purchase).
 * - Meta Pixel, unless the visitor turned measurement off.
 * - Our own funnel counts, always (no cookies, no personal data).
 */
export function trackAnalyticsEvent(name: string, properties: AnalyticsProperties = {}) {
  if (typeof window === "undefined") {
    return;
  }

  window.gtag?.("event", name, {
    ...forGoogle(properties),
    transport_type: "beacon",
  });

  const standard = toGa4EcommerceEvent(name, properties);
  if (standard) {
    window.gtag?.("event", standard.name, { ...forGoogle(standard.params), transport_type: "beacon" });
  }

  trackMetaEvent(name, properties);

  if (isFunnelEventName(name)) {
    trackFunnelEvent(name, { productId: properties.item_id });
  }
}

export function trackAnalyticsEventBeforeNavigation(
  name: string,
  properties: AnalyticsProperties,
  destination: string,
) {
  if (typeof window === "undefined") {
    return;
  }

  let fallbackId: number | undefined;
  let hasNavigated = false;

  const navigate = () => {
    if (hasNavigated) {
      return;
    }

    hasNavigated = true;

    if (fallbackId !== undefined) {
      window.clearTimeout(fallbackId);
    }

    window.location.assign(destination);
  };

  if (isFunnelEventName(name)) {
    trackFunnelEvent(name, { productId: properties.item_id });
  }
  trackMetaEvent(name, properties);

  if (!window.gtag) {
    navigate();
    return;
  }

  window.gtag("event", name, {
    ...properties,
    event_callback: navigate,
    event_timeout: 1500,
    transport_type: "beacon",
  });

  fallbackId = window.setTimeout(navigate, 1700);
}
