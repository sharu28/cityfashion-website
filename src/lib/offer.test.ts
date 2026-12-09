import { describe, expect, it } from "vitest";

import {
  dealSaving,
  dealWasPricesLkr,
  formatTimeLeft,
  freePieceMessage,
  freePieces,
  isOfferActive,
  maxDealSaving,
  offerEndsAt,
  offerMsLeft,
  piecesToNextFreePiece,
} from "@/lib/offer";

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

  it("gives one free piece for every 12 pieces of a style", () => {
    expect(freePieces(0)).toBe(0);
    expect(freePieces(11)).toBe(0);
    expect(freePieces(12)).toBe(1);
    expect(freePieces(23)).toBe(1);
    expect(freePieces(24)).toBe(2);
  });

  it("ignores bad quantities", () => {
    expect(freePieces(-12)).toBe(0);
    expect(freePieces(Number.NaN)).toBe(0);
    expect(freePieces(12.9)).toBe(1);
  });

  it("counts the pieces to go until the next free piece", () => {
    expect(piecesToNextFreePiece(0)).toBe(12);
    expect(piecesToNextFreePiece(6)).toBe(6);
    expect(piecesToNextFreePiece(11)).toBe(1);
    expect(piecesToNextFreePiece(12)).toBe(12);
    expect(piecesToNextFreePiece(23)).toBe(1);
    expect(piecesToNextFreePiece(24)).toBe(12);
  });

  it("writes the free piece line in simple words", () => {
    expect(freePieceMessage(6)).toBe("Add 6 more to get 1 free piece");
    expect(freePieceMessage(11)).toBe("Add 1 more to get 1 free piece");
    expect(freePieceMessage(12)).toBe("You get 1 free piece");
    expect(freePieceMessage(23)).toBe("You get 1 free piece");
    expect(freePieceMessage(24)).toBe("You get 2 free pieces");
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
