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

/** Worked out once per page load, so every event of a visit reports the same source. */
let cachedSource: string | null = null;

function cleanSource(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9._-]/g, "").slice(0, 60);
}

function readCookie(name: string) {
  const match = document.cookie.split("; ").find((entry) => entry.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.slice(name.length + 1)) : "";
}

/**
 * A coarse traffic source, never a person:
 * 1. utm_source on the page address, e.g. "facebook"
 * 2. the channel the attribution tracker saved on an earlier visit ("meta", "organic", "influencer", "outreach")
 * 3. the website that linked here, e.g. "google.com"
 * 4. "direct"
 */
function trafficSource() {
  if (cachedSource) return cachedSource;

  let source = "";
  try {
    source = cleanSource(new URLSearchParams(window.location.search).get("utm_source") ?? "");

    if (!source) {
      const channel = cleanSource(readCookie(sourceCookieName));
      if (channel && channel !== "direct" && channel !== "referral") source = channel;
    }

    if (!source && document.referrer) {
      const host = new URL(document.referrer).hostname.replace(/^www\./, "");
      if (host && host !== window.location.hostname.replace(/^www\./, "")) source = cleanSource(host);
    }
  } catch {
    // A blocked cookie or an odd referrer must never stop the page.
  }

  cachedSource = source || "direct";
  return cachedSource;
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

export function trackAnalyticsEvent(name: string, properties: AnalyticsProperties = {}) {
  if (typeof window === "undefined") {
    return;
  }

  window.gtag?.("event", name, {
    ...properties,
    transport_type: "beacon",
  });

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
