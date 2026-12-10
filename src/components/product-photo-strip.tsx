"use client";

import Image from "next/image";
import Link from "next/link";
import { type PointerEvent, type ReactNode, useEffect, useRef, useState } from "react";

import imageLoader from "@/lib/image-loader";
import { usePageLoaded } from "@/lib/use-page-loaded";

const maxMarkers = 8;
/** How long each photo shows while the mouse rests on a card. */
export const HOVER_PHOTO_MS = 1400;
/** Photos kept ready ahead of the one on show, so a swipe does not wait for them. */
const READ_AHEAD = 3;
/**
 * A buyer who swipes fast gets ahead of the sharp photos. So once the strip moves, small quick
 * copies of the photos this far ahead are fetched too, and each shows until its sharp photo is in.
 */
const PREVIEW_AHEAD = 8;
const PREVIEW_WIDTH = 320;

type ProductPhotoStripProps = {
  images: string[];
  title: string;
  imageSizes: string;
  href?: string;
  aspect?: "3/4" | "4/5";
  showMarkers?: boolean;
  /** Preload the first photo. Use only for the main photo of a page. */
  eagerFirst?: boolean;
  /**
   * For cards at the top of a page: fetch the first photo straight away ("eager"), or ahead of
   * everything else ("high"). Other cards wait until they are near the screen.
   */
  firstPhotoLoading?: "eager" | "high";
  /** Overlays drawn on top of the photo (badge, add button). */
  children?: ReactNode;
  /** Play the photos while a mouse rests on the strip. Off on the product page, where buyers browse by hand. */
  autoplay?: boolean;
  /** Always show the Previous / Next arrows on computers, not only on hover. */
  persistentArrows?: boolean;
  /** Ask the strip to show a photo. `at` changes on every request, so the same photo can be asked for again. */
  requestedIndex?: { index: number; at: number } | null;
  onActiveChange?: (index: number) => void;
  /**
   * Let a finger or trackpad swipe move the photos. Off for cards inside a sideways row, so the
   * same swipe moves the row instead of getting stuck on one card's photos.
   */
  swipe?: boolean;
};

function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Swipe sideways on a phone. On a computer, resting the mouse on the card plays the photos slowly.
 * Uses native scroll-snap so vertical page scrolling that starts on a photo keeps working.
 */
export function ProductPhotoStrip({
  images: rawImages,
  title,
  imageSizes,
  href,
  aspect = "3/4",
  showMarkers = true,
  eagerFirst = false,
  firstPhotoLoading,
  children,
  autoplay = true,
  persistentArrows = false,
  requestedIndex = null,
  onActiveChange,
  swipe = true,
}: ProductPhotoStripProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const stripRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [isHovering, setIsHovering] = useState(false);
  // Some styles list the same photo twice; show it once.
  const images = Array.from(new Set(rawImages));
  const count = images.length;

  // A card opens with its first photo only. A style can have 60 photos, and the browser used to
  // fetch several hidden ones per card together with the first, which made every first photo slow.
  // The rest wait until the page's opening photos are in (or the buyer touches this card), and
  // only while the card is on screen. From then on the next photos are fetched ahead of the buyer,
  // so a swipe does not wait for them.
  const pageLoaded = usePageLoaded();
  /** A finger or the mouse is on the card. */
  const [touched, setTouched] = useState(false);
  /** The buyer has moved the strip by hand: a swipe, an arrow or a marker. */
  const [moved, setMoved] = useState(false);
  /** Photos that have finished arriving. */
  const [arrived, setArrived] = useState<number[]>([]);
  const [onScreen, setOnScreen] = useState(false);
  const browsing = moved || active > 0;
  // A browser that cannot tell us is treated as showing the card.
  const here = onScreen || typeof IntersectionObserver === "undefined";
  const extrasAllowed = here && (pageLoaded || touched || browsing);

  function markArrived(index: number) {
    setArrived((current) => (current.includes(index) ? current : [...current, index]));
  }

  /** Should this photo be on the page yet? Until then an empty frame keeps its place in the strip. */
  function isWanted(index: number) {
    // The first photo, the one on show, and any that already arrived (so going back is instant).
    if (index === 0 || index === active || arrived.includes(index)) return true;
    if (!extrasAllowed) return false;
    if (index === active - 1) return true;
    if (index < active || index > active + READ_AHEAD) return false;
    // Photos ahead come one at a time, nearest first, so the one the buyer sees next is never
    // slowed down by the ones after it.
    for (let between = active; between < index; between++) {
      if (!arrived.includes(between)) return false;
    }
    return true;
  }

  /**
   * A small quick copy to show in the frame until the sharp photo is in. Only for a buyer who moves
   * the strip by hand; the slideshow under a resting mouse is slow enough for the sharp photos.
   */
  function previewOf(image: string, index: number) {
    if (!moved || !here || index === 0 || arrived.includes(index)) return undefined;
    if (index < active || index > active + PREVIEW_AHEAD) return undefined;
    return { backgroundImage: `url("${imageLoader({ src: image, width: PREVIEW_WIDTH })}")` };
  }

  useEffect(() => {
    const root = rootRef.current;
    if (!root || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver((entries) => setOnScreen(entries[entries.length - 1].isIntersecting));
    observer.observe(root);
    return () => observer.disconnect();
  }, []);
  const aspectClass = aspect === "4/5" ? "aspect-[4/5]" : "aspect-[3/4]";
  const arrowVisibility = persistentArrows
    ? "disabled:hidden md:flex"
    : "opacity-0 transition-opacity focus-visible:opacity-100 disabled:hidden group-hover/strip:opacity-100 md:flex";

  function goTo(index: number) {
    const strip = stripRef.current;
    if (!strip) return;
    const target = Math.max(0, Math.min(count - 1, index));
    strip.scrollTo({ left: target * strip.clientWidth, behavior: prefersReducedMotion() ? "auto" : "smooth" });
    setActive(target);
  }

  function onScroll() {
    const strip = stripRef.current;
    if (!strip || strip.clientWidth === 0) return;
    // Moved by hand, not by the slow slideshow under a resting mouse.
    if (strip.scrollLeft > 0 && !(autoplay && isHovering)) setMoved(true);
    setActive(Math.max(0, Math.min(count - 1, Math.round(strip.scrollLeft / strip.clientWidth))));
  }

  useEffect(() => {
    onActiveChange?.(active);
  }, [active, onActiveChange]);

  useEffect(() => {
    if (!requestedIndex) return;
    const strip = stripRef.current;
    if (!strip) return;
    const target = Math.max(0, Math.min(count - 1, requestedIndex.index));
    // Jumps from a colour or a small photo go straight there instead of sliding past every photo between.
    strip.scrollTo({ left: target * strip.clientWidth, behavior: "auto" });
    queueMicrotask(() => setActive(target));
  }, [requestedIndex, count]);

  // Play the photos one by one while a mouse rests on the card. Moving the mouse does not change the photo.
  useEffect(() => {
    if (!autoplay || !isHovering || count < 2 || prefersReducedMotion()) return;
    const timer = window.setInterval(() => {
      setActive((current) => {
        const next = (current + 1) % count;
        const strip = stripRef.current;
        if (strip) strip.scrollTo({ left: next * strip.clientWidth, behavior: "smooth" });
        return next;
      });
    }, HOVER_PHOTO_MS);
    return () => window.clearInterval(timer);
  }, [autoplay, isHovering, count]);

  function onPointerEnter(event: PointerEvent<HTMLDivElement>) {
    // A finger landing on the card or a mouse moving onto it: get the next photo ready.
    setTouched(true);
    if (event.pointerType === "mouse") setIsHovering(true);
  }

  function onPointerLeave(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== "mouse") return;
    setIsHovering(false);
    if (!autoplay) return;
    const strip = stripRef.current;
    if (strip) strip.scrollTo({ left: 0, behavior: "auto" });
    setActive(0);
  }

  /** A tap or click on an arrow or marker hands control to the buyer, so the slideshow stops. */
  function pick(index: number) {
    setMoved(true);
    setIsHovering(false);
    goTo(index);
  }

  if (count === 0) {
    return (
      <div className={`relative ${aspectClass} flex items-center justify-center bg-[var(--fill)] text-xs text-[var(--text-soft)]`}>
        No photo yet
        {children}
      </div>
    );
  }

  const firstPhotoProps = eagerFirst
    ? { preload: true, fetchPriority: "high" as const }
    : firstPhotoLoading
      ? { loading: "eager" as const, fetchPriority: firstPhotoLoading === "high" ? ("high" as const) : undefined }
      : { loading: "lazy" as const };

  return (
    <div ref={rootRef} className="group/strip" onPointerEnter={onPointerEnter} onPointerLeave={onPointerLeave}>
      <div className={`relative ${aspectClass} overflow-hidden bg-[var(--fill)]`}>
        <div
          ref={stripRef}
          data-photo-strip
          onScroll={onScroll}
          style={swipe ? { touchAction: "pan-x pan-y" } : undefined}
          className={`no-scrollbar flex h-full snap-x snap-mandatory ${swipe ? "overflow-x-auto overscroll-x-contain" : "overflow-x-hidden"}`}
        >
          {images.map((image, index) => {
            const label = `${title}, photo ${index + 1} of ${count}`;
            const photo = isWanted(index) ? (
              <Image
                src={image}
                alt={label}
                fill
                sizes={imageSizes}
                className="object-cover"
                draggable={false}
                onLoad={() => markArrived(index)}
                // Later photos are only put on the page when wanted, so fetch them at once: the one
                // on show first, the ones kept ready behind everything the buyer can see.
                {...(index === 0
                  ? firstPhotoProps
                  : { loading: "eager" as const, fetchPriority: index === active ? ("high" as const) : ("low" as const) })}
              />
            ) : null;
            return (
              <div key={image} className="relative h-full w-full shrink-0 snap-start bg-cover bg-center" style={previewOf(image, index)}>
                {href ? (
                  <Link href={href} tabIndex={index === 0 ? undefined : -1} className="relative block h-full w-full" aria-label={label}>
                    {photo}
                  </Link>
                ) : (
                  photo
                )}
              </div>
            );
          })}
        </div>

        {count > 1 ? (
          <>
            <button
              type="button"
              aria-label="Previous photo"
              onClick={() => pick(active - 1)}
              disabled={active === 0}
              className={`absolute left-0 top-1/2 hidden h-11 w-9 -translate-y-1/2 items-center justify-center bg-white/90 ${arrowVisibility}`}
            >
              <svg aria-hidden width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="m15 18-6-6 6-6" />
              </svg>
            </button>
            <button
              type="button"
              aria-label="Next photo"
              onClick={() => pick(active + 1)}
              disabled={active === count - 1}
              className={`absolute right-0 top-1/2 hidden h-11 w-9 -translate-y-1/2 items-center justify-center bg-white/90 ${arrowVisibility}`}
            >
              <svg aria-hidden width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="m9 18 6-6-6-6" />
              </svg>
            </button>
          </>
        ) : null}

        {children}
      </div>

      {showMarkers && count > 1 ? (
        count > maxMarkers ? (
          <p className="px-2.5 pt-2 text-[0.6875rem] tabular-nums text-[var(--text-soft)]" aria-live="polite">
            {active + 1} / {count}
          </p>
        ) : (
          <div className="flex gap-1 px-2.5 pt-2">
            {images.map((image, index) => (
              <button
                key={image}
                type="button"
                aria-label={`Photo ${index + 1} of ${count}`}
                aria-current={index === active ? "true" : undefined}
                onClick={() => pick(index)}
                // Keyboard users move with Previous/Next; one stop per marker would bury the grid in tab stops.
                tabIndex={-1}
                // 24px tap area around a small square marker.
                className="group/marker -my-2 flex h-6 w-3.5 items-center justify-center"
              >
                <span
                  className={`block h-1.5 w-2.5 transition-colors ${
                    index === active ? "bg-[var(--ink)]" : "bg-[var(--line)] group-hover/marker:bg-[var(--text-soft)]"
                  }`}
                />
              </button>
            ))}
          </div>
        )
      ) : null}
    </div>
  );
}
