"use client";

import { useState } from "react";
import Image from "next/image";

import styles from "../../data/clearance-styles.json";
import { getAbsoluteUrl, whatsappUrl } from "@/lib/site";

type ClearancePhoto = {
  image: string;
  width: number;
  height: number;
};

export type ClearanceStyle = {
  /** Page anchor and photo file prefix, e.g. "checked-frock". */
  id: string;
  name: string;
  /** Odoo design number, e.g. "D1205", when the style is known. */
  styleNumber?: string;
  fabric?: string;
  sizeRange?: string;
  /** Wholesale price per piece; without it the offer is given on WhatsApp. */
  wholesalePriceLkr?: number;
  colours: string[];
  /** First photo is the cover. */
  photos: ClearancePhoto[];
};

const ALL = "All";

// Garment types, matched on whole words in the style name ("Long Top", "Lungi Set", ...).
const garmentTypes = [
  { name: "Frocks", pattern: /\bfrock\b/i },
  { name: "Tops", pattern: /\btop\b/i },
  { name: "Lungi sets", pattern: /\bset\b/i },
  { name: "Shirts", pattern: /\bshirt\b/i },
];

function garmentTypeOf(name: string) {
  return garmentTypes.find((type) => type.pattern.test(name))?.name;
}

function matchesSearch(style: ClearanceStyle, query: string) {
  const number = style.styleNumber ?? "";
  const text = [style.name, number, number.replace(/^D/i, ""), style.fabric ?? "", ...style.colours].join(" ").toLowerCase();
  return query
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((word) => text.includes(word));
}

const chipBase =
  "inline-flex min-h-11 shrink-0 items-center whitespace-nowrap rounded-full border px-4 text-sm font-medium transition-colors";

function formatLkr(amount: number) {
  return `Rs. ${amount.toLocaleString("en-LK")}`;
}

function colourLine(colours: string[]) {
  if (colours.length === 1) return colours[0];
  return `${colours.length} colours: ${colours.join(", ")}`;
}

function ClearanceCard({ style, eager }: { style: ClearanceStyle; eager: boolean }) {
  const [shown, setShown] = useState(0);
  const photo = style.photos[shown] ?? style.photos[0];
  const label = style.styleNumber ? `${style.styleNumber} ${style.name}` : style.name;
  const message = style.wholesalePriceLkr
    ? `Hello City Fashion, I'd like to order ${label} (clearance, ${formatLkr(style.wholesalePriceLkr)} per piece). Please send available colours and sizes: ${getAbsoluteUrl(photo.image)}`
    : `Hello City Fashion, please send the clearance offer, available colours and sizes for ${label}: ${getAbsoluteUrl(photo.image)}`;
  const details = [style.fabric, style.sizeRange ? `Sizes ${style.sizeRange}` : undefined].filter(Boolean).join(" · ");
  const enquiry = `${whatsappUrl}?text=${encodeURIComponent(message)}`;

  return (
    <article id={style.id} className="min-w-0 scroll-mt-20">
      <a href={photo.image} target="_blank" rel="noreferrer" aria-label={`Open ${style.name} photo`} className="block bg-[var(--fill)]">
        <Image
          src={photo.image}
          alt={style.name}
          width={photo.width}
          height={photo.height}
          sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
          loading={eager ? "eager" : "lazy"}
          className="aspect-[3/4] w-full object-contain"
        />
      </a>
      {style.photos.length > 1 ? (
        <div role="group" aria-label={`${style.name} photos`} className="mt-2 flex flex-wrap gap-1.5">
          {style.photos.map((thumb, index) => (
            <button
              key={thumb.image}
              type="button"
              aria-label={`Show photo ${index + 1} of ${style.photos.length}`}
              aria-pressed={index === shown}
              onClick={() => setShown(index)}
              className={`size-11 shrink-0 overflow-hidden border bg-[var(--fill)] ${
                index === shown ? "border-2 border-[var(--ink)]" : "border-transparent opacity-70 hover:opacity-100"
              }`}
            >
              <Image src={thumb.image} alt="" width={44} height={44} sizes="44px" className="size-full object-cover object-top" />
            </button>
          ))}
        </div>
      ) : null}
      <div className="px-1 pt-3">
        {style.styleNumber ? (
          <p className="mb-0.5 text-xs font-semibold tracking-wide text-[var(--text-soft)]">{style.styleNumber}</p>
        ) : null}
        <h2 className="text-sm font-medium">{style.name}</h2>
        {details ? <p className="mt-1 text-xs text-[var(--text-soft)]">{details}</p> : null}
        <p className="mt-1 line-clamp-2 text-xs text-[var(--text-soft)]">{colourLine(style.colours)}</p>
        {style.wholesalePriceLkr ? (
          <p className="mt-2 text-sm font-semibold">
            {formatLkr(style.wholesalePriceLkr)} <span className="text-xs font-normal text-[var(--text-soft)]">wholesale per piece</span>
          </p>
        ) : null}
        <a
          href={enquiry}
          target="_blank"
          rel="noreferrer"
          className="mt-3 flex min-h-11 items-center justify-center border border-[var(--whatsapp)] px-2 text-center text-xs font-semibold text-[var(--whatsapp)] hover:bg-[var(--fill)]"
        >
          Ask for clearance offer
        </a>
      </div>
    </article>
  );
}

export function ClearanceGallery({ items = styles }: { items?: ClearanceStyle[] }) {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(ALL);

  const searched = items.filter((style) => matchesSearch(style, query));
  const ofType = (name: string) => searched.filter((style) => garmentTypeOf(style.name) === name);

  // Chips list every garment type in the clearance styles; counts follow the search.
  const filters = [
    { name: ALL, count: searched.length },
    ...garmentTypes
      .filter((type) => items.some((style) => garmentTypeOf(style.name) === type.name))
      .map((type) => ({ name: type.name, count: ofType(type.name).length })),
  ];

  const visible = active === ALL ? searched : ofType(active);

  function showAll() {
    setQuery("");
    setActive(ALL);
  }

  return (
    <>
      <section aria-label="Find clearance styles" className="mb-6 px-4 sm:px-6 lg:px-10">
        <div className="flex items-center gap-4">
          <label className="flex min-h-12 flex-1 items-center gap-3 border border-[var(--line)] bg-white px-4 focus-within:border-[var(--ink)] sm:max-w-sm">
            <svg aria-hidden width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className="shrink-0 text-[var(--text-soft)]">
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </svg>
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search name or colour"
              aria-label="Search clearance styles by name or colour"
              className="min-w-0 flex-1 bg-transparent text-base text-[var(--ink)] outline-none placeholder:text-[var(--text-soft)]"
            />
          </label>
          <p role="status" className="shrink-0 text-xs text-[var(--text-soft)]">
            {visible.length} {visible.length === 1 ? "style" : "styles"}
          </p>
        </div>
        <div role="group" aria-label="Garment type" className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
          {filters.map((filter) => {
            const isActive = active === filter.name;
            return (
              <button
                key={filter.name}
                type="button"
                aria-pressed={isActive}
                onClick={() => setActive(filter.name)}
                className={`${chipBase} ${
                  isActive ? "border-[var(--ink)] bg-[var(--ink)] text-white" : "border-[var(--line)] bg-white text-[var(--ink)] hover:border-[var(--ink)]"
                }`}
              >
                {filter.name} ({filter.count})
              </button>
            );
          })}
        </div>
      </section>

      {visible.length > 0 ? (
        <section aria-label="Clearance styles" className="grid grid-cols-2 gap-x-3 gap-y-8 px-3 sm:grid-cols-3 sm:gap-x-5 sm:px-6 lg:grid-cols-4 lg:px-10">
          {visible.map((style, index) => (
            <ClearanceCard key={style.id} style={style} eager={index < 4} />
          ))}
        </section>
      ) : (
        <div className="mx-auto max-w-md px-6 py-12 text-center">
          <p className="text-lg">No styles match your search.</p>
          <div className="mt-5 flex flex-col gap-3">
            <button type="button" onClick={showAll} className="min-h-11 border border-[var(--ink)] px-5 text-sm font-medium">
              Show all clearance styles
            </button>
            <a href={whatsappUrl} target="_blank" rel="noreferrer" className="flex min-h-11 items-center justify-center bg-[var(--whatsapp)] px-5 text-sm font-semibold text-white">
              Ask us on WhatsApp
            </a>
          </div>
        </div>
      )}
    </>
  );
}
