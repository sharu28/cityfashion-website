"use client";

import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";

type ProductRailProps = {
  /** Names the row for screen readers, e.g. "Deal styles". */
  label: string;
  children: ReactNode;
  /** Classes for each card's width. The row shows part of the next card so buyers know it moves. */
  itemClassName?: string;
  /** Colour of the progress track and arrows. "deal" for the deals band. */
  tone?: "ink" | "deal";
  /** Extra classes for the list, e.g. "reveal-stagger". */
  listClassName?: string;
};

function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

/**
 * A sideways row of product cards.
 * Phones swipe. Computers get Previous / Next buttons, because a mouse wheel cannot move a row
 * sideways. A thin bar under the row shows where the buyer is and how much is left.
 */
export function ProductRail({
  label,
  children,
  itemClassName = "w-[46vw] sm:w-[30vw] lg:w-[22vw]",
  tone = "ink",
  listClassName = "",
}: ProductRailProps) {
  const listRef = useRef<HTMLUListElement>(null);
  const [state, setState] = useState({ atStart: true, atEnd: false, progress: 0, visible: 1 });

  const measure = useCallback(() => {
    const list = listRef.current;
    if (!list) return;
    const max = list.scrollWidth - list.clientWidth;
    setState({
      atStart: list.scrollLeft <= 4,
      atEnd: list.scrollLeft >= max - 4,
      progress: max > 0 ? list.scrollLeft / max : 0,
      visible: list.scrollWidth > 0 ? Math.min(1, list.clientWidth / list.scrollWidth) : 1,
    });
  }, []);

  useEffect(() => {
    measure();
    const list = listRef.current;
    if (!list || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(list);
    return () => observer.disconnect();
  }, [measure]);

  function move(direction: 1 | -1) {
    const list = listRef.current;
    if (!list) return;
    // Move by what is on screen less one card, so the last card seen stays in view as a guide.
    const card = list.firstElementChild as HTMLElement | null;
    const step = Math.max(list.clientWidth - (card?.offsetWidth ?? 0), card?.offsetWidth ?? list.clientWidth);
    list.scrollBy({ left: direction * step, behavior: prefersReducedMotion() ? "auto" : "smooth" });
  }

  const items = Array.isArray(children) ? children : [children];
  const scrolls = state.visible < 0.999;
  const accent = tone === "deal" ? "bg-[var(--deal)]" : "bg-[var(--ink)]";
  const arrowTone = tone === "deal" ? "text-[var(--deal)]" : "text-[var(--ink)]";
  // Round white buttons on the row's edges, level with the photos. Hidden at either end, and on
  // phones, where a swipe does the job.
  const arrowBase = `absolute top-[38%] z-10 hidden h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white shadow-[0_2px_12px_rgba(0,0,0,0.18)] transition-[opacity,transform] hover:scale-105 disabled:pointer-events-none disabled:opacity-0 sm:flex ${arrowTone}`;

  return (
    <div role="region" aria-roledescription="carousel" aria-label={label}>
      <div className="relative">
        <ul
          ref={listRef}
          onScroll={measure}
          className={`no-scrollbar flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto overscroll-x-contain px-4 sm:scroll-px-6 sm:px-6 lg:scroll-px-10 lg:px-10 ${listClassName}`}
        >
          {items.map((child, index) => (
            // Relative, so hidden text inside a card stays inside the row and cannot widen the page.
            <li key={index} className={`relative shrink-0 snap-start ${itemClassName}`}>
              {child}
            </li>
          ))}
        </ul>

        {scrolls ? (
          <>
            <button
              type="button"
              aria-label="Previous styles"
              onClick={() => move(-1)}
              disabled={state.atStart}
              className={`${arrowBase} left-3 lg:left-6`}
            >
              <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25">
                <path d="m15 18-6-6 6-6" />
              </svg>
            </button>
            <button
              type="button"
              aria-label="Next styles"
              onClick={() => move(1)}
              disabled={state.atEnd}
              className={`${arrowBase} right-3 lg:right-6`}
            >
              <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25">
                <path d="m9 18 6-6-6-6" />
              </svg>
            </button>
          </>
        ) : null}
      </div>

      {scrolls ? (
        <div aria-hidden className="mx-4 mt-6 h-[3px] overflow-hidden bg-[var(--ink)]/10 sm:mx-6 lg:mx-10">
          <span
            className={`block h-full ${accent} transition-[transform] duration-150 ease-out`}
            style={{
              width: `${state.visible * 100}%`,
              transform: `translateX(${(state.progress * (1 - state.visible) * 100) / state.visible}%)`,
            }}
          />
        </div>
      ) : null}
    </div>
  );
}
