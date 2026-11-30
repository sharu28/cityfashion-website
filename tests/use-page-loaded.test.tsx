import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PAGE_LOAD_GIVE_UP_MS, usePageLoaded } from "@/lib/use-page-loaded";

import { finishPageLoad, resetPageLoaded, setPageLoaded } from "./helpers/page-load";

describe("usePageLoaded", () => {
  afterEach(() => {
    vi.useRealTimers();
    resetPageLoaded();
  });

  it("is false while the page loads and true once it has", () => {
    setPageLoaded(false);
    const { result } = renderHook(() => usePageLoaded());
    expect(result.current).toBe(false);

    finishPageLoad();
    expect(result.current).toBe(true);
  });

  it("is true at once on a page that has already loaded", () => {
    setPageLoaded(true);
    const { result } = renderHook(() => usePageLoaded());

    expect(result.current).toBe(true);
  });

  // Keep this test last: giving up is remembered for the rest of the visit.
  it("stops waiting when the page never finishes loading", () => {
    vi.useFakeTimers();
    setPageLoaded(false);
    const { result } = renderHook(() => usePageLoaded());

    act(() => vi.advanceTimersByTime(PAGE_LOAD_GIVE_UP_MS - 1));
    expect(result.current).toBe(false);

    act(() => vi.advanceTimersByTime(1));
    expect(result.current).toBe(true);
  });
});
