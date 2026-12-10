import { describe, expect, it } from "vitest";

import products from "../../data/generated/products.generated.json";
import {
  bundleDealFor,
  bundleDeals,
  compareDeals,
  dealClaim,
  dealSaving,
  dealWasPricesLkr,
  formatTimeLeft,
  freeDeliveryLine,
  freePieceMessage,
  freePiecesFor,
  freePiecesReason,
  isOfferActive,
  maxDealPercentOff,
  maxDealSaving,
  offerEndLabel,
  offerEndsAt,
  offerMsLeft,
} from "@/lib/offer";

// A style with no bundle deal and no was-price.
const plainId = "no-such-style";

describe("week offer", () => {
  it("is active until the end of Sunday 20 December in Sri Lanka", () => {
    expect(offerEndsAt).toBe("2026-12-20T23:59:59+05:30");
    expect(isOfferActive(new Date("2026-12-14T09:00:00+05:30"))).toBe(true);
    expect(isOfferActive(new Date("2026-12-20T23:59:59+05:30"))).toBe(true);
    // 18:29:59 UTC is the same moment as 23:59:59 in Sri Lanka.
    expect(isOfferActive(new Date("2026-12-20T18:29:59Z"))).toBe(true);
  });

  it("is over after the end time", () => {
    expect(isOfferActive(new Date("2026-12-21T00:00:00+05:30"))).toBe(false);
    expect(isOfferActive(new Date("2026-12-20T18:30:00Z"))).toBe(false);
    expect(isOfferActive(new Date("2027-01-05T10:00:00+05:30"))).toBe(false);
    expect(offerMsLeft(new Date("2027-01-05T10:00:00+05:30"))).toBe(0);
  });

  it("names the end day, so the wording is true on any day before the end", () => {
    expect(offerEndLabel).toBe("Sun 20 Dec");
    expect(freeDeliveryLine).toBe("Free delivery · ends Sun 20 Dec");
    expect(freeDeliveryLine).not.toMatch(/week/i);
  });

  it("gives one free piece for every 12 pieces of a style while the offer is on", () => {
    expect(freePiecesFor(plainId, 0, true)).toBe(0);
    expect(freePiecesFor(plainId, 11, true)).toBe(0);
    expect(freePiecesFor(plainId, 12, true)).toBe(1);
    expect(freePiecesFor(plainId, 23, true)).toBe(1);
    expect(freePiecesFor(plainId, 24, true)).toBe(2);
    expect(freePiecesFor(plainId, 24, false)).toBe(0);
  });

  it("ignores bad quantities", () => {
    expect(freePiecesFor(plainId, -12, true)).toBe(0);
    expect(freePiecesFor(plainId, Number.NaN, true)).toBe(0);
    expect(freePiecesFor(plainId, 12.9, true)).toBe(1);
  });

  it("writes the free piece line in simple words", () => {
    expect(freePieceMessage(plainId, 6, true)).toBe("Add 6 more to get 1 free piece");
    expect(freePieceMessage(plainId, 11, true)).toBe("Add 1 more to get 1 free piece");
    expect(freePieceMessage(plainId, 12, true)).toBe("You get 1 free piece");
    expect(freePieceMessage(plainId, 24, true)).toBe("You get 2 free pieces");
    expect(freePieceMessage(plainId, 24, false)).toBeNull();
    expect(freePiecesReason(plainId, true)).toBe("buy 12 get 1 free");
    expect(freePiecesReason(plainId, false)).toBeNull();
  });

  it("formats the time left", () => {
    const minute = 60_000;
    const hour = 60 * minute;
    expect(formatTimeLeft(3 * 24 * hour + 4 * hour + 20 * minute)).toBe("3d 4h left");
    expect(formatTimeLeft(24 * hour)).toBe("1d 0h left");
    expect(formatTimeLeft(5 * hour + 12 * minute)).toBe("5h 12m left");
    expect(formatTimeLeft(12 * minute + 30_000)).toBe("12m left");
    expect(formatTimeLeft(-5)).toBe("0m left");
  });
});

// The deal list changes, so these tests read the styles from the was-price map instead of naming them.
describe("deal savings", () => {
  const entries = Object.entries(dealWasPricesLkr);
  const [dealId, wasLkr] = entries[0];

  it("keeps whole, positive was-prices", () => {
    expect(entries.length).toBeGreaterThan(0);
    for (const [, price] of entries) {
      expect(Number.isInteger(price)).toBe(true);
      expect(price).toBeGreaterThan(0);
    }
  });

  it("returns was, now and saving for every style in the map", () => {
    for (const [id, was] of entries) {
      expect(dealSaving({ id, unitPriceLkr: was - 100 })).toEqual({ wasLkr: was, nowLkr: was - 100, saveLkr: 100 });
    }
  });

  it("returns null when the style has no was-price", () => {
    expect(dealSaving({ id: "no-such-style", unitPriceLkr: 1500 })).toBeNull();
    expect(dealSaving({ id: "toString", unitPriceLkr: 1500 })).toBeNull();
  });

  it("returns null when the style has no unit price", () => {
    expect(dealSaving({ id: dealId, unitPriceLkr: null })).toBeNull();
    expect(dealSaving({ id: dealId, unitPriceLkr: undefined })).toBeNull();
    expect(dealSaving({ id: dealId, unitPriceLkr: 0 })).toBeNull();
  });

  it("returns null when the was-price is not above the price now", () => {
    expect(dealSaving({ id: dealId, unitPriceLkr: wasLkr })).toBeNull();
    expect(dealSaving({ id: dealId, unitPriceLkr: wasLkr + 200 })).toBeNull();
  });

  it("finds the biggest saving", () => {
    expect(
      maxDealSaving([
        { id: dealId, unitPriceLkr: wasLkr - 300 },
        { id: dealId, unitPriceLkr: wasLkr - 700 },
        { id: "no-such-style", unitPriceLkr: 1500 },
      ]),
    ).toBe(700);
    expect(maxDealSaving([{ id: "no-such-style", unitPriceLkr: 1500 }])).toBe(0);
    expect(maxDealSaving([])).toBe(0);
  });
});

// Reads the styles from the bundle map, so switching one off does not break the tests.
describe("buy 6 get 6 free", () => {
  const ids = Object.keys(bundleDeals);

  it("knows which styles have the deal", () => {
    expect(bundleDealFor(plainId)).toBeNull();
    expect(bundleDealFor("toString")).toBeNull();
    for (const id of ids) expect(bundleDealFor(id)).toEqual({ buy: 6, free: 6 });
  });

  it.skipIf(ids.length === 0)("gives 6 free for every 6 bought, with or without the dated offer", () => {
    for (const id of ids) {
      for (const offerActive of [true, false]) {
        expect(freePiecesFor(id, 5, offerActive)).toBe(0);
        expect(freePiecesFor(id, 6, offerActive)).toBe(6);
        expect(freePiecesFor(id, 11, offerActive)).toBe(6);
        expect(freePiecesFor(id, 12, offerActive)).toBe(12);
        expect(freePiecesFor(id, 25, offerActive)).toBe(24);
        expect(freePiecesReason(id, offerActive)).toBe("buy 6 get 6 free");
      }
      expect(freePieceMessage(id, 6, false)).toBe("You get 6 free pieces");
      expect(freePieceMessage(id, 3, false)).toBe("Add 3 more to get 6 free pieces");
      expect(dealClaim({ id, unitPriceLkr: 1500 })).toBe("BUY 6 GET 6 FREE");
    }
  });

  it.skipIf(ids.length === 0)("is only on styles the catalog sells as deals", () => {
    for (const id of ids) {
      const product = products.find((item) => item.id === id);
      expect(product?.merchandisingLane).toBe("deal");
      expect(product?.unitPriceLkr).toBeGreaterThan(0);
    }
  });
});

describe("the deal plan in the catalog", () => {
  const deals = products.filter((product) => ["deal", "new-and-deal"].includes(product.merchandisingLane));

  it("has a real saving for every style in the was-price map", () => {
    for (const id of Object.keys(dealWasPricesLkr)) {
      const product = products.find((item) => item.id === id);
      expect(product, `style ${id}`).toBeDefined();
      expect(product!.merchandisingLane).toBe("deal");
      const saving = dealSaving(product!);
      expect(saving, `style ${id}`).not.toBeNull();
      expect(product!.startingPrice).toBe(`Rs. ${saving!.nowLkr.toLocaleString("en-LK")}`);
      expect(dealClaim(product!)).toBe(`SAVE Rs. ${saving!.saveLkr.toLocaleString("en-LK")}`);
    }
  });

  it("never claims a bigger percentage than the biggest real cut", () => {
    const percent = maxDealPercentOff(deals);
    const biggest = Math.max(0, ...deals.map((deal) => {
      const saving = dealSaving(deal);
      return saving ? (saving.saveLkr / saving.wasLkr) * 100 : 0;
    }));
    expect(percent).toBeLessThanOrEqual(biggest);
    expect(percent).toBeGreaterThan(biggest - 1);
    expect(maxDealPercentOff([{ id: plainId, unitPriceLkr: 1500 }])).toBe(0);
  });

  it("orders the band: buy 6 get 6 first, then the biggest saving, then plain deals", () => {
    const sorted = [...deals].sort(compareDeals);
    const rank = (deal: (typeof deals)[number]) => (bundleDealFor(deal.id) ? 0 : dealSaving(deal) ? 1 : 2);
    for (let index = 1; index < sorted.length; index += 1) {
      expect(rank(sorted[index])).toBeGreaterThanOrEqual(rank(sorted[index - 1]));
      if (rank(sorted[index]) === 1 && rank(sorted[index - 1]) === 1) {
        expect(dealSaving(sorted[index])!.saveLkr).toBeLessThanOrEqual(dealSaving(sorted[index - 1])!.saveLkr);
      }
    }
    expect(dealClaim({ id: plainId, unitPriceLkr: 1500 })).toBeNull();
  });

  it("makes every style with a plain price and a 6-piece minimum orderable", () => {
    for (const product of products) {
      if (/^Rs\. [\d,]+$/.test(product.startingPrice) && product.moq === "6 pcs") {
        expect(product.unitPriceLkr, `style ${product.id}`).toBe(Number(product.startingPrice.replace(/[^\d]/g, "")));
      }
    }
  });
});
