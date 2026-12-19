"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { trackAnalyticsEvent } from "@/lib/analytics";
import { FREE_PIECE_EVERY, offerEndLabel, offerEndsAt } from "@/lib/offer";
import { useOfferClock } from "@/lib/use-offer-clock";

const stripId = "offer-strip";
// True on any day before the end, so it never says "this week".
const offerText = `Free delivery · Buy ${FREE_PIECE_EVERY} of a style, get 1 free`;

/**
 * Pages are built ahead of time, so the strip is always in the HTML.
 * This hides it before the first paint when the offer is already over, so the page does not jump.
 */
const hideWhenOver = `(function(){var e=document.getElementById(${JSON.stringify(stripId)});if(e&&Date.now()>${Date.parse(offerEndsAt)})e.hidden=true})()`;

/**
 * The deal-colour bar above the header, on every page except the owner's dashboard.
 * Bold offer, the end date with a live countdown, and a clear way to the deals. Nothing moves.
 */
export function OfferStrip() {
  const pathname = usePathname();
  const { active, timeLeft } = useOfferClock();

  if (!active || pathname.startsWith("/admin")) return null;

  return (
    <>
      <Link
        id={stripId}
        href="/#retailer-deals"
        onClick={() => trackAnalyticsEvent("offer_click")}
        suppressHydrationWarning
        className="group flex min-h-11 flex-wrap items-center justify-center gap-x-3 gap-y-1 bg-[var(--deal)] px-3 py-2 text-center text-white sm:min-h-12 sm:gap-x-5"
      >
        <span className="text-[0.8125rem] font-bold leading-tight sm:text-[0.9375rem]">{offerText}</span>
        <span className="inline-flex items-center gap-2 text-xs leading-none">
          {/* Both labels share one cell, so the pill keeps the width of the longer one and the strip
              does not change from two lines to one when the countdown replaces the end date. */}
          <span className="inline-grid whitespace-nowrap rounded-full bg-white px-2.5 py-1 text-center font-bold tabular-nums text-[var(--deal)]">
            <span aria-hidden className="invisible col-start-1 row-start-1">
              Ends {offerEndLabel}
            </span>
            <span className="col-start-1 row-start-1">{timeLeft ?? `Ends ${offerEndLabel}`}</span>
          </span>
          <span className="hidden whitespace-nowrap text-white/85 sm:inline">ends {offerEndLabel}</span>
          <span className="hidden items-center gap-1 whitespace-nowrap pl-2 font-semibold underline decoration-white/50 underline-offset-4 group-hover:decoration-white sm:inline-flex">
            Shop deals
            <svg aria-hidden width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="m9 18 6-6-6-6" />
            </svg>
          </span>
        </span>
      </Link>
      <script dangerouslySetInnerHTML={{ __html: hideWhenOver }} />
    </>
  );
}
