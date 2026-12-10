"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";

import photos from "../../data/clearance-photos.json";
import { getAbsoluteUrl, whatsappUrl } from "@/lib/site";

type ClearancePhoto = {
  reference: string;
  image: string;
  width: number;
  height: number;
  displayName: string;
  productUrl?: string;
};

const ALL = "All";

// Garment types, matched on whole words in the photo name ("Long Top", "Lungi Set", ...).
const garmentTypes = [
  { name: "Frocks", pattern: /\bfrock\b/i },
  { name: "Tops", pattern: /\btop\b/i },
  { name: "Lungi sets", pattern: /\bset\b/i },
  { name: "Shirts", pattern: /\bshirt\b/i },
];

function garmentTypeOf(displayName: string) {
  return garmentTypes.find((type) => type.pattern.test(displayName))?.name;
}

function matchesSearch(displayName: string, query: string) {
  const name = displayName.toLowerCase();
  return query
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((word) => name.includes(word));
}

const chipBase =
  "inline-flex min-h-11 shrink-0 items-center whitespace-nowrap rounded-full border border-[var(--ink)] px-4 text-sm font-medium transition-colors";

export function ClearanceGallery({ items = photos }: { items?: ClearancePhoto[] }) {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(ALL);

  const searched = items.filter((photo) => matchesSearch(photo.displayName, query));
  const ofType = (name: string) => searched.filter((photo) => garmentTypeOf(photo.displayName) === name);

  // Chips list every garment type in the clearance photos; counts follow the search.
  const filters = [
    { name: ALL, count: searched.length },
    ...garmentTypes
      .filter((type) => items.some((photo) => garmentTypeOf(photo.displayName) === type.name))
      .map((type) => ({ name: type.name, count: ofType(type.name).length })),
  ];

  const visible = active === ALL ? searched : ofType(active);

  function showAll() {
    setQuery("");
    setActive(ALL);
  }

  return (
    <>
      <section aria-label="Find clearance photos" className="mx-auto max-w-[1440px] px-4 pb-6 sm:px-6 lg:px-10">
        <label className="block max-w-md">
          <span className="mb-2 block text-sm font-medium">Search by name or style number</span>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Try floral, long top or 3023"
            className="min-h-12 w-full border border-[var(--ink)] bg-white px-4 text-base text-[var(--ink)] placeholder:text-[var(--text-soft)]"
          />
        </label>
        <div role="group" aria-label="Garment type" className="no-scrollbar -mx-4 mt-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
          {filters.map((filter) => {
            const isActive = active === filter.name;
            return (
              <button
                key={filter.name}
                type="button"
                aria-pressed={isActive}
                onClick={() => setActive(filter.name)}
                className={`${chipBase} ${
                  isActive ? "bg-[var(--ink)] text-white" : "bg-white text-[var(--ink)] hover:bg-[var(--fill)]"
                }`}
              >
                {filter.name} ({filter.count})
              </button>
            );
          })}
        </div>
        <p role="status" className="mt-4 text-xs text-[var(--text-soft)]">
          Showing {visible.length} of {items.length} photos
        </p>
      </section>

      {visible.length > 0 ? (
        <section aria-label="Clearance photos" className="mx-auto grid max-w-[1440px] grid-cols-2 gap-x-3 gap-y-8 px-3 sm:grid-cols-3 sm:gap-x-5 sm:px-6 lg:grid-cols-4 lg:px-10">
          {visible.map((photo, index) => {
            const message = `Hello City Fashion, please send the clearance offer, available colours and sizes for ${photo.displayName}: ${getAbsoluteUrl(photo.image)}`;
            const enquiry = `${whatsappUrl}?text=${encodeURIComponent(message)}`;
            return (
              <article key={photo.reference} id={photo.reference.toLowerCase()} className="min-w-0 scroll-mt-20">
                <a href={photo.image} target="_blank" rel="noreferrer" aria-label={`Open ${photo.displayName}`} className="block bg-[var(--fill)]">
                  <Image
                    src={photo.image}
                    alt={photo.displayName}
                    width={photo.width}
                    height={photo.height}
                    sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                    loading={index < 4 ? "eager" : "lazy"}
                    className="aspect-[3/4] w-full object-contain"
                  />
                </a>
                <div className="px-1 pt-3">
                  <p className="text-sm font-medium">{photo.displayName}</p>
                  {photo.productUrl ? (
                    <Link href={photo.productUrl} className="mt-1 inline-flex min-h-11 items-center text-xs text-[var(--text-soft)] underline underline-offset-4">
                      View style details
                    </Link>
                  ) : null}
                  <a href={enquiry} target="_blank" rel="noreferrer" className="mt-3 flex min-h-11 items-center justify-center border border-[var(--whatsapp)] px-2 text-center text-xs font-semibold text-[var(--whatsapp)] hover:bg-[var(--fill)]">
                    Ask for clearance offer
                  </a>
                </div>
              </article>
            );
          })}
        </section>
      ) : (
        <div className="mx-auto max-w-md px-6 py-12 text-center">
          <p className="text-lg">No photos match your search.</p>
          <div className="mt-5 flex flex-col gap-3">
            <button type="button" onClick={showAll} className="min-h-11 border border-[var(--ink)] px-5 text-sm font-medium">
              Show all clearance photos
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
