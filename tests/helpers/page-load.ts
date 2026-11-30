import { act } from "@testing-library/react";

/** Pretend the browser is still loading the page, or has finished. */
export function setPageLoaded(loaded: boolean) {
  Object.defineProperty(document, "readyState", { configurable: true, get: () => (loaded ? "complete" : "loading") });
}

/** The page's first photos are in: the browser fires its "load" event. */
export function finishPageLoad() {
  setPageLoaded(true);
  act(() => {
    window.dispatchEvent(new Event("load"));
  });
}

/** Put the real document state back. Call after each test that used the helpers above. */
export function resetPageLoaded() {
  delete (document as unknown as Record<string, unknown>).readyState;
}
