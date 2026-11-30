import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { HOVER_PHOTO_MS, ProductPhotoStrip } from "@/components/product-photo-strip";

import { finishPageLoad, resetPageLoaded, setPageLoaded } from "./helpers/page-load";

const photos = (count: number) => Array.from({ length: count }, (_, index) => `/p/${index + 1}.webp`);

function stripOf(container: HTMLElement) {
  const strip = container.querySelector<HTMLElement>("[data-photo-strip]");
  if (!strip) throw new Error("strip not found");
  return strip;
}

function sizeStrip(strip: HTMLElement, width: number) {
  Object.defineProperty(strip, "clientWidth", { configurable: true, value: width });
  strip.getBoundingClientRect = () =>
    ({ left: 0, top: 0, width, height: width, right: width, bottom: width, x: 0, y: 0, toJSON: () => ({}) }) as DOMRect;
}

/** The numbers of the photos that are on the page, in order. */
function shownPhotos() {
  return screen.getAllByRole("img").map((img) => Number(img.getAttribute("alt")?.match(/photo (\d+) of/)?.[1]));
}

/**
 * The photos on the page finish arriving, and so do the ones that are fetched because of that.
 * Pass a number of rounds to stop early and look at the steps in between.
 */
async function photosArrive(rounds = 10) {
  for (let round = 0; round < rounds; round++) {
    const before = screen.getAllByRole("img").length;
    for (const img of screen.getAllByRole("img")) fireEvent.load(img);
    // next/image reports a loaded photo a moment later.
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    if (screen.getAllByRole("img").length === before) return;
  }
}

describe("ProductPhotoStrip", () => {
  afterEach(() => resetPageLoaded());

  it("loads only the first photo with the page, but has a marker for each", () => {
    setPageLoaded(false);
    render(<ProductPhotoStrip images={photos(4)} title="Printed frock" imageSizes="50vw" />);

    expect(screen.getAllByRole("img")).toHaveLength(1);
    expect(screen.getByRole("img")).toHaveAttribute("alt", "Printed frock, photo 1 of 4");
    expect(screen.getByRole("button", { name: "Photo 1 of 4" })).toHaveAttribute("aria-current", "true");
    expect(screen.getByRole("button", { name: "Photo 4 of 4" })).not.toHaveAttribute("aria-current");
  });

  it("gets the next photo ready once the page and the first photo are in", async () => {
    setPageLoaded(false);
    render(<ProductPhotoStrip images={photos(4)} title="Printed frock" imageSizes="50vw" />);

    finishPageLoad();
    expect(screen.getAllByRole("img")).toHaveLength(1);

    fireEvent.load(screen.getByRole("img"));
    await waitFor(() => expect(screen.getAllByRole("img")).toHaveLength(2));
    expect(screen.getAllByRole("img")[1]).toHaveAttribute("alt", "Printed frock, photo 2 of 4");
  });

  it("holds the next photo back while the page is still loading", async () => {
    setPageLoaded(false);
    render(<ProductPhotoStrip images={photos(4)} title="Printed frock" imageSizes="50vw" />);

    fireEvent.load(screen.getByRole("img"));
    await act(async () => {});

    expect(screen.getAllByRole("img")).toHaveLength(1);
  });

  it("gets the next photo ready when the buyer touches the card, even while the page is loading", async () => {
    setPageLoaded(false);
    const { container } = render(<ProductPhotoStrip images={photos(4)} title="Printed frock" imageSizes="50vw" />);
    await photosArrive();

    fireEvent.pointerEnter(container.firstElementChild as HTMLElement, { pointerType: "touch" });

    expect(shownPhotos()).toEqual([1, 2]);
  });

  it("keeps three photos ready on a card once the page has loaded, fetched one at a time", async () => {
    setPageLoaded(true);
    render(<ProductPhotoStrip images={photos(8)} title="Printed frock" imageSizes="50vw" />);

    await photosArrive(1);
    expect(shownPhotos()).toEqual([1, 2]);

    await photosArrive();
    expect(shownPhotos()).toEqual([1, 2, 3, 4]);
  });

  it("only keeps photos ready while the card is on screen", async () => {
    let report: (entries: Array<{ isIntersecting: boolean }>) => void = () => {};
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        constructor(callback: typeof report) {
          report = callback;
        }
        observe() {}
        disconnect() {}
      },
    );
    try {
      setPageLoaded(true);
      render(<ProductPhotoStrip images={photos(8)} title="Printed frock" imageSizes="50vw" />);
      await photosArrive();
      expect(shownPhotos()).toEqual([1]);

      act(() => report([{ isIntersecting: true }]));
      expect(shownPhotos()).toEqual([1, 2]);

      // Scrolled away while photo 2 was on its way: stop, and leave the connection to what is on screen.
      act(() => report([{ isIntersecting: false }]));
      expect(shownPhotos()).toEqual([1]);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("fetches the photo on show ahead of the ones kept ready", async () => {
    setPageLoaded(false);
    const { container } = render(<ProductPhotoStrip images={photos(8)} title="Printed frock" imageSizes="50vw" />);
    const strip = stripOf(container);
    sizeStrip(strip, 200);

    strip.scrollLeft = 200;
    fireEvent.scroll(strip);
    await photosArrive(1);

    expect(screen.getByAltText("Printed frock, photo 2 of 8")).toHaveAttribute("fetchpriority", "high");
    expect(screen.getByAltText("Printed frock, photo 3 of 8")).toHaveAttribute("fetchpriority", "low");
  });

  it("shows a small quick copy of the next photos to a buyer who is swiping", () => {
    setPageLoaded(false);
    const { container } = render(<ProductPhotoStrip images={photos(12)} title="Printed frock" imageSizes="50vw" />);
    const strip = stripOf(container);
    sizeStrip(strip, 200);
    const frames = Array.from(strip.children) as HTMLElement[];

    expect(frames.every((frame) => frame.style.backgroundImage === "")).toBe(true);

    strip.scrollLeft = 200;
    fireEvent.scroll(strip);

    // Photo 2 is on show; small copies cover it and the eight after it.
    expect(frames[0].style.backgroundImage).toBe("");
    expect(frames[1].style.backgroundImage).toContain("/p/2.webp");
    expect(frames[9].style.backgroundImage).toContain("/p/10.webp");
    expect(frames[10].style.backgroundImage).toBe("");
  });

  it("does not fetch small copies for the slow slideshow under a resting mouse", () => {
    vi.useFakeTimers();
    try {
      const { container } = render(<ProductPhotoStrip images={photos(12)} title="Printed frock" imageSizes="50vw" />);
      const strip = stripOf(container);
      sizeStrip(strip, 200);

      fireEvent.pointerEnter(container.firstElementChild as HTMLElement, { pointerType: "mouse" });
      act(() => vi.advanceTimersByTime(HOVER_PHOTO_MS + 10));
      fireEvent.scroll(strip);

      expect(screen.getByText("2 / 12")).toBeInTheDocument();
      expect((Array.from(strip.children) as HTMLElement[]).every((frame) => frame.style.backgroundImage === "")).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it("drops the small copy once the sharp photo is in", async () => {
    setPageLoaded(false);
    const { container } = render(<ProductPhotoStrip images={photos(12)} title="Printed frock" imageSizes="50vw" />);
    const strip = stripOf(container);
    sizeStrip(strip, 200);

    strip.scrollLeft = 200;
    fireEvent.scroll(strip);
    await photosArrive(1);

    expect((strip.children[1] as HTMLElement).style.backgroundImage).toBe("");
  });

  it("lets the first photo arrive before it fetches the next", () => {
    setPageLoaded(false);
    const { container } = render(<ProductPhotoStrip images={photos(4)} title="Printed frock" imageSizes="50vw" />);

    fireEvent.pointerEnter(container.firstElementChild as HTMLElement, { pointerType: "touch" });

    expect(shownPhotos()).toEqual([1]);
  });

  it("keeps three photos ready ahead of a buyer who is swiping, fetched one at a time", async () => {
    setPageLoaded(false);
    const { container } = render(<ProductPhotoStrip images={photos(8)} title="Printed frock" imageSizes="50vw" />);
    const strip = stripOf(container);
    sizeStrip(strip, 200);

    strip.scrollLeft = 400;
    fireEvent.scroll(strip);
    // The photo on show and the one before it. Nothing further until the one on show is in.
    expect(shownPhotos()).toEqual([1, 2, 3]);

    await photosArrive(1);
    expect(shownPhotos()).toEqual([1, 2, 3, 4]);

    await photosArrive();
    expect(shownPhotos()).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it("keeps the photos already seen when the buyer goes back", async () => {
    setPageLoaded(false);
    const { container } = render(<ProductPhotoStrip images={photos(8)} title="Printed frock" imageSizes="50vw" />);
    const strip = stripOf(container);
    sizeStrip(strip, 200);

    strip.scrollLeft = 400;
    fireEvent.scroll(strip);
    await photosArrive();
    strip.scrollLeft = 0;
    fireEvent.scroll(strip);

    expect(shownPhotos()).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it("drops a photo that had not arrived when the buyer swipes far past it", () => {
    setPageLoaded(false);
    const { container } = render(<ProductPhotoStrip images={photos(8)} title="Printed frock" imageSizes="50vw" />);
    const strip = stripOf(container);
    sizeStrip(strip, 200);

    strip.scrollLeft = 200;
    fireEvent.scroll(strip);
    strip.scrollLeft = 1000;
    fireEvent.scroll(strip);

    // Photo 2 was still on its way; the buyer is now on photo 6, so that one gets the connection.
    expect(shownPhotos()).toEqual([1, 5, 6]);
  });


  it("fetches the first photo early for cards at the top of a page", () => {
    render(<ProductPhotoStrip images={photos(2)} title="Printed frock" imageSizes="50vw" firstPhotoLoading="high" />);

    const first = screen.getAllByRole("img")[0];
    expect(first).toHaveAttribute("loading", "eager");
    expect(first).toHaveAttribute("fetchpriority", "high");
  });

  it("leaves the first photo to load when it is near the screen on other cards", () => {
    render(<ProductPhotoStrip images={photos(2)} title="Printed frock" imageSizes="50vw" />);

    const first = screen.getAllByRole("img")[0];
    expect(first).toHaveAttribute("loading", "lazy");
    expect(first).not.toHaveAttribute("fetchpriority");
  });

  it("shows a repeated photo only once", async () => {
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    setPageLoaded(true);
    render(<ProductPhotoStrip images={["/p/1.webp", "/p/2.webp", "/p/1.webp"]} title="Printed frock" imageSizes="50vw" />);
    await photosArrive();

    expect(screen.getAllByRole("img")).toHaveLength(2);
    expect(screen.getByRole("button", { name: "Photo 2 of 2" })).toBeInTheDocument();
    expect(errors).not.toHaveBeenCalled();
    errors.mockRestore();
  });

  it("keeps photo markers out of the keyboard tab order", () => {
    render(<ProductPhotoStrip images={photos(4)} title="Printed frock" imageSizes="50vw" />);

    for (const marker of screen.getAllByRole("button", { name: /^Photo \d of 4$/ })) {
      expect(marker).toHaveAttribute("tabindex", "-1");
    }
    expect(screen.getByRole("button", { name: "Next photo" })).not.toHaveAttribute("tabindex", "-1");
  });

  it("scrolls to a photo when its marker is tapped", async () => {
    const user = userEvent.setup();
    const { container } = render(<ProductPhotoStrip images={photos(4)} title="Printed frock" imageSizes="50vw" />);
    const strip = stripOf(container);
    sizeStrip(strip, 200);
    strip.scrollTo = vi.fn();

    await user.click(screen.getByRole("button", { name: "Photo 3 of 4" }));

    expect(strip.scrollTo).toHaveBeenCalledWith(expect.objectContaining({ left: 400 }));
  });

  it("marks the photo in view after a swipe", () => {
    const { container } = render(<ProductPhotoStrip images={photos(4)} title="Printed frock" imageSizes="50vw" />);
    const strip = stripOf(container);
    sizeStrip(strip, 200);

    strip.scrollLeft = 400;
    fireEvent.scroll(strip);

    expect(screen.getByRole("button", { name: "Photo 3 of 4" })).toHaveAttribute("aria-current", "true");
  });

  it("shows a counter instead of markers for many photos", () => {
    render(<ProductPhotoStrip images={photos(16)} title="Printed top" imageSizes="50vw" />);

    expect(screen.queryByRole("button", { name: /^Photo/ })).not.toBeInTheDocument();
    expect(screen.getByText("1 / 16")).toBeInTheDocument();
  });

  it("plays the photos slowly while the mouse rests on the card", () => {
    vi.useFakeTimers();
    try {
      const { container } = render(<ProductPhotoStrip images={photos(3)} title="Printed frock" imageSizes="50vw" />);
      sizeStrip(stripOf(container), 200);
      const card = container.firstElementChild as HTMLElement;

      fireEvent.pointerEnter(card, { pointerType: "mouse" });
      act(() => vi.advanceTimersByTime(HOVER_PHOTO_MS - 50));
      expect(screen.getByRole("button", { name: "Photo 1 of 3" })).toHaveAttribute("aria-current", "true");

      act(() => vi.advanceTimersByTime(100));
      expect(screen.getByRole("button", { name: "Photo 2 of 3" })).toHaveAttribute("aria-current", "true");

      act(() => vi.advanceTimersByTime(HOVER_PHOTO_MS * 2));
      expect(screen.getByRole("button", { name: "Photo 1 of 3" })).toHaveAttribute("aria-current", "true");
    } finally {
      vi.useRealTimers();
    }
  });

  it("does not change photo when the mouse just moves across", () => {
    const { container } = render(<ProductPhotoStrip images={photos(4)} title="Printed frock" imageSizes="50vw" />);
    const strip = stripOf(container);
    sizeStrip(strip, 200);

    fireEvent.pointerMove(strip, { pointerType: "mouse", clientX: 150 });

    expect(strip.scrollLeft).toBe(0);
    expect(screen.getByRole("button", { name: "Photo 1 of 4" })).toHaveAttribute("aria-current", "true");
  });

  it("stops and goes back to the first photo when the mouse leaves", () => {
    vi.useFakeTimers();
    try {
      const { container } = render(<ProductPhotoStrip images={photos(3)} title="Printed frock" imageSizes="50vw" />);
      sizeStrip(stripOf(container), 200);
      const card = container.firstElementChild as HTMLElement;

      fireEvent.pointerEnter(card, { pointerType: "mouse" });
      act(() => vi.advanceTimersByTime(HOVER_PHOTO_MS + 10));
      fireEvent.pointerLeave(card, { pointerType: "mouse" });
      act(() => vi.advanceTimersByTime(HOVER_PHOTO_MS * 3));

      expect(screen.getByRole("button", { name: "Photo 1 of 3" })).toHaveAttribute("aria-current", "true");
    } finally {
      vi.useRealTimers();
    }
  });

  it("does not play photos on touch", () => {
    vi.useFakeTimers();
    try {
      const { container } = render(<ProductPhotoStrip images={photos(3)} title="Printed frock" imageSizes="50vw" />);
      sizeStrip(stripOf(container), 200);
      const card = container.firstElementChild as HTMLElement;

      fireEvent.pointerEnter(card, { pointerType: "touch" });
      act(() => vi.advanceTimersByTime(HOVER_PHOTO_MS * 2));

      expect(screen.getByRole("button", { name: "Photo 1 of 3" })).toHaveAttribute("aria-current", "true");
    } finally {
      vi.useRealTimers();
    }
  });

  it("lets the page scroll up and down from a photo", () => {
    const { container } = render(<ProductPhotoStrip images={photos(4)} title="Printed frock" imageSizes="50vw" />);

    expect(stripOf(container).style.touchAction).toContain("pan-y");
  });

  it("links photos to the product with the title in the name", () => {
    render(<ProductPhotoStrip images={photos(2)} title="Printed frock" imageSizes="50vw" href="/products/frock" />);

    const links = screen.getAllByRole("link", { name: /Printed frock/ });
    expect(links[0]).toHaveAttribute("href", "/products/frock");
  });

  it("has previous and next buttons", async () => {
    const user = userEvent.setup();
    const { container } = render(<ProductPhotoStrip images={photos(4)} title="Printed frock" imageSizes="50vw" />);
    const strip = stripOf(container);
    sizeStrip(strip, 200);
    strip.scrollTo = vi.fn();

    await user.click(screen.getByRole("button", { name: "Next photo" }));

    expect(strip.scrollTo).toHaveBeenCalledWith(expect.objectContaining({ left: 200 }));
  });
});
