/**
 * Meta Pixel and Google Analytics ecommerce events.
 *
 * Rules:
 * - Measurement is on by default. The Meta Pixel loads on the first page view, unless the visitor
 *   turned it off on the cookie card ("declined"). The owner's dashboard is never measured.
 * - No advanced matching: nothing here ever sends a name, a phone number or any other personal data.
 * - Only style numbers, style names, pieces, prices in LKR and the public order number are sent.
 */

export const consentStorageKey = "cityfashion_cookie_consent";

const defaultMetaPixelId = "722127903874114";

/** Set NEXT_PUBLIC_META_PIXEL_ID to another pixel id, or to "off" to switch the pixel off. */
export const metaPixelId = (() => {
  const value = process.env.NEXT_PUBLIC_META_PIXEL_ID?.trim() || defaultMetaPixelId;
  return /^\d+$/.test(value) ? value : "";
})();

type Properties = Record<string, unknown>;

type FbqFunction = {
  (...args: unknown[]): void;
  callMethod?: (...args: unknown[]) => void;
  queue?: unknown[][];
  push?: unknown;
  loaded?: boolean;
  version?: string;
};

declare global {
  interface Window {
    fbq?: FbqFunction;
    _fbq?: FbqFunction;
  }
}

export type TrackedLine = {
  id: string;
  name?: string;
  priceLkr: number | null | undefined;
  quantity: number;
};

/** The shared shape every ecommerce event starts from: GA4 `items`, a total `value` and the currency. */
export function ecommerceProperties(lines: TrackedLine[], totalLkr?: number) {
  const items = lines.map((line) => ({
    item_id: line.id,
    ...(line.name ? { item_name: line.name } : {}),
    ...(typeof line.priceLkr === "number" && line.priceLkr > 0 ? { price: line.priceLkr } : {}),
    quantity: line.quantity,
  }));
  const value = totalLkr ?? lines.reduce((total, line) => total + (line.priceLkr ?? 0) * line.quantity, 0);

  return { currency: "LKR", ...(value > 0 ? { value } : {}), items };
}

type TrackedItem = { item_id: string; price?: number; quantity?: number };

function readItems(properties: Properties): TrackedItem[] {
  const items = Array.isArray(properties.items) ? properties.items : [];
  const found = items.flatMap((item): TrackedItem[] => {
    if (!item || typeof item !== "object") return [];
    const { item_id: id, price, quantity } = item as Record<string, unknown>;
    if (typeof id !== "string" || !id) return [];
    return [
      {
        item_id: id,
        ...(typeof price === "number" ? { price } : {}),
        ...(typeof quantity === "number" ? { quantity } : {}),
      },
    ];
  });

  if (found.length === 0 && typeof properties.item_id === "string" && properties.item_id) {
    return [{ item_id: properties.item_id }];
  }
  return found;
}

const metaEventNames: Record<string, string> = {
  view_item: "ViewContent",
  add_to_order: "AddToCart",
  begin_checkout: "InitiateCheckout",
  order_placed: "Purchase",
  whatsapp_click: "Contact",
};

export type MetaEvent = {
  name: string;
  params: Properties;
  /** Set for Purchase: the public order number, so the same order is never counted twice. */
  eventId?: string;
};

/** Site event -> Meta standard event. Null for events Meta does not get. Builds params from an allowlist only. */
export function toMetaEvent(name: string, properties: Properties = {}): MetaEvent | null {
  const metaName = Object.hasOwn(metaEventNames, name) ? metaEventNames[name] : null;
  if (!metaName) return null;

  const items = readItems(properties);
  const value = typeof properties.value === "number" && properties.value > 0 ? properties.value : null;
  const pieces = items.reduce((total, item) => total + (item.quantity ?? 0), 0);
  const params: Properties = {
    ...(items.length > 0 ? { content_ids: items.map((item) => item.item_id), content_type: "product" } : {}),
    ...(items.some((item) => item.quantity)
      ? {
          contents: items.map((item) => ({
            id: item.item_id,
            quantity: item.quantity ?? 1,
            ...(item.price ? { item_price: item.price } : {}),
          })),
        }
      : {}),
    ...(pieces > 0 && (metaName === "InitiateCheckout" || metaName === "Purchase") ? { num_items: pieces } : {}),
    ...(value ? { value, currency: "LKR" } : {}),
  };
  const orderNumber = properties.transaction_id;
  const eventId =
    metaName === "Purchase" && (typeof orderNumber === "string" || typeof orderNumber === "number") && String(orderNumber)
      ? String(orderNumber)
      : undefined;

  return { name: metaName, params, ...(eventId ? { eventId } : {}) };
}

const ga4StandardNames: Record<string, string> = {
  add_to_order: "add_to_cart",
  order_placed: "purchase",
};

/**
 * The GA4 standard ecommerce event to send next to a site event that has another name.
 * `view_item` and `begin_checkout` already use the standard names, so they need no second event.
 */
export function toGa4EcommerceEvent(name: string, properties: Properties = {}) {
  const standardName = Object.hasOwn(ga4StandardNames, name) ? ga4StandardNames[name] : null;
  if (!standardName) return null;

  const items = Array.isArray(properties.items) ? properties.items : readItems(properties);
  return {
    name: standardName,
    params: {
      currency: "LKR",
      ...(typeof properties.value === "number" ? { value: properties.value } : {}),
      ...(standardName === "purchase" && properties.transaction_id ? { transaction_id: String(properties.transaction_id) } : {}),
      items,
    },
  };
}

export type ConsentChoice = "accepted" | "declined";

// Used only when the browser blocks storage, so a choice still holds for this page.
let choiceThisPage: ConsentChoice | null = null;

/** The visitor's saved cookie choice, or null when they have not chosen. */
export function savedTrackingChoice(): ConsentChoice | null {
  try {
    const value = window.localStorage.getItem(consentStorageKey);
    return value === "accepted" || value === "declined" ? value : null;
  } catch {
    return choiceThisPage;
  }
}

export function saveTrackingChoice(choice: ConsentChoice) {
  choiceThisPage = choice;
  try {
    window.localStorage.setItem(consentStorageKey, choice);
  } catch {
    // The choice still applies for this page when storage is unavailable.
  }
}

/** On by default: true unless the visitor turned measurement off. */
export function hasTrackingConsent() {
  return savedTrackingChoice() !== "declined";
}

function onOwnerPages() {
  return window.location.pathname.startsWith("/admin");
}

/** Runs `run` once the page has fully loaded and the browser is idle. */
function afterPageLoad(run: () => void) {
  const whenIdle = () => {
    if (typeof window.requestIdleCallback === "function") window.requestIdleCallback(run, { timeout: 3000 });
    else window.setTimeout(run, 1);
  };
  if (document.readyState === "complete") whenIdle();
  else window.addEventListener("load", whenIdle, { once: true });
}

/**
 * Loads the Meta Pixel, unless the visitor turned it off. Safe to call again: the script is added once.
 * `init` gets the pixel id and nothing else, so no advanced matching data is ever passed.
 */
export function startMetaPixel() {
  if (typeof window === "undefined" || !metaPixelId || !hasTrackingConsent() || onOwnerPages()) return false;

  if (!window.fbq) {
    const fbq: FbqFunction = (...args: unknown[]) => {
      if (fbq.callMethod) fbq.callMethod(...args);
      else fbq.queue?.push(args);
    };
    fbq.push = fbq;
    fbq.loaded = true;
    fbq.version = "2.0";
    fbq.queue = [];
    window.fbq = fbq;
    window._fbq ??= fbq;

    // The pixel file (~100 KB) waits until the page and its photos have loaded, so it does not
    // compete with them on a slow phone connection. Events sent before then wait in fbq.queue.
    afterPageLoad(() => {
      const script = document.createElement("script");
      script.async = true;
      script.src = "https://connect.facebook.net/en_US/fbevents.js";
      document.head.appendChild(script);
    });

    // No automatic button-click or page-metadata events: only the events named in this file.
    fbq("set", "autoConfig", false, metaPixelId);
    fbq("init", metaPixelId);
  }

  window.fbq("consent", "grant");
  return true;
}

/** The visitor changed their mind: the pixel stops sending. */
export function stopMetaPixel() {
  if (typeof window === "undefined") return;
  window.fbq?.("consent", "revoke");
}

/**
 * True when an event may go to Meta. Starts the pixel if it is not loaded yet, so an event sent
 * before the layout starts it (for example ViewContent on the first page) is queued, not lost.
 */
function canSendToMeta() {
  if (typeof window === "undefined" || !metaPixelId || !hasTrackingConsent() || onOwnerPages()) return false;
  return Boolean(window.fbq) || startMetaPixel();
}

/** One Meta PageView. Does nothing when the visitor turned measurement off. */
export function trackMetaPageView() {
  if (!canSendToMeta()) return;
  window.fbq?.("track", "PageView");
}

/** Sends the Meta event for a site event, if there is one. Does nothing when measurement is off. */
export function trackMetaEvent(name: string, properties: Properties = {}) {
  try {
    if (!canSendToMeta()) return;
    const event = toMetaEvent(name, properties);
    if (!event) return;

    if (event.eventId) window.fbq?.("track", event.name, event.params, { eventID: event.eventId });
    else window.fbq?.("track", event.name, event.params);
  } catch {
    // Measurement must never break the shop.
  }
}
