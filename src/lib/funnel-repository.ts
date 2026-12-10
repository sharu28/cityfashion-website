import {
  type FunnelEvent,
  type FunnelEventName,
  funnelEventNames,
  funnelSteps,
  isFunnelEventName,
  sriLankaDay,
} from "@/lib/funnel-events";

const dayMs = 24 * 60 * 60 * 1000;

export async function insertFunnelEvent(db: D1Database, event: FunnelEvent, now: Date = new Date()) {
  await db
    .prepare(
      "INSERT INTO funnel_events (day, event, product_id, source, path, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
    )
    .bind(sriLankaDay(now), event.event, event.productId, event.source, event.path, now.toISOString())
    .run();
}

type EventCounts = Record<FunnelEventName, number>;

export type FunnelReport = {
  /** Newest day first, one entry for each of the last 14 days, even when nothing happened. */
  days: Array<{ day: string; counts: EventCounts }>;
  /** The buying steps over the last 7 days. `rate` is the share of the step before, or null. */
  steps: Array<{ event: FunnelEventName; count: number; rate: number | null }>;
  /** Styles added to an order most often in the last 14 days. */
  topProducts: Array<{ productId: string; count: number }>;
  /** Where visits came from in the last 14 days. */
  sources: Array<{ source: string; pageViews: number; addToOrder: number; ordersPlaced: number }>;
};

function emptyCounts(): EventCounts {
  return Object.fromEntries(funnelEventNames.map((name) => [name, 0])) as EventCounts;
}

/** The last `count` Sri Lanka days, newest first. */
export function lastDays(now: Date, count: number) {
  return Array.from({ length: count }, (_, index) => sriLankaDay(new Date(now.getTime() - index * dayMs)));
}

export async function getFunnelReport(db: D1Database, now: Date = new Date()): Promise<FunnelReport> {
  const days14 = lastDays(now, 14);
  const days7 = new Set(days14.slice(0, 7));
  const firstDay = days14[days14.length - 1];

  const [byDay, topProducts, bySource] = await db.batch<Record<string, unknown>>([
    db
      .prepare("SELECT day, event, count(*) AS total FROM funnel_events WHERE day >= ?1 GROUP BY day, event")
      .bind(firstDay),
    db
      .prepare(
        `SELECT product_id, count(*) AS total FROM funnel_events
         WHERE day >= ?1 AND event = 'add_to_order' AND product_id IS NOT NULL
         GROUP BY product_id ORDER BY total DESC, product_id LIMIT 10`,
      )
      .bind(firstDay),
    db
      .prepare(
        `SELECT COALESCE(source, 'unknown') AS source, event, count(*) AS total FROM funnel_events
         WHERE day >= ?1 AND event IN ('page_view', 'add_to_order', 'order_placed')
         GROUP BY COALESCE(source, 'unknown'), event`,
      )
      .bind(firstDay),
  ]);

  const countsByDay = new Map(days14.map((day) => [day, emptyCounts()]));
  for (const row of byDay.results) {
    const counts = countsByDay.get(String(row.day));
    if (counts && isFunnelEventName(row.event)) counts[row.event] = Number(row.total) || 0;
  }

  const weekTotals = emptyCounts();
  for (const [day, counts] of countsByDay) {
    if (!days7.has(day)) continue;
    for (const name of funnelEventNames) weekTotals[name] += counts[name];
  }

  const steps = funnelSteps.map((event, index) => {
    const before = index > 0 ? weekTotals[funnelSteps[index - 1]] : 0;
    return {
      event,
      count: weekTotals[event],
      rate: index > 0 && before > 0 ? weekTotals[event] / before : null,
    };
  });

  const sourceRows = new Map<string, FunnelReport["sources"][number]>();
  for (const row of bySource.results) {
    const source = String(row.source);
    const entry = sourceRows.get(source) ?? { source, pageViews: 0, addToOrder: 0, ordersPlaced: 0 };
    const total = Number(row.total) || 0;
    if (row.event === "page_view") entry.pageViews = total;
    if (row.event === "add_to_order") entry.addToOrder = total;
    if (row.event === "order_placed") entry.ordersPlaced = total;
    sourceRows.set(source, entry);
  }

  return {
    days: days14.map((day) => ({ day, counts: countsByDay.get(day) ?? emptyCounts() })),
    steps,
    topProducts: topProducts.results.map((row) => ({
      productId: String(row.product_id),
      count: Number(row.total) || 0,
    })),
    sources: [...sourceRows.values()]
      .sort((a, b) => b.pageViews - a.pageViews || b.addToOrder - a.addToOrder || a.source.localeCompare(b.source))
      .slice(0, 20),
  };
}
