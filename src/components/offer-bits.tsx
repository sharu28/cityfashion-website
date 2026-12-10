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
    <ul data-deal-claims className="mt-5 flex flex-wrap gap-2 text-[0.8125rem] font-semibold sm:text-sm">
      {claims.map((claim) => (
        <li key={claim} className="rounded-full border border-[var(--deal)]/30 bg-white px-3.5 py-2 leading-none text-[var(--deal)]">
          {claim}
        </li>
      ))}
    </ul>
  );
}

/**
 * Beside the deals heading: when the offer ends, with the time left in large type.
 * A block on computers, one bold line on phones. Shows nothing once the offer has ended.
 */
export function DealCountdown() {
  const { active, timeLeft } = useOfferClock();
  if (!active) return null;

  return (
    <>
      <p className="mt-4 text-sm font-bold text-[var(--deal)] lg:hidden">
        Ends {offerEndLabel}
        {timeLeft ? <span className="font-semibold text-[var(--ink)]"> · {timeLeft}</span> : null}
      </p>
      <div className="hidden min-w-64 shrink-0 bg-[var(--deal)] px-6 py-5 text-white lg:block">
        <p className="text-sm font-medium text-white/85">Offer ends {offerEndLabel}</p>
        <p className="mt-1 min-h-[2.75rem] text-[2.5rem] font-bold leading-none tabular-nums tracking-[-0.03em]">
          {timeLeft ?? "\u00a0"}
        </p>
      </div>
    </>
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
