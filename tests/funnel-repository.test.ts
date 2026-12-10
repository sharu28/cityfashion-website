// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import type { FunnelEvent, FunnelEventName } from "@/lib/funnel-events";
import { getFunnelReport, insertFunnelEvent, lastDays } from "@/lib/funnel-repository";

import { createTestD1 } from "./helpers/d1";

let db: D1Database;
let dispose: () => Promise<void>;

const now = new Date("2026-12-15T06:00:00Z"); // 11:30 on 15 December in Sri Lanka

function event(name: FunnelEventName, extra: Partial<FunnelEvent> = {}): FunnelEvent {
  return { event: name, productId: null, source: "direct", path: "/", ...extra };
}

async function add(name: FunnelEventName, times: number, extra: Partial<FunnelEvent> = {}, at: Date = now) {
  for (let index = 0; index < times; index += 1) await insertFunnelEvent(db, event(name, extra), at);
}

beforeEach(async () => {
  ({ db, dispose } = await createTestD1());
});

afterEach(async () => {
  await dispose?.();
});

describe("funnel events on D1", () => {
  it("stores only the day, event, style, source, path and time", async () => {
    await insertFunnelEvent(db, event("add_to_order", { productId: "1390", source: "facebook", path: "/products/x" }), now);

    const row = await db.prepare("SELECT * FROM funnel_events").first();
    expect(row).toEqual({
      id: 1,
      day: "2026-12-15",
      event: "add_to_order",
      product_id: "1390",
      source: "facebook",
      path: "/products/x",
      created_at: "2026-12-15T06:00:00.000Z",
    });
  });

  it("lists the last 14 Sri Lanka days, newest first", () => {
    const days = lastDays(now, 14);
    expect(days).toHaveLength(14);
    expect(days[0]).toBe("2026-12-15");
    expect(days[13]).toBe("2026-12-02");
  });

  it("builds the report: days, steps, top styles and sources", async () => {
    const eightDaysAgo = new Date(now.getTime() - 8 * 24 * 60 * 60 * 1000);
    const twentyDaysAgo = new Date(now.getTime() - 20 * 24 * 60 * 60 * 1000);

    await add("page_view", 10, { source: "facebook" });
    await add("page_view", 4, { source: "direct" });
    await add("page_view", 3, { source: null });
    await add("view_item", 8, { productId: "1390" });
    await add("add_to_order", 3, { productId: "1390", source: "facebook" });
    await add("add_to_order", 1, { productId: "1710", source: "direct" });
    await add("open_order", 2);
    await add("begin_checkout", 2);
    await add("submit_order", 1);
    await add("order_placed", 1, { source: "facebook" });
    await add("page_view", 5, {}, eightDaysAgo);
    await add("page_view", 9, {}, twentyDaysAgo);

    const report = await getFunnelReport(db, now);

    expect(report.days).toHaveLength(14);
    expect(report.days[0]).toMatchObject({ day: "2026-12-15", counts: { page_view: 17, add_to_order: 4, order_placed: 1, offer_click: 0 } });
    expect(report.days[8]).toMatchObject({ day: "2026-12-07", counts: { page_view: 5 } });
    expect(report.days[1].counts.page_view).toBe(0);

    // The step row covers 7 days, so the views from 8 days ago are left out.
    expect(report.steps.map((step) => [step.event, step.count])).toEqual([
      ["page_view", 17],
      ["view_item", 8],
      ["add_to_order", 4],
      ["open_order", 2],
      ["begin_checkout", 2],
      ["submit_order", 1],
      ["order_placed", 1],
    ]);
    expect(report.steps[0].rate).toBeNull();
    expect(report.steps[1].rate).toBeCloseTo(8 / 17);
    expect(report.steps[6].rate).toBe(1);

    expect(report.topProducts).toEqual([
      { productId: "1390", count: 3 },
      { productId: "1710", count: 1 },
    ]);

    expect(report.sources).toEqual([
      { source: "facebook", pageViews: 10, addToOrder: 3, ordersPlaced: 1 },
      { source: "direct", pageViews: 9, addToOrder: 1, ordersPlaced: 0 },
      { source: "unknown", pageViews: 3, addToOrder: 0, ordersPlaced: 0 },
    ]);
  });

  it("gives an empty report when nothing was counted", async () => {
    const report = await getFunnelReport(db, now);

    expect(report.days.every((day) => Object.values(day.counts).every((count) => count === 0))).toBe(true);
    expect(report.steps.every((step) => step.count === 0 && step.rate === null)).toBe(true);
    expect(report.topProducts).toEqual([]);
    expect(report.sources).toEqual([]);
  });
});
