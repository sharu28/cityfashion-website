/**
 * Offers and deals, in one place.
 *
 * The dated offer (ends at `offerEndsAt`):
 * - Free delivery on every website order placed before it ends.
 * - Buy 12 pieces of one style, get 1 extra piece free.
 *
 * Old-stock deals (not tied to the end date; edit the two maps below to change them):
 * - `dealWasPricesLkr`: price cuts. The catalog holds the price now; the map holds the old price.
 * - `bundleDeals`: "buy 6, get 6 free" styles.
 */

/** Sunday 20 December 2026, end of day in Sri Lanka. */
export const offerEndsAt = "2026-12-20T23:59:59+05:30";

const offerEndMs = Date.parse(offerEndsAt);

/** Pieces of one style that earn one free piece while the dated offer is on. */
export const FREE_PIECE_EVERY = 12;

export function isOfferActive(now: Date) {
  return now.getTime() <= offerEndMs;
}

/** Milliseconds until the offer ends. Never below zero. */
export function offerMsLeft(now: Date) {
  return Math.max(0, offerEndMs - now.getTime());
}

/** The end day in Sri Lanka, as "Sun 20 Dec". True on any day before the end, unlike "this week". */
export const offerEndLabel = (() => {
  const parts = new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "Asia/Colombo",
  }).formatToParts(new Date(offerEndMs));
  const part = (type: string) => parts.find((entry) => entry.type === type)?.value ?? "";
  return `${part("weekday")} ${part("day")} ${part("month")}`;
})();

/** "Free delivery · ends Sun 20 Dec": the one line used wherever the delivery offer is named. */
export const freeDeliveryLine = `Free delivery · ends ${offerEndLabel}`;

/** "3d 4h left". Under one day: "5h 12m left". Under one hour: "12m left". */
export function formatTimeLeft(msLeft: number) {
  const minutes = Math.max(0, Math.floor(msLeft / 60_000));
  const days = Math.floor(minutes / (24 * 60));
  const hours = Math.floor((minutes % (24 * 60)) / 60);
  const mins = minutes % 60;

  if (days > 0) return `${days}d ${hours}h left`;
  if (hours > 0) return `${hours}h ${mins}m left`;
  return `${mins}m left`;
}

function wholePieces(quantity: number) {
  return Number.isFinite(quantity) && quantity > 0 ? Math.floor(quantity) : 0;
}

export type BundleDeal = {
  /** Pieces to buy... */
  buy: number;
  /** ...to get this many more pieces free. */
  free: number;
};

/**
 * "Buy 6, get 6 free" old-stock styles, by style number.
 * To switch one off, delete its line. To switch all off, leave the map empty.
 */
export const bundleDeals: Record<string, BundleDeal> = {
  "445": { buy: 6, free: 6 },
  "266": { buy: 6, free: 6 },
};

export function bundleDealFor(productId: string): BundleDeal | null {
  return Object.hasOwn(bundleDeals, productId) ? bundleDeals[productId] : null;
}

/** "Buy 6 get 6 free" */
export function bundleDealLabel(deal: BundleDeal) {
  return `Buy ${deal.buy} get ${deal.free} free`;
}

/**
 * Free pieces for one style in an order.
 * - A bundle-deal style: `free` pieces for every `buy` pieces, whether or not the dated offer is on.
 * - Any other style: 1 for every 12 pieces, only while the dated offer is on.
 */
export function freePiecesFor(productId: string, quantity: number, offerActive: boolean) {
  const pieces = wholePieces(quantity);
  const bundle = bundleDealFor(productId);
  if (bundle) return Math.floor(pieces / bundle.buy) * bundle.free;
  return offerActive ? Math.floor(pieces / FREE_PIECE_EVERY) : 0;
}

/** Why the style earns free pieces, for staff: "buy 6 get 6 free" or "offer". Null when it earns none. */
export function freePiecesReason(productId: string, offerActive: boolean) {
  const bundle = bundleDealFor(productId);
  if (bundle) return bundleDealLabel(bundle).toLowerCase();
  return offerActive ? "buy 12 get 1 free" : null;
}

export function freePieceLabel(count: number) {
  return `${count} free ${count === 1 ? "piece" : "pieces"}`;
}

/**
 * The line shown under a style's pieces: what the shop gets now, or how many more to add.
 * Null when the style earns no free pieces at all (no bundle deal and the dated offer is over).
 */
export function freePieceMessage(productId: string, quantity: number, offerActive: boolean) {
  const bundle = bundleDealFor(productId);
  if (!bundle && !offerActive) return null;

  const pieces = wholePieces(quantity);
  const free = freePiecesFor(productId, pieces, offerActive);
  if (free > 0) return `You get ${freePieceLabel(free)}`;

  const step = bundle?.buy ?? FREE_PIECE_EVERY;
  const reward = bundle?.free ?? 1;
  return `Add ${step - (pieces % step)} more to get ${freePieceLabel(reward)}`;
}

/**
 * Price before the cut, per piece, for old-stock price-cut deals, by style number.
 * The price now is the style's real selling price in the catalog (data/product-overrides.json).
 */
export const dealWasPricesLkr: Record<string, number> = {
  "1205": 1850,
  "1750": 2275,
  "1540": 1950,
  "1950": 1650,
  "3042": 3450,
  "3017": 3450,
  "4060": 1600,
  "1630": 1500,
  "2035": 1800,
  "1490": 1700,
  "4070": 1500,
};

export type DealSaving = {
  wasLkr: number;
  nowLkr: number;
  saveLkr: number;
};

type PricedStyle = {
  id: string;
  unitPriceLkr: number | null | undefined;
};

/** Was, now and saving for a style. Null when there is no real saving to show. */
export function dealSaving(product: PricedStyle): DealSaving | null {
  const wasLkr = Object.hasOwn(dealWasPricesLkr, product.id) ? dealWasPricesLkr[product.id] : undefined;
  const nowLkr = product.unitPriceLkr;

  if (
    typeof wasLkr !== "number" ||
    typeof nowLkr !== "number" ||
    !Number.isInteger(nowLkr) ||
    nowLkr <= 0 ||
    wasLkr <= nowLkr
  ) {
    return null;
  }

  return { wasLkr, nowLkr, saveLkr: wasLkr - nowLkr };
}

/** The biggest saving a piece across the given styles. 0 when none has a saving. */
export function maxDealSaving(products: PricedStyle[]) {
  return products.reduce((max, product) => Math.max(max, dealSaving(product)?.saveLkr ?? 0), 0);
}

/** The biggest price cut across the given styles as a whole percent, rounded down so the claim is never too big. */
export function maxDealPercentOff(products: PricedStyle[]) {
  return products.reduce((max, product) => {
    const saving = dealSaving(product);
    return saving ? Math.max(max, Math.floor((saving.saveLkr / saving.wasLkr) * 100)) : max;
  }, 0);
}

/** The deal claim for a style's label: "BUY 6 GET 6 FREE", "SAVE Rs. 550", or null for a plain deal. */
export function dealClaim(product: PricedStyle) {
  const bundle = bundleDealFor(product.id);
  if (bundle) return bundleDealLabel(bundle).toUpperCase();
  const saving = dealSaving(product);
  return saving ? `SAVE Rs. ${saving.saveLkr.toLocaleString("en-LK")}` : null;
}

/** Deals band order: bundle deals first, then the biggest saving, then plain deals. */
export function compareDeals(a: PricedStyle, b: PricedStyle) {
  const rank = (product: PricedStyle) => (bundleDealFor(product.id) ? 0 : dealSaving(product) ? 1 : 2);
  return rank(a) - rank(b) || (dealSaving(b)?.saveLkr ?? 0) - (dealSaving(a)?.saveLkr ?? 0);
}
