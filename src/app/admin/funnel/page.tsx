import type { Metadata } from "next";
import Link from "next/link";

import { AdminSignOutButton } from "@/components/admin-order-detail";
import { CatalogShell } from "@/components/catalog-shell";
import { requireAdmin } from "@/lib/admin-auth";
import { getOrdersDb } from "@/lib/cloudflare-bindings";
import { type FunnelEventName, funnelEventNames } from "@/lib/funnel-events";
import { getFunnelReport } from "@/lib/funnel-repository";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Funnel",
  robots: { index: false, follow: false },
};

const eventLabels: Record<FunnelEventName, string> = {
  page_view: "Page views",
  view_item: "Style views",
  add_to_order: "Added to order",
  open_order: "Opened order",
  begin_checkout: "Started details",
  submit_order: "Tapped place order",
  order_placed: "Orders placed",
  order_error: "Order errors",
  whatsapp_click: "WhatsApp taps",
  offer_click: "Offer bar taps",
};

const cell = "border-b border-[var(--line)] px-3 py-2 text-right tabular-nums";
const headCell = "border-b border-[var(--line)] px-3 py-2 text-right text-xs font-black text-[var(--text-soft)]";
const firstCell = "sticky left-0 border-b border-[var(--line)] bg-[var(--panel)] px-3 py-2 text-left font-black whitespace-nowrap";

function formatDay(day: string) {
  return new Intl.DateTimeFormat("en-LK", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(
    new Date(`${day}T00:00:00Z`),
  );
}

function formatRate(rate: number | null) {
  if (rate === null) return "—";
  return `${(rate * 100).toFixed(rate < 0.1 ? 1 : 0)}%`;
}

export default async function AdminFunnelPage() {
  await requireAdmin();
  const report = await getFunnelReport(getOrdersDb());

  return (
    <main className="pb-16 pt-24">
      <CatalogShell className="max-w-[1400px] px-3 pt-5 sm:px-5 lg:px-7">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--line)] pb-5">
          <div>
            <Link href="/admin/orders" className="text-sm font-black text-[var(--text-soft)] underline underline-offset-4">
              All orders
            </Link>
            <h1 className="catalog-heading mt-3 text-5xl font-black leading-none text-[var(--text-strong)] sm:text-7xl">Funnel</h1>
            <p className="mt-3 text-sm text-[var(--text-soft)]">Counts only. No names, numbers or visitor ids. Days are Sri Lanka time.</p>
          </div>
          <AdminSignOutButton />
        </div>

        <section className="mt-6">
          <h2 className="text-lg font-black">Last 7 days, step by step</h2>
          <p className="mt-1 text-sm text-[var(--text-soft)]">The % is how many moved on from the step before.</p>
          <ol className="mt-3 grid grid-cols-2 gap-px border border-[var(--line)] bg-[var(--line)] sm:grid-cols-4 lg:grid-cols-7">
            {report.steps.map((step) => (
              <li key={step.event} className="bg-[var(--panel)] p-3">
                <p className="text-xs font-black text-[var(--text-soft)]">{eventLabels[step.event]}</p>
                <p className="mt-1 text-2xl font-black tabular-nums">{step.count}</p>
                <p className="text-xs tabular-nums text-[var(--text-soft)]">{formatRate(step.rate)}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="mt-8">
          <h2 className="text-lg font-black">Last 14 days</h2>
          <div className="mt-3 overflow-x-auto border border-[var(--line)] bg-[var(--panel)]">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr>
                  <th scope="col" className={`${firstCell} text-xs text-[var(--text-soft)]`}>Day</th>
                  {funnelEventNames.map((name) => (
                    <th key={name} scope="col" className={headCell}>{eventLabels[name]}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {report.days.map(({ day, counts }) => (
                  <tr key={day}>
                    <th scope="row" className={firstCell}>{formatDay(day)}</th>
                    {funnelEventNames.map((name) => (
                      <td key={name} className={`${cell} ${counts[name] === 0 ? "text-[var(--text-soft)]" : ""}`}>{counts[name]}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <div className="mt-8 grid gap-8 lg:grid-cols-2">
          <section>
            <h2 className="text-lg font-black">Top styles added to an order</h2>
            <p className="mt-1 text-sm text-[var(--text-soft)]">Last 14 days.</p>
            {report.topProducts.length === 0 ? (
              <p className="mt-3 text-sm text-[var(--text-soft)]">Nothing yet.</p>
            ) : (
              <ol className="mt-3 divide-y divide-[var(--line)] border border-[var(--line)] bg-[var(--panel)] text-sm">
                {report.topProducts.map((product) => (
                  <li key={product.productId} className="flex justify-between gap-4 px-3 py-2">
                    <span className="font-black">Style {product.productId}</span>
                    <span className="tabular-nums">{product.count}</span>
                  </li>
                ))}
              </ol>
            )}
          </section>

          <section>
            <h2 className="text-lg font-black">Where visits came from</h2>
            <p className="mt-1 text-sm text-[var(--text-soft)]">Last 14 days.</p>
            {report.sources.length === 0 ? (
              <p className="mt-3 text-sm text-[var(--text-soft)]">Nothing yet.</p>
            ) : (
              <div className="mt-3 overflow-x-auto border border-[var(--line)] bg-[var(--panel)]">
                <table className="w-full border-collapse text-sm">
                  <thead>
                    <tr>
                      <th scope="col" className={`${firstCell} text-xs text-[var(--text-soft)]`}>Source</th>
                      <th scope="col" className={headCell}>Page views</th>
                      <th scope="col" className={headCell}>Added to order</th>
                      <th scope="col" className={headCell}>Orders placed</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.sources.map((row) => (
                      <tr key={row.source}>
                        <th scope="row" className={firstCell}>{row.source}</th>
                        <td className={cell}>{row.pageViews}</td>
                        <td className={cell}>{row.addToOrder}</td>
                        <td className={cell}>{row.ordersPlaced}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      </CatalogShell>
    </main>
  );
}
