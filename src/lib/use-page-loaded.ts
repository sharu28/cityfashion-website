import { useSyncExternalStore } from "react";

/** If "load" never comes (a stuck outside script), stop waiting after this long. */
export const PAGE_LOAD_GIVE_UP_MS = 20_000;
let gaveUp = false;

const isLoaded = () => gaveUp || document.readyState === "complete";

function subscribe(onChange: () => void) {
  if (isLoaded()) return () => {};
  window.addEventListener("load", onChange, { once: true });
  const timer = window.setTimeout(() => {
    gaveUp = true;
    onChange();
  }, PAGE_LOAD_GIVE_UP_MS);
  return () => {
    window.removeEventListener("load", onChange);
    window.clearTimeout(timer);
  };
}

/**
 * False until the photos the page opened with have arrived (the browser's "load" event).
 * Use it to hold back photos nobody can see yet, so they never slow down the ones on screen.
 */
export function usePageLoaded() {
  return useSyncExternalStore(subscribe, isLoaded, () => false);
}
