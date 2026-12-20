"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";

import { FreePieceNote } from "@/components/offer-bits";
import { useOrderCart } from "@/components/order-cart-provider";
import { useOrderLine, useOrderSplits } from "@/components/order-sizes-provider";
import { ProductGrid } from "@/components/product-grid";
import { QuantityInput } from "@/components/quantity-input";
import { SizeQuantityRows } from "@/components/size-quantity-rows";
import { ecommerceProperties, hasTrackingConsent } from "@/lib/ad-tracking";
import { trackAnalyticsEvent, trackGenerateLead } from "@/lib/analytics";
import { allProducts, type CatalogProductView, formatLkr, newArrivals } from "@/lib/catalog";
import { freePieceLabel, freePiecesFor, offerEndLabel } from "@/lib/offer";
import { MIN_ORDER_QUANTITY } from "@/lib/order-cart";
import { OrderConfirmation } from "@/components/order-confirmation";
import {
  normalizeSriLankaMobile,
  type OrderReceipt,
  type PlaceOrderPayload,
} from "@/lib/order-domain";
import {
  loadPlacedOrder,
  placedOrderParam,
  savePlacedOrder,
  type PlacedOrder,
} from "@/lib/placed-order";
import {
  fitSplitToTotal,
  formatSplit,
  parseSizeRange,
  SIZE_ORDERS_SENT,
  type SizeSplit,
  starterSplit,
  sumSplit,
} from "@/lib/sizes";
import { useOfferClock } from "@/lib/use-offer-clock";

const recoveryMessage =
  "We could not place your order. Your items are still saved. Try again or message us on WhatsApp.";

const fieldClass =
  "min-h-12 w-full border bg-white px-4 text-base outline-none transition-colors focus:border-[var(--ink)]";

type FieldErrors = { name?: string; phone?: string };

/** Checks the two fields in the browser, so the buyer sees what to fix next to the field itself. */
function checkFields(name: string, phone: string): FieldErrors {
  const errors: FieldErrors = {};
  if (name.trim() === "") errors.name = "Enter your name";
  try {
    normalizeSriLankaMobile(phone);
  } catch {
    errors.phone =
      phone.trim() === "" ? "Enter your WhatsApp number" : "Enter a mobile number with 10 digits, like 077 123 4567";
  }
  return errors;
}

type PayloadItem = PlaceOrderPayload["items"][number];

export function OrderPage() {
  const { clear, entries, isLoaded, summary } = useOrderCart();
  const splits = useOrderSplits();
  const [customerName, setCustomerName] = useState("");
  const [whatsappNumber, setWhatsappNumber] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [placedOrder, setPlacedOrder] = useState<PlacedOrder | null>(null);
  const [hasCheckedPlaced, setHasCheckedPlaced] = useState(false);
  // Styles whose size rows show an unsaved change under 6 pieces. The order waits until they are fixed.
  const [shortStyles, setShortStyles] = useState<ReadonlySet<string>>(() => new Set());
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const nameRef = useRef<HTMLInputElement>(null);
  const phoneRef = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState<HTMLFormElement | null>(null);
  const [formInView, setFormInView] = useState(true);
  const [jumpBar, setJumpBar] = useState<HTMLDivElement | null>(null);
  const hasStartedCheckout = useRef(false);
  const hasCountedOpen = useRef(false);
  const offer = useOfferClock();

  // After a refresh, /order?placed=CF-1001 shows the saved confirmation again instead of an empty order.
  useEffect(() => {
    let isActive = true;
    const reference = new URLSearchParams(window.location.search).get(placedOrderParam);
    const stored = reference ? loadPlacedOrder(reference) : null;

    queueMicrotask(() => {
      if (!isActive) return;
      if (stored) setPlacedOrder(stored);
      setHasCheckedPlaced(true);
    });

    return () => {
      isActive = false;
    };
  }, []);

  // The form sits low on a phone; bring the order number into view once it is placed.
  useEffect(() => {
    if (placedOrder) window.scrollTo({ top: 0 });
  }, [placedOrder]);
  const idempotency = useRef<{ cartSignature: string; key: string } | null>(null);
  const productBySlug = useMemo(
    () => new Map(allProducts.map((product) => [product.slug, product])),
    [],
  );
  // Sizes are part of the order, so changing them after a failed try counts as a new order.
  const cartSignature = JSON.stringify({ entries, splits });
  const hasShortStyle = summary.lines.some((line) => shortStyles.has(line.productSlug));
  const hasLines = summary.lines.length > 0;
  const showsOrder = isLoaded && hasCheckedPlaced && !placedOrder && hasLines;

  // Funnel: the buyer opened the order with something in it.
  useEffect(() => {
    if (!showsOrder || hasCountedOpen.current) return;
    hasCountedOpen.current = true;
    trackAnalyticsEvent("open_order");
  }, [showsOrder]);

  // On a phone the form sits under every style. A bar at the bottom jumps to it until it is on screen.
  useEffect(() => {
    if (!form || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => setFormInView(entry.isIntersecting), { threshold: 0.15 });
    observer.observe(form);
    return () => observer.disconnect();
  }, [form]);

  // Keeps the WhatsApp button above that bar.
  useEffect(() => {
    const setHeight = (height: number) => document.body.style.setProperty("--order-bar-h", `${height}px`);
    if (!jumpBar) return;
    setHeight(jumpBar.offsetHeight);
    return () => setHeight(0);
  }, [jumpBar]);

  function markShort(slug: string, isShort: boolean) {
    setShortStyles((current) => {
      if (current.has(slug) === isShort) return current;
      const next = new Set(current);
      if (isShort) next.add(slug);
      else next.delete(slug);
      return next;
    });
  }

  if (placedOrder) {
    return <OrderConfirmation order={placedOrder} />;
  }

  if (!isLoaded || !hasCheckedPlaced) {
    return <p className="px-4 py-16 text-sm text-[var(--text-soft)] sm:px-6 lg:px-10">Loading your order...</p>;
  }

  if (summary.lines.length === 0) {
    return (
      <section className="py-10">
        <div className="px-4 sm:px-6 lg:px-10">
          <h1 className="text-3xl font-semibold tracking-[-0.01em]">Your order is empty</h1>
          <p className="mt-2 text-sm text-[var(--text-soft)]">Tap + on any style to add 6 pieces.</p>
          <Link
            href="/#all-styles"
            className="mt-6 inline-flex min-h-12 items-center justify-center bg-[var(--ink)] px-6 text-sm font-semibold text-white"
          >
            Browse styles
          </Link>
        </div>
        <p className="label mb-4 mt-12 px-4 sm:px-6 lg:px-10">New arrivals</p>
        <ProductGrid products={newArrivals.slice(0, 4)} />
      </section>
    );
  }

  function payloadItems(): PayloadItem[] {
    return entries.map(({ productSlug, quantity }) => {
      const item: PayloadItem = { productSlug, quantity };
      const sizes = parseSizeRange(productBySlug.get(productSlug)?.sizeRange);
      if (SIZE_ORDERS_SENT && sizes.length > 0) {
        const split = fitSplitToTotal(splits[productSlug] ?? starterSplit(sizes), sizes, quantity);
        item.sizes = sizes
          .filter((size) => split[size] > 0)
          .map((size) => ({ size, quantity: split[size] }));
      }
      return item;
    });
  }

  function toPlacedOrder(receipt: OrderReceipt, items: PayloadItem[]): PlacedOrder {
    let whatsappPhone = whatsappNumber.trim();
    try {
      whatsappPhone = normalizeSriLankaMobile(whatsappNumber);
    } catch {
      // The server already accepted it, so keep what the buyer typed.
    }
    const itemBySlug = new Map(items.map((item) => [item.productSlug, item]));

    return {
      reference: receipt.reference,
      productTotalLkr: receipt.productTotalLkr,
      createdAt: receipt.createdAt,
      customerName: customerName.trim(),
      whatsappPhone,
      ...(receipt.weekOffer ? { weekOffer: true } : {}),
      items: summary.lines.flatMap((line) => {
        const product = productBySlug.get(line.productSlug);
        if (!product) return [];
        const sent = itemBySlug.get(line.productSlug);
        return [
          {
            productSlug: line.productSlug,
            productId: product.id,
            title: product.title,
            coverImage: product.coverImage,
            unitPriceLkr: line.unitPriceLkr,
            quantity: line.quantity,
            lineTotalLkr: line.lineTotalLkr,
            sizes: sent?.sizes,
          },
        ];
      }),
    };
  }

  /** Styles, pieces and prices in the order, for the ad and analytics events. Never the buyer's details. */
  function orderEcommerce(totalLkr?: number) {
    return ecommerceProperties(
      summary.lines.flatMap((line) => {
        const product = productBySlug.get(line.productSlug);
        return product
          ? [{ id: product.id, name: product.title, priceLkr: product.unitPriceLkr, quantity: line.quantity }]
          : [];
      }),
      totalLkr,
    );
  }

  function startCheckout() {
    if (hasStartedCheckout.current) return;
    hasStartedCheckout.current = true;
    trackAnalyticsEvent("begin_checkout", orderEcommerce());
  }

  function goToForm() {
    form?.scrollIntoView({ block: "start" });
    nameRef.current?.focus({ preventScroll: true });
  }

  async function placeOrder() {
    const errors = checkFields(customerName, whatsappNumber);
    setFieldErrors(errors);
    if (errors.name || errors.phone) {
      trackAnalyticsEvent("order_error", { reason: "validation" });
      (errors.name ? nameRef : phoneRef).current?.focus();
      return;
    }
    trackAnalyticsEvent("submit_order");

    const activeKey =
      idempotency.current?.cartSignature === cartSignature
        ? idempotency.current.key
        : crypto.randomUUID();
    idempotency.current = { cartSignature, key: activeKey };
    const payload: PlaceOrderPayload = {
      customerName,
      whatsappNumber,
      idempotencyKey: activeKey,
      items: payloadItems(),
    };

    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          // The server sends the order to Meta only when the buyer did not turn measurement off.
          "X-Tracking-Consent": hasTrackingConsent() ? "granted" : "declined",
        },
        body: JSON.stringify(payload),
      });
      const result = (await response.json()) as OrderReceipt & { message?: string };
      if (!response.ok) {
        trackAnalyticsEvent("order_error", { reason: `http_${response.status}` });
        setErrorMessage(result.message || recoveryMessage);
        return;
      }
      // The public order number lets Meta and Google count each order once.
      trackAnalyticsEvent("order_placed", {
        transaction_id: String(result.publicNumber),
        ...orderEcommerce(result.productTotalLkr),
      });

      idempotency.current = null;
      const order = toPlacedOrder(result, payload.items);
      // GA4 lead for this order (owner marks it as a key event). Counted once per order;
      // the confirmation WhatsApp button uses the same guard, so a tap there cannot double-count.
      trackGenerateLead(
        {
          style: summary.lines.map((line) => productBySlug.get(line.productSlug)?.id ?? line.productSlug).join(","),
          pieces: summary.itemCount,
        },
        order.reference,
      );
      savePlacedOrder(order);
      window.history.replaceState(null, "", `/order?${placedOrderParam}=${encodeURIComponent(order.reference)}`);
      setPlacedOrder(order);
      clear();
    } catch {
      trackAnalyticsEvent("order_error", { reason: "network" });
      setErrorMessage(recoveryMessage);
    } finally {
      setIsSubmitting(false);
    }
  }

  // Buy-6-get-6 styles earn free pieces at any time; other styles only while the dated offer is on.
  const freePieceTotal = summary.lines.reduce(
    (total, line) => total + freePiecesFor(productBySlug.get(line.productSlug)?.id ?? "", line.quantity, offer.active),
    0,
  );

  return (
    // Phone order: styles, then straight to the two boxes and Place order, then "Continue shopping".
    // Big screens: styles on the left, the checkout box on the right.
    <div className="mx-auto grid max-w-[1200px] gap-x-10 gap-y-5 px-4 py-6 sm:px-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:items-start lg:px-10">
      <section className="lg:col-start-1 lg:row-start-1">
        <p className="label text-[var(--text-soft)]">Your order</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-[-0.01em]">Check your styles</h1>

        <div className="mt-6 divide-y divide-[var(--line)] border-y border-[var(--line)]">
          {summary.lines.map((line) => {
            const product = productBySlug.get(line.productSlug);
            if (!product) return null;
            return (
              <OrderLineItem
                key={line.productSlug}
                product={product}
                lineTotalLkr={line.lineTotalLkr}
                onShortChange={(isShort) => markShort(line.productSlug, isShort)}
              />
            );
          })}
        </div>
      </section>

      <section
        aria-label="Place your order"
        className="border border-[var(--line)] p-5 sm:p-6 lg:sticky lg:top-20 lg:col-start-2 lg:row-span-2 lg:row-start-1"
      >
        {/* The two boxes come first, so a phone reaches them right under the styles. */}
        <form
          ref={setForm}
          noValidate
          className="scroll-mt-20 space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            void placeOrder();
          }}
        >
          <label className="block space-y-1.5">
            <span className="text-sm font-semibold">Name</span>
            <input
              ref={nameRef}
              required
              type="text"
              name="name"
              maxLength={100}
              autoComplete="name"
              autoCapitalize="words"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="next"
              aria-invalid={fieldErrors.name ? true : undefined}
              aria-describedby={fieldErrors.name ? "order-name-error" : undefined}
              value={customerName}
              onFocus={startCheckout}
              onChange={(event) => {
                setCustomerName(event.target.value);
                if (fieldErrors.name) setFieldErrors((current) => ({ ...current, name: undefined }));
              }}
              className={`${fieldClass} ${fieldErrors.name ? "border-[var(--danger)]" : "border-[var(--line)]"}`}
            />
            {fieldErrors.name ? (
              <span id="order-name-error" role="alert" className="block text-sm text-[var(--danger)]">
                {fieldErrors.name}
              </span>
            ) : null}
          </label>
          <label className="block space-y-1.5">
            <span className="text-sm font-semibold">WhatsApp number</span>
            <input
              ref={phoneRef}
              required
              type="tel"
              name="tel"
              inputMode="tel"
              autoComplete="tel"
              maxLength={20}
              enterKeyHint="done"
              placeholder="077 123 4567"
              aria-invalid={fieldErrors.phone ? true : undefined}
              aria-describedby={fieldErrors.phone ? "order-phone-error" : undefined}
              value={whatsappNumber}
              onFocus={startCheckout}
              onChange={(event) => {
                setWhatsappNumber(event.target.value);
                if (fieldErrors.phone) setFieldErrors((current) => ({ ...current, phone: undefined }));
              }}
              className={`${fieldClass} ${fieldErrors.phone ? "border-[var(--danger)]" : "border-[var(--line)]"}`}
            />
            {fieldErrors.phone ? (
              <span id="order-phone-error" role="alert" className="block text-sm text-[var(--danger)]">
                {fieldErrors.phone}
              </span>
            ) : null}
          </label>

          <dl className="space-y-1.5 border-t border-[var(--line)] pt-4 text-sm">
            <div className="flex justify-between">
              <dt className="text-[var(--text-soft)]">Pieces</dt>
              <dd>
                {summary.itemCount} ({summary.styleCount} {summary.styleCount === 1 ? "style" : "styles"})
              </dd>
            </div>
            {offer.active ? (
              <div className="flex justify-between gap-3">
                <dt className="text-[var(--text-soft)]">Delivery</dt>
                <dd className="text-right font-semibold text-[var(--deal)]">Free · ends {offerEndLabel}</dd>
              </div>
            ) : null}
            {offer.active || freePieceTotal > 0 ? (
              <div className="flex justify-between">
                <dt className="text-[var(--text-soft)]">Free pieces</dt>
                <dd className={freePieceTotal > 0 ? "font-semibold text-[var(--deal)]" : ""}>{freePieceTotal}</dd>
              </div>
            ) : null}
            <div className="flex items-baseline justify-between pt-1">
              <dt className="font-semibold">Product total</dt>
              <dd className="text-2xl font-semibold">{formatLkr(summary.productTotalLkr)}</dd>
            </div>
          </dl>

          {errorMessage ? (
            <p role="alert" className="border border-[var(--danger)] p-3 text-sm leading-6 text-[var(--danger)]">
              {errorMessage}
            </p>
          ) : null}

          {hasShortStyle ? (
            <p className="text-sm leading-6 text-[var(--danger)]">
              Each style needs 6 pieces or more before you place the order.
            </p>
          ) : null}

          <button
            type="submit"
            disabled={isSubmitting || hasShortStyle}
            className="flex min-h-14 w-full items-center justify-center bg-[var(--ink)] px-6 text-base font-semibold uppercase tracking-[0.08em] text-white disabled:opacity-60"
          >
            {isSubmitting ? "Placing order..." : "Place order"}
          </button>
          <p className="text-center text-sm font-semibold">No payment now. We call you.</p>
        </form>
      </section>

      <Link
        href="/#all-styles"
        className="justify-self-start text-sm underline underline-offset-4 lg:col-start-1 lg:row-start-2"
      >
        Continue shopping
      </Link>

      {!formInView ? (
        <div
          ref={setJumpBar}
          className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--line)] bg-white px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 lg:hidden"
        >
          <button
            type="button"
            onClick={goToForm}
            className="flex min-h-12 w-full items-center justify-center gap-2 bg-[var(--ink)] px-5 text-sm font-semibold text-white"
          >
            Go to place order · {formatLkr(summary.productTotalLkr)}
            <svg aria-hidden width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 5v14M6 13l6 6 6-6" />
            </svg>
          </button>
        </div>
      ) : null}
    </div>
  );
}

function OrderLineItem({
  product,
  lineTotalLkr,
  onShortChange,
}: {
  product: CatalogProductView;
  lineTotalLkr: number;
  onShortChange: (isShort: boolean) => void;
}) {
  const line = useOrderLine(product);
  const [showSizes, setShowSizes] = useState(false);
  // A size change that drops under 6 stays here as a draft until it is valid again.
  const [draft, setDraft] = useState<SizeSplit | null>(null);
  const split = draft ?? line.split;
  const href = `/products/${product.slug}`;

  function changeSplit(next: SizeSplit) {
    const saved = sumSplit(next) >= MIN_ORDER_QUANTITY && line.setSplit(next);
    setDraft(saved ? null : next);
    onShortChange(!saved);
  }

  function remove() {
    onShortChange(false);
    line.remove();
  }

  return (
    <article className="grid grid-cols-[4.5rem_minmax(0,1fr)] gap-4 py-5 sm:grid-cols-[6rem_minmax(0,1fr)]">
      <Link href={href} className="relative aspect-[3/4] bg-[var(--fill)]" tabIndex={-1} aria-hidden>
        {product.coverImage ? <Image src={product.coverImage} alt="" fill sizes="96px" className="object-cover" /> : null}
      </Link>

      <div className="min-w-0">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="label text-[var(--text-soft)]">Style {product.id}</p>
            <Link href={href} className="mt-0.5 block text-sm font-semibold leading-snug hover:underline">
              {product.title}
            </Link>
          </div>
          <p className="shrink-0 text-sm font-semibold">{formatLkr(lineTotalLkr)}</p>
        </div>
        <p className="mt-1 text-xs text-[var(--text-soft)]">{formatLkr(product.unitPriceLkr ?? 0)} each</p>

        {line.isSized ? (
          <div className="mt-3">
            <div className="flex items-center justify-between gap-3 text-sm">
              {/* What is saved in the order; an unsaved draft under 6 shows only in the rows below. */}
              <p>{formatSplit(line.split, line.sizes)}</p>
              <button
                type="button"
                aria-expanded={showSizes}
                onClick={() => setShowSizes((value) => !value)}
                className="min-h-11 shrink-0 px-1 text-xs underline underline-offset-4 md:hidden"
              >
                {showSizes ? "Hide sizes" : "Change sizes"}
              </button>
            </div>
            <div className={`mt-2 ${showSizes ? "block" : "hidden md:block"}`}>
              <SizeQuantityRows sizes={line.sizes} split={split} unitPriceLkr={product.unitPriceLkr ?? 0} onChange={changeSplit} />
            </div>
          </div>
        ) : (
          <div className="mt-3">
            <QuantityInput value={line.quantity} min={MIN_ORDER_QUANTITY} onChange={(next) => line.setQuantity(next)} />
          </div>
        )}

        <FreePieceNote productId={product.id} quantity={line.quantity} className="mt-2" />

        <button
          type="button"
          onClick={remove}
          className="mt-2 min-h-11 text-xs text-[var(--danger)] underline underline-offset-4"
        >
          Remove
        </button>
      </div>
    </article>
  );
}
