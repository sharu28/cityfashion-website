"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import photos from "../../data/clearance-photos.json";
import { getAbsoluteUrl, whatsappUrl } from "@/lib/site";

const categories = ["All photos", "Frocks", "Tops", "Sets", "Shirts"];
function category(name: string) {
  if (/set/i.test(name)) return "Sets";
  if (/shirt/i.test(name)) return "Shirts";
  if (/frock/i.test(name)) return "Frocks";
  return "Tops";
}

export function ClearanceGallery() {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState("All photos");
  const visible = photos.filter((photo) =>
    (active === "All photos" || category(photo.displayName) === active) &&
    photo.displayName.toLowerCase().includes(query.trim().toLowerCase()));
  return <>
    <section aria-label="Find clearance styles" className="mx-auto mb-8 max-w-[1360px] bg-black px-5 py-7 text-white sm:px-8 sm:py-9">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div><p className="text-xs font-semibold uppercase tracking-[0.16em] text-white/60">Your next shop favourite</p><h2 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">Find your clearance style</h2></div>
        <label className="block sm:w-80"><span className="mb-2 block text-xs">Search garment names or known style numbers</span><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Try floral, long top or 1780" className="min-h-12 w-full border border-white/40 bg-white px-4 text-sm text-black placeholder:text-neutral-500" /></label>
      </div>
      <div aria-label="Garment types" className="mt-6 flex flex-wrap gap-2">{categories.map((name) => <button key={name} type="button" aria-pressed={active === name} onClick={() => setActive(name)} className="min-h-11 border border-white/40 px-4 text-xs font-semibold aria-pressed:bg-white aria-pressed:text-black">{name}</button>)}</div>
      <p role="status" className="mt-4 text-xs text-white/70">{visible.length} {visible.length === 1 ? "photo" : "photos"}</p>
    </section>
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
                {photo.productUrl ? <Link href={photo.productUrl} className="mt-1 inline-block text-xs text-[var(--text-soft)] underline underline-offset-4">View style details</Link> : null}
                <a href={enquiry} target="_blank" rel="noreferrer" className="mt-3 flex min-h-11 items-center justify-center border border-[var(--whatsapp)] px-2 text-center text-xs font-semibold text-[var(--whatsapp)] hover:bg-[var(--fill)]">
                  Ask for clearance offer
                </a>
              </div>
            </article>
          );
        })}
      </section>
    {visible.length === 0 ? <div className="mx-auto max-w-2xl px-6 py-12 text-center"><p className="text-lg">No photos match this search.</p><button type="button" onClick={() => { setQuery(""); setActive("All photos"); }} className="mt-4 min-h-11 border border-black px-5 text-sm">Show all clearance photos</button></div> : null}
  </>;
}
