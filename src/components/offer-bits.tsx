"use client";

import {
  type BundleDeal,
  bundleDealFor,
  bundleDealLabel,
  FREE_PIECE_EVERY,
  freeDeliveryLine,
  freePieceMessage,
  freePiecesFor,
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

/** Under the deals heading: the strongest claims that are true today, as quiet rounded chips. */
export function DealClaims({ bundleDeal, maxPercentOff }: { bundleDeal: BundleDeal | null; maxPercentOff: number }) {
  const { active, timeLeft } = useOfferClock();
  const claims = [
    bundleDeal ? bundleDealLabel(bundleDeal) : null,
    maxPercentOff > 0 ? `Up to ${maxPercentOff}% off old stock` : null,
    active ? freeDeliveryLine : null,
  ].filter(Boolean) as string[];
  if (claims.length === 0) return null;

  return (
    <>
      <ul data-deal-claims className="mt-4 flex flex-wrap gap-2 text-[0.8125rem] font-semibold">
        {claims.map((claim) => (
          <li key={claim} className="rounded-full bg-white px-3 py-1.5 text-[var(--deal)]">
            {claim}
          </li>
        ))}
      </ul>
      {active && timeLeft ? <p className="mt-3 text-sm text-[var(--text-soft)]">{timeLeft}</p> : null}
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
    <div className="rounded-2xl bg-[var(--deal-soft)] p-4 text-sm">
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
