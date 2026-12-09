"use client";

import { Marquee } from "@/components/marquee";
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

/** The moving deal-colour edge on top of the deals band. Leads with the strongest claim that is true today. */
export function DealsMarquee({ bundleDeal, maxPercentOff }: { bundleDeal: BundleDeal | null; maxPercentOff: number }) {
  const { active } = useOfferClock();
  const claims = [
    bundleDeal ? bundleDealLabel(bundleDeal).toUpperCase() : null,
    maxPercentOff > 0 ? `UP TO ${maxPercentOff}% OFF OLD STOCK` : null,
    active ? freeDeliveryLine.toUpperCase() : null,
  ].filter(Boolean);

  return (
    <Marquee
      text={(claims.length > 0 ? claims : ["DEALS FOR SHOPS"]).join(" · ")}
      className="bg-[var(--deal)] py-2.5 text-[0.8125rem] font-bold tracking-[0.08em] text-white"
    />
  );
}

/** Under the deals heading: the dated offer and the time left. */
export function DealsOfferLine() {
  const { active } = useOfferClock();
  if (!active) return null;

  return (
    <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm font-semibold">
      <span>{freeDeliveryLine}</span>
      <span className="deal-label px-2 py-1 text-xs">
        <span aria-hidden className="deal-dot" />
        <OfferCountdown className="min-w-[4.75rem]" />
      </span>
    </p>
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
    <div className="border-2 border-[var(--deal)] p-3 text-sm">
      <p className="flex items-center justify-between gap-3">
        <span className="label text-[var(--deal)]">{bundle ? "Old stock deal" : "Offer"}</span>
        {active ? (
          <span className="deal-label px-2 py-1 text-xs">
            <span aria-hidden className="deal-dot" />
            <OfferCountdown className="min-w-[4.75rem]" />
          </span>
        ) : null}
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
