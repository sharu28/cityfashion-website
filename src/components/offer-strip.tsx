"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { trackAnalyticsEvent } from "@/lib/analytics";
import { FREE_PIECE_EVERY, offerEndLabel, offerEndsAt } from "@/lib/offer";
import { useOfferClock } from "@/lib/use-offer-clock";

const stripId = "offer-strip";
// True on any day before the end, so it never says "this week".
const stripText = `Free delivery · Buy ${FREE_PIECE_EVERY} of a style, get 1 free · ends ${offerEndLabel}`;

/**
 * Pages are built ahead of time, so the strip is always in the HTML.
 * This hides it before the first paint when the offer is already over, so the page does not jump.
 */
const hideWhenOver = `(function(){var e=document.getElementById(${JSON.stringify(stripId)});if(e&&Date.now()>${Date.parse(offerEndsAt)})e.hidden=true})()`;

/** The thin pale bar above the header, on every page except the owner's dashboard. */
export function OfferStrip() {
  const pathname = usePathname();
  const { active } = useOfferClock();

  if (!active || pathname.startsWith("/admin")) return null;

  return (
    <>
      <Link
        id={stripId}
        href="/#retailer-deals"
        onClick={() => trackAnalyticsEvent("offer_click")}
        suppressHydrationWarning
        className="block bg-[var(--deal-soft)] px-3 py-2 text-center text-xs font-medium leading-snug text-[var(--deal)]"
      >
        {stripText}
      </Link>
      <script dangerouslySetInnerHTML={{ __html: hideWhenOver }} />
    </>
  );
}
