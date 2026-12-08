import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";

import { CategoryTabs } from "@/components/category-tabs";
import photos from "../../../data/clearance-photos.json";
import { getAbsoluteUrl, whatsappUrl } from "@/lib/site";

export const metadata: Metadata = {
  title: "Clearance collection",
  description: "Browse City Fashion clearance photos. Send us your picks for today's offer, colours and sizes.",
  alternates: { canonical: "/clearance" },
  openGraph: {
    title: "Clearance collection | City Fashion",
    description: "Choose your favourites and ask for today's clearance offers on WhatsApp.",
    url: getAbsoluteUrl("/clearance"),
    images: photos.length ? [{ url: getAbsoluteUrl(photos[0].image) }] : [],
  },
};

export default function ClearancePage() {
  return (
    <main className="pb-16">
      <CategoryTabs activeSlug="clearance" className="mt-6" />
      <section className="mx-auto max-w-[1440px] px-4 pb-8 pt-10 sm:px-6 sm:pt-14 lg:px-10">
        <h1 className="text-4xl font-semibold tracking-[-0.035em] sm:text-6xl">Clearance collection</h1>
        <p className="mt-4 max-w-xl text-sm leading-6 text-[var(--text-soft)] sm:text-base">
          Pick a look for your shop. Send us the photo to check today&apos;s offer, colours and sizes.
        </p>
        <p className="mt-3 text-xs text-[var(--text-soft)]">Prices and order quantities are confirmed on WhatsApp.</p>
      </section>

      <section aria-label="Clearance photos" className="mx-auto grid max-w-[1440px] grid-cols-2 gap-x-3 gap-y-8 px-3 sm:grid-cols-3 sm:gap-x-5 sm:px-6 lg:grid-cols-4 lg:px-10">
        {photos.map((photo, index) => {
          const message = `Hello City Fashion, please send the clearance offer, available colours and sizes for photo ${photo.reference}: ${getAbsoluteUrl(photo.image)}`;
          const enquiry = `${whatsappUrl}?text=${encodeURIComponent(message)}`;
          return (
            <article key={photo.reference} id={photo.reference.toLowerCase()} className="min-w-0 scroll-mt-20">
              <a href={photo.image} target="_blank" rel="noreferrer" aria-label={`Open clearance photo ${photo.reference}`} className="block bg-[var(--fill)]">
                <Image
                  src={photo.image}
                  alt={photo.productTitle ?? `City Fashion clearance photo ${photo.reference}`}
                  width={photo.width}
                  height={photo.height}
                  sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                  loading={index < 4 ? "eager" : "lazy"}
                  className="aspect-[3/4] w-full object-contain"
                />
              </a>
              <div className="px-1 pt-3">
                <p className="text-sm font-medium">{photo.productTitle ?? `Photo ${photo.reference}`}</p>
                {photo.productUrl ? <Link href={photo.productUrl} className="mt-1 inline-block text-xs text-[var(--text-soft)] underline underline-offset-4">View style details</Link> : null}
                <a href={enquiry} target="_blank" rel="noreferrer" className="mt-3 flex min-h-11 items-center justify-center border border-[var(--whatsapp)] px-2 text-center text-xs font-semibold text-[var(--whatsapp)] hover:bg-[var(--fill)]">
                  Ask for clearance offer
                </a>
              </div>
            </article>
          );
        })}
      </section>
    </main>
  );
}
