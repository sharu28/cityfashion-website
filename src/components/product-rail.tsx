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
  /**
   * Drift slowly from right to left, round and round. Waits while a buyer points at, touches or
   * tabs into the row, and stays still for people who ask their device for less motion.
   */
  autoScroll?: boolean;
};

/** Seconds for the row to drift by one card. */
const SECONDS_PER_CARD = 8;
/** How long the row waits after a buyer moves it by hand. */
const HOLD_MS = 3000;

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
  autoScroll = false,
}: ProductRailProps) {
  const listRef = useRef<HTMLUListElement>(null);
  const [state, setState] = useState({ atStart: true, atEnd: false, progress: 0, visible: 1 });
  const [canDrift, setCanDrift] = useState(false);
  const [stopped, setStopped] = useState(false);
  const pointedAt = useRef(false);
  const focused = useRef(false);
  const holdUntil = useRef(0);

  const items = Array.isArray(children) ? children : [children];
  const count = items.length;
  const scrolls = state.visible < 0.999;
  // The cards are drawn a second time after the first set, so the row can go round without a gap.
  const loops = canDrift && scrolls;

  /** Width of one full set of cards, or 0 when there is no second set. */
  const setWidth = useCallback(() => {
    const cards = listRef.current?.children;
    if (!cards || cards.length <= count) return 0;
    return (cards[count] as HTMLElement).offsetLeft - (cards[0] as HTMLElement).offsetLeft;
  }, [count]);

  const hold = useCallback(() => {
    holdUntil.current = performance.now() + HOLD_MS;
  }, []);

  const measure = useCallback(() => {
    const list = listRef.current;
    if (!list) return;
    const loop = setWidth();
    if (loop > 0) {
      setState({
        atStart: false,
        atEnd: false,
        progress: (list.scrollLeft % loop) / loop,
        visible: Math.min(1, list.clientWidth / (list.scrollWidth - loop)),
      });
      return;
    }
    const max = list.scrollWidth - list.clientWidth;
    setState({
      atStart: list.scrollLeft <= 4,
      atEnd: list.scrollLeft >= max - 4,
      progress: max > 0 ? list.scrollLeft / max : 0,
      visible: list.scrollWidth > 0 ? Math.min(1, list.clientWidth / list.scrollWidth) : 1,
    });
  }, [setWidth]);

  useEffect(() => {
    measure();
    const list = listRef.current;
    if (!list || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(list);
    return () => observer.disconnect();
  }, [measure]);

  useEffect(() => {
    if (!autoScroll || typeof window.matchMedia !== "function") return;
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setCanDrift(!query.matches);
    update();
    query.addEventListener?.("change", update);
    return () => query.removeEventListener?.("change", update);
  }, [autoScroll]);

  // Keyboard users tab through each card once, not again through its copy.
  useEffect(() => {
    if (!loops) return;
    listRef.current
      ?.querySelectorAll<HTMLElement>(":scope > [data-copy] :is(a, button)")
      .forEach((element) => element.setAttribute("tabindex", "-1"));
  }, [loops, count]);

  useEffect(() => {
    const list = listRef.current;
    if (!list || !loops || stopped) return;
    let frame = 0;
    let last = 0;
    // Kept here because some browsers round scrollLeft, which would swallow such small steps.
    let position = list.scrollLeft;

    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const elapsed = Math.min(now - last, 100);
      last = now;
      // The buyer (or a swipe that is still gliding) moved the row: carry on from there, a little later.
      if (Math.abs(list.scrollLeft - position) > 2) {
        position = list.scrollLeft;
        holdUntil.current = Math.max(holdUntil.current, now + HOLD_MS);
      }
      if (pointedAt.current || focused.current || now < holdUntil.current) return;
      const loop = setWidth();
      if (loop <= 0) return;
      position += (loop / count / SECONDS_PER_CARD) * (elapsed / 1000);
      if (position >= loop) position -= loop;
      list.scrollLeft = position;
    };
    const start = () => {
      cancelAnimationFrame(frame);
      last = performance.now();
      frame = requestAnimationFrame(tick);
    };

    if (typeof IntersectionObserver === "undefined") {
      start();
      return () => cancelAnimationFrame(frame);
    }
    // Only moves while it is on screen.
    const observer = new IntersectionObserver((entries) => {
      if (entries[entries.length - 1].isIntersecting) start();
      else cancelAnimationFrame(frame);
    });
    observer.observe(list);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [loops, stopped, count, setWidth]);

  function move(direction: 1 | -1) {
    const list = listRef.current;
    if (!list) return;
    // Move by what is on screen less one card, so the last card seen stays in view as a guide.
    const card = list.firstElementChild as HTMLElement | null;
    const step = Math.max(list.clientWidth - (card?.offsetWidth ?? 0), card?.offsetWidth ?? list.clientWidth);
    const loop = setWidth();
    if (loop > 0) {
      hold();
      // Step to the same place in the other set first, so there is always room to move.
      if (direction === -1 && list.scrollLeft < step) list.scrollLeft += loop;
      else if (direction === 1 && list.scrollLeft >= loop) list.scrollLeft -= loop;
    }
    list.scrollBy({ left: direction * step, behavior: prefersReducedMotion() ? "auto" : "smooth" });
  }

  const accent = tone === "deal" ? "bg-[var(--deal)]" : "bg-[var(--ink)]";
  const arrowTone = tone === "deal" ? "text-[var(--deal)]" : "text-[var(--ink)]";
  // Round white buttons on the row's edges, level with the photos. Hidden at either end, and on
  // phones, where a swipe does the job.
  const arrowBase = `absolute top-[38%] z-10 hidden h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white shadow-[0_2px_12px_rgba(0,0,0,0.18)] transition-[opacity,transform] hover:scale-105 disabled:pointer-events-none disabled:opacity-0 sm:flex ${arrowTone}`;

  return (
    <div role="region" aria-roledescription="carousel" aria-label={label}>
      <div
        className="relative"
        onPointerEnter={(event) => {
          if (event.pointerType === "mouse") pointedAt.current = true;
        }}
        onPointerLeave={(event) => {
          if (event.pointerType === "mouse") pointedAt.current = false;
        }}
        onTouchStart={() => {
          pointedAt.current = true;
        }}
        onTouchEnd={() => {
          pointedAt.current = false;
          hold();
        }}
        onTouchCancel={() => {
          pointedAt.current = false;
          hold();
        }}
        onFocus={(event) => {
          // Only for keyboard focus: a clicked arrow keeps focus and would stop the row for good.
          focused.current = event.target.matches(":focus-visible");
        }}
        onBlur={() => {
          focused.current = false;
        }}
      >
        <ul
          ref={listRef}
          onScroll={measure}
          className={`no-scrollbar flex ${loops ? "" : "snap-x snap-mandatory"} scroll-px-4 gap-3 overflow-x-auto overscroll-x-contain px-4 sm:scroll-px-6 sm:px-6 lg:scroll-px-10 lg:px-10 ${listClassName}`}
        >
          {items.map((child, index) => (
            // Relative, so hidden text inside a card stays inside the row and cannot widen the page.
            <li key={index} className={`relative shrink-0 snap-start ${itemClassName}`}>
              {child}
            </li>
          ))}
          {loops
            ? items.map((child, index) => (
                <li key={`copy-${index}`} data-copy aria-hidden className={`relative shrink-0 ${itemClassName}`}>
                  {child}
                </li>
              ))
            : null}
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
        <div className="mx-4 mt-6 flex items-center gap-2 sm:mx-6 lg:mx-10">
          <div aria-hidden className="h-[3px] flex-1 overflow-hidden bg-[var(--ink)]/10">
            <span
              className={`block h-full ${accent} transition-[transform] duration-150 ease-out`}
              style={{
                width: `${state.visible * 100}%`,
                transform: `translateX(${(state.progress * (1 - state.visible) * 100) / state.visible}%)`,
              }}
            />
          </div>
          {loops ? (
            <button
              type="button"
              aria-label={stopped ? "Start moving the photos" : "Stop moving the photos"}
              onClick={() => setStopped((current) => !current)}
              className={`-my-4 -mr-3 flex size-11 shrink-0 items-center justify-center rounded-full ${arrowTone}`}
            >
              <svg aria-hidden width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                {stopped ? <path d="M7 4.5v15l12-7.5z" /> : <path d="M6 5h4v14H6zM14 5h4v14h-4z" />}
              </svg>
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
