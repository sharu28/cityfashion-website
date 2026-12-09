"use client";

import { Marquee } from "@/components/marquee";
import { formatLkr } from "@/lib/catalog";
import { freePieceMessage, freePieces } from "@/lib/offer";
import { useOfferClock } from "@/lib/use-offer-clock";

/** "3d 4h left". Keeps its width while the time loads, and shows nothing once the offer has ended. */
export function OfferCountdown({ className = "" }: { className?: string }) {
  const { active, timeLeft } = useOfferClock();
  if (!active) return null;

  return (
    <span className={`inline-block min-w-[5.5rem] whitespace-nowrap tabular-nums ${className}`.trim()}>
      {timeLeft ?? " "}
    </span>
  );
}

/** The moving deal-colour edge on top of the deals band. */
export function DealsMarquee({ maxSavingLkr }: { maxSavingLkr: number }) {
  const { active } = useOfferClock();
  const text = [
    "DEALS FOR SHOPS",
    maxSavingLkr > 0 ? `SAVE UP TO ${formatLkr(maxSavingLkr)} A PIECE` : null,
    active ? "FREE DELIVERY THIS WEEK" : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <Marquee
      text={text}
      className="bg-[var(--deal)] py-2.5 text-[0.8125rem] font-bold tracking-[0.08em] text-white"
    />
  );
}

/** Under the deals heading: the week offer and the time left. */
export function DealsOfferLine() {
  const { active } = useOfferClock();
  if (!active) return null;

  return (
    <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm font-semibold">
      <span>Free delivery this week</span>
      <span className="deal-label px-2 py-1 text-xs">
        <span aria-hidden className="deal-dot" />
        <OfferCountdown className="min-w-[4.75rem]" />
      </span>
    </p>
  );
}

/** Product page: what the shop gets this week. Shows nothing once the offer has ended. */
export function ProductOfferBox() {
  const { active } = useOfferClock();
  if (!active) return null;

  return (
    <div className="border-2 border-[var(--deal)] p-3 text-sm">
      <p className="flex items-center justify-between gap-3">
        <span className="label text-[var(--deal)]">This week only</span>
        <span className="deal-label px-2 py-1 text-xs">
          <span aria-hidden className="deal-dot" />
          <OfferCountdown className="min-w-[4.75rem]" />
        </span>
      </p>
      <ul className="mt-2 space-y-1 font-semibold">
        <li>Free delivery this week</li>
        <li>Buy 12 of this style, get 1 free</li>
      </ul>
    </div>
  );
}

/** "Add 6 more to get 1 free piece" or "You get 1 free piece", for one style. */
export function FreePieceNote({ quantity, className = "" }: { quantity: number; className?: string }) {
  const { active } = useOfferClock();
  if (!active) return null;

  const earned = freePieces(quantity) > 0;
  return (
    <p className={`text-xs font-semibold ${earned ? "text-[var(--deal)]" : "text-[var(--text-soft)]"} ${className}`.trim()}>
      {freePieceMessage(quantity)}
    </p>
  );
}
