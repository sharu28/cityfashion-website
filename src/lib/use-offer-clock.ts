"use client";

import { useSyncExternalStore } from "react";

import { formatTimeLeft, isOfferActive, offerMsLeft } from "@/lib/offer";

const TICK_MS = 15_000;

function subscribe(onTick: () => void) {
  const timer = window.setInterval(onTick, TICK_MS);
  return () => window.clearInterval(timer);
}

/** The clock moves a minute at a time, so the value is steady between ticks. */
function currentMinute() {
  return Math.floor(Date.now() / 60_000);
}

function serverMinute() {
  return null;
}

export type OfferClock = {
  /** False once the offer has ended. True in the page HTML, before the browser has checked the time. */
  active: boolean;
  /** "3d 4h left". Null in the page HTML and once the offer has ended. */
  timeLeft: string | null;
};

/**
 * Time-dependent offer state for the browser.
 * Pages are built ahead of time, so the HTML always says "active" with no countdown;
 * the real time is filled in when the page starts up, without a hydration mismatch.
 */
export function useOfferClock(): OfferClock {
  const minute = useSyncExternalStore(subscribe, currentMinute, serverMinute);
  if (minute === null) return { active: true, timeLeft: null };

  const now = new Date(minute * 60_000);
  const active = isOfferActive(now);
  return { active, timeLeft: active ? formatTimeLeft(offerMsLeft(now)) : null };
}
