"use client";

import {
  type BundleDeal,
  bundleDealFor,
  bundleDealLabel,
  FREE_PIECE_EVERY,
  freeDeliveryLine,
  freePieceMessage,
  freePiecesFor,
  offerEndLabel,
} from "@/lib/offer";
import { useOfferClock } from "@/lib/use-offer-clock";

/** "3d 4h left". Keeps its width while the time loads, and shows nothing once the offer has ended. */
export function OfferCountdown({ className = "" }: { className?: string }) {
  const { active, timeLeft } = useOfferClock();
  if (!active) return null;

  return (
    <span className={`inline-block min-w-[5.5rem] whitespace-nowrap tabular-nums ${className}`.trim()}>
      {timeLeft ?? " "}
    </span>
  );
}

/** Under the deals heading: the strongest claims that are true today, as rounded chips. */
export function DealClaims({ bundleDeal, maxPercentOff }: { bundleDeal: BundleDeal | null; maxPercentOff: number }) {
  const { active } = useOfferClock();
  const claims = [
    bundleDeal ? bundleDealLabel(bundleDeal) : null,
    maxPercentOff > 0 ? `Up to ${maxPercentOff}% off old stock` : null,
    // The end date sits beside the heading (DealCountdown), so the chip does not repeat it.
    active ? "Free delivery" : null,
  ].filter(Boolean) as string[];
  if (claims.length === 0) return null;

  return (
    <ul data-deal-claims className="mt-5 flex flex-wrap gap-2 text-[0.8125rem] font-semibold sm:text-sm lg:mt-0 lg:justify-end">
      {claims.map((claim) => (
        <li key={claim} className="rounded-full border border-[var(--deal)]/30 bg-white px-3.5 py-2 leading-none text-[var(--deal)]">
          {claim}
        </li>
      ))}
    </ul>
  );
}

/**
 * Beside the deals heading: a soft rounded pill with a live dot, the time left in bold
 * and the end date. The same pill on phones and computers. Shows nothing once the offer has ended.
 */
export function DealCountdown() {
  const { active, timeLeft } = useOfferClock();
  if (!active) return null;

  return (
    <div
      data-deal-countdown
      className="mt-5 inline-flex max-w-full items-center gap-3 self-start rounded-full bg-white py-2 pl-3 pr-5 shadow-[0_1px_2px_rgba(0,0,0,0.06),0_6px_20px_-8px_rgba(200,64,42,0.35)] ring-1 ring-[var(--deal)]/15 lg:mt-0 lg:shrink-0 lg:self-end lg:py-3 lg:pl-4 lg:pr-6"
    >
      <span aria-hidden className="relative grid size-8 shrink-0 place-items-center rounded-full bg-[var(--deal)] text-white lg:size-10">
        <span className="absolute inset-0 animate-ping rounded-full bg-[var(--deal)] opacity-25 motion-reduce:hidden" />
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" className="relative">
          <circle cx="12" cy="13" r="8" />
          <path d="M12 9v4l2.5 2M9.5 2.5h5" />
        </svg>
      </span>
      <span className="flex min-w-0 flex-col leading-tight">
        <span className="min-h-[1.25em] whitespace-nowrap text-lg font-bold tabular-nums tracking-[-0.02em] text-[var(--deal)] lg:text-2xl">
          {timeLeft ?? "\u00a0"}
        </span>
        <span className="whitespace-nowrap text-xs font-medium text-[var(--text-soft)] lg:text-[0.8125rem]">
          Offer ends {offerEndLabel}
        </span>
      </span>
    </div>
  );
}

/**
 * Product page: what the shop gets with this style.
 * A buy-6-get-6 style keeps its line after the dated offer ends; other styles then show nothing.
 */
export function ProductOfferBox({ productId }: { productId: string }) {
  const { active } = useOfferClock();
  const bundle = bundleDealFor(productId);
  if (!active && !bundle) return null;

  return (
    <div className="border-l-4 border-[var(--deal)] bg-[var(--deal-soft)] p-4 text-sm">
      <p className="flex items-baseline justify-between gap-3">
        <span className="font-semibold text-[var(--deal)]">{bundle ? "Old stock deal" : "Offer"}</span>
        {active ? <OfferCountdown className="min-w-0 text-right text-xs text-[var(--text-soft)]" /> : null}
      </p>
      <ul className="mt-2 space-y-1 font-semibold">
        {bundle ? (
          <li>
            Buy {bundle.buy} of this style, get {bundle.free} free
          </li>
        ) : null}
        {active ? <li>{freeDeliveryLine}</li> : null}
        {active && !bundle ? <li>Buy {FREE_PIECE_EVERY} of this style, get 1 free</li> : null}
      </ul>
    </div>
  );
}

/** "Add 6 more to get 6 free pieces" or "You get 1 free piece", for one style. */
export function FreePieceNote({
  productId,
  quantity,
  className = "",
}: {
  productId: string;
  quantity: number;
  className?: string;
}) {
  const { active } = useOfferClock();
  const message = freePieceMessage(productId, quantity, active);
  if (!message) return null;

  const earned = freePiecesFor(productId, quantity, active) > 0;
  return (
    <p className={`text-xs font-semibold ${earned ? "text-[var(--deal)]" : "text-[var(--text-soft)]"} ${className}`.trim()}>
      {message}
    </p>
  );
}
