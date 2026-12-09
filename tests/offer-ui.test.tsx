import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { FunnelTracker } from "@/components/funnel-tracker";
import { FreePieceNote, ProductOfferBox } from "@/components/offer-bits";
import { OfferStrip } from "@/components/offer-strip";
import { bundleDeals } from "@/lib/offer";

// A style with no buy-6-get-6 deal, and one with it (read from the map, so the list can change).
const plainId = "1390";
const bundleId = Object.keys(bundleDeals)[0];

let pathname = "/";
vi.mock("next/navigation", () => ({ usePathname: () => pathname }));

const beacon = vi.fn((_url: string, _body: string) => true);
const events = () => beacon.mock.calls.map((call) => JSON.parse(String(call[1])) as Record<string, unknown>);

beforeEach(() => {
  pathname = "/";
  beacon.mockClear();
  Object.defineProperty(navigator, "sendBeacon", { configurable: true, writable: true, value: beacon });
  vi.useFakeTimers();
});

afterEach(() => vi.useRealTimers());

describe("offer strip", () => {
  it("shows the offer line once for screen readers, a countdown, and links to the deals", () => {
    vi.setSystemTime(new Date("2026-12-17T19:59:00+05:30"));
    render(<OfferStrip />);

    const link = screen.getByRole("link");
    expect(link).toHaveAttribute("href", "/#retailer-deals");
    expect(link.querySelector(".sr-only")).toHaveTextContent(
      "FREE DELIVERY · BUY 12 OF A STYLE, GET 1 FREE · ENDS SUN 20 DEC",
    );
    const tracks = link.querySelectorAll(".marquee-track");
    expect(tracks).toHaveLength(2);
    tracks.forEach((track) => expect(track).toHaveAttribute("aria-hidden", "true"));
    expect(screen.getByText("3d 4h left")).toBeInTheDocument();
  });

  it("shows hours and minutes in the last day", () => {
    vi.setSystemTime(new Date("2026-12-20T18:47:00+05:30"));
    render(<OfferStrip />);

    expect(screen.getByText("5h 12m left")).toBeInTheDocument();
  });

  it("renders nothing once the offer has ended", () => {
    vi.setSystemTime(new Date("2026-12-21T00:01:00+05:30"));
    const { container } = render(<OfferStrip />);

    expect(container).toBeEmptyDOMElement();
  });

  it("is not shown on the owner dashboard", () => {
    vi.setSystemTime(new Date("2026-12-17T10:00:00+05:30"));
    pathname = "/admin/orders";
    const { container } = render(<OfferStrip />);

    expect(container).toBeEmptyDOMElement();
  });

  it("counts a tap as offer_click", () => {
    vi.setSystemTime(new Date("2026-12-17T10:00:00+05:30"));
    render(<OfferStrip />);

    fireEvent.click(screen.getByRole("link"));

    expect(events().map((event) => event.event)).toContain("offer_click");
  });
});

describe("offer notes", () => {
  it("shows free piece progress while the offer is on", () => {
    vi.setSystemTime(new Date("2026-12-17T10:00:00+05:30"));
    const { rerender } = render(<FreePieceNote productId={plainId} quantity={6} />);
    expect(screen.getByText("Add 6 more to get 1 free piece")).toBeInTheDocument();

    rerender(<FreePieceNote productId={plainId} quantity={12} />);
    expect(screen.getByText("You get 1 free piece")).toBeInTheDocument();
  });

  it("shows the product offer box only while the offer is on", () => {
    vi.setSystemTime(new Date("2026-12-17T10:00:00+05:30"));
    const { unmount } = render(<ProductOfferBox productId={plainId} />);
    expect(screen.getByText("Free delivery · ends Sun 20 Dec")).toBeInTheDocument();
    expect(screen.queryByText(/this week/i)).not.toBeInTheDocument();
    expect(screen.getByText("Buy 12 of this style, get 1 free")).toBeInTheDocument();
    unmount();

    vi.setSystemTime(new Date("2026-12-22T10:00:00+05:30"));
    const { container } = render(
      <>
        <ProductOfferBox productId={plainId} />
        <FreePieceNote productId={plainId} quantity={12} />
      </>,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it.skipIf(!bundleId)("keeps buy 6 get 6 free on its styles, also after the dated offer ends", () => {
    vi.setSystemTime(new Date("2026-12-17T10:00:00+05:30"));
    const { unmount } = render(
      <>
        <ProductOfferBox productId={bundleId} />
        <FreePieceNote productId={bundleId} quantity={12} />
      </>,
    );
    expect(screen.getByText("Buy 6 of this style, get 6 free")).toBeInTheDocument();
    expect(screen.getByText("Free delivery · ends Sun 20 Dec")).toBeInTheDocument();
    expect(screen.queryByText("Buy 12 of this style, get 1 free")).not.toBeInTheDocument();
    expect(screen.getByText("You get 12 free pieces")).toBeInTheDocument();
    unmount();

    vi.setSystemTime(new Date("2026-12-22T10:00:00+05:30"));
    render(
      <>
        <ProductOfferBox productId={bundleId} />
        <FreePieceNote productId={bundleId} quantity={3} />
      </>,
    );
    expect(screen.getByText("Buy 6 of this style, get 6 free")).toBeInTheDocument();
    expect(screen.queryByText(/Free delivery/)).not.toBeInTheDocument();
    expect(screen.getByText("Add 3 more to get 6 free pieces")).toBeInTheDocument();
  });
});

describe("funnel tracker", () => {
  it("counts one page view per page, and WhatsApp taps with the style number", () => {
    vi.setSystemTime(new Date("2026-12-17T10:00:00+05:30"));
    const { rerender } = render(
      <>
        <FunnelTracker />
        <a href="https://wa.me/94700000000?text=hi" data-product-id="1390">
          <span>Ask on WhatsApp</span>
        </a>
        <a href="/order">Order</a>
      </>,
    );
    expect(events().filter((event) => event.event === "page_view")).toHaveLength(1);

    fireEvent.click(screen.getByText("Ask on WhatsApp"));
    fireEvent.click(screen.getByText("Order"));
    expect(events().filter((event) => event.event === "whatsapp_click")).toEqual([
      expect.objectContaining({ event: "whatsapp_click", productId: "1390" }),
    ]);

    pathname = "/order";
    rerender(<FunnelTracker />);
    expect(events().filter((event) => event.event === "page_view")).toHaveLength(2);
  });
});
