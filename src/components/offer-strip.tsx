"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { Marquee } from "@/components/marquee";
import { trackAnalyticsEvent } from "@/lib/analytics";
import { FREE_PIECE_EVERY, offerEndLabel, offerEndsAt } from "@/lib/offer";
import { useOfferClock } from "@/lib/use-offer-clock";

const stripId = "offer-strip";
// True on any day before the end, so it never says "this week".
const stripText = `FREE DELIVERY · BUY ${FREE_PIECE_EVERY} OF A STYLE, GET 1 FREE · ENDS ${offerEndLabel.toUpperCase()}`;

/**
 * Pages are built ahead of time, so the strip is always in the HTML.
 * This hides it before the first paint when the offer is already over, so the page does not jump.
 */
const hideWhenOver = `(function(){var e=document.getElementById(${JSON.stringify(stripId)});if(e&&Date.now()>${Date.parse(offerEndsAt)})e.hidden=true})()`;

/** The thin deal-colour bar above the header, on every page except the owner's dashboard. */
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
        className="flex min-h-9 items-stretch bg-[var(--deal)] text-[0.6875rem] font-bold tracking-[0.08em] text-white"
      >
        <Marquee text={stripText} repeat={2} className="min-w-0 flex-1 items-center py-1.5" />
        {/* Fixed width, so the bar does not move when the time arrives. */}
        <span className="flex w-[6.25rem] shrink-0 items-center justify-center bg-[var(--ink)] px-2 tabular-nums tracking-normal">
          {timeLeft ?? ""}
        </span>
      </Link>
      <script dangerouslySetInnerHTML={{ __html: hideWhenOver }} />
    </>
  );
}
