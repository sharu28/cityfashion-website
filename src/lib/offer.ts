/**
 * The week offer, in one place.
 *
 * - Free delivery on every website order placed before the offer ends.
 * - Buy 12 pieces of one style, get 1 extra piece free.
 * - Deal styles show a "was" price. That is a price cut, so it does not end with the offer.
 */

/** Sunday 20 December 2026, end of day in Sri Lanka. */
export const offerEndsAt = "2026-12-20T23:59:59+05:30";

const offerEndMs = Date.parse(offerEndsAt);

/** Pieces of one style that earn one free piece. */
export const FREE_PIECE_EVERY = 12;

export function isOfferActive(now: Date) {
  return now.getTime() <= offerEndMs;
}

/** Milliseconds until the offer ends. Never below zero. */
export function offerMsLeft(now: Date) {
  return Math.max(0, offerEndMs - now.getTime());
}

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

/** Free pieces for one style: 1 for every 12 pieces. */
export function freePieces(quantity: number) {
  return Math.floor(wholePieces(quantity) / FREE_PIECE_EVERY);
}

/** How many more pieces of the style are needed for the next free piece. */
export function piecesToNextFreePiece(quantity: number) {
  return FREE_PIECE_EVERY - (wholePieces(quantity) % FREE_PIECE_EVERY);
}

export function freePieceLabel(count: number) {
  return `${count} free ${count === 1 ? "piece" : "pieces"}`;
}

/** The line shown under a style's pieces: what the shop gets now, or how many more to add. */
export function freePieceMessage(quantity: number) {
  const free = freePieces(quantity);
  if (free > 0) return `You get ${freePieceLabel(free)}`;
  return `Add ${piecesToNextFreePiece(quantity)} more to get 1 free piece`;
}

/**
 * Old price per piece for deal styles, by style number.
 * OWNER: these are estimates. Please confirm each one before the offer goes live.
 */
export const dealWasPricesLkr: Record<string, number> = {
  "1400": 1600,
  "3144": 2650,
  "3129": 2550,
  "3124": 2650,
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
