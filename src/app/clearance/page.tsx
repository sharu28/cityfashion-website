import type { Metadata } from "next";

import { ClearanceGallery } from "@/components/clearance-gallery";
import { CategoryTabs } from "@/components/category-tabs";
import styles from "../../../data/clearance-styles.json";
import { getAbsoluteUrl } from "@/lib/site";

const cover = styles[0]?.photos[0];

export const metadata: Metadata = {
  title: "Clearance collection",
  description: "Browse City Fashion clearance styles. Send us your picks for today's offer, colours and sizes.",
  alternates: { canonical: "/clearance" },
  openGraph: {
    title: "Clearance collection | City Fashion",
    description: "Choose your favourites and ask for today's clearance offers on WhatsApp.",
    url: getAbsoluteUrl("/clearance"),
    images: cover ? [{ url: getAbsoluteUrl(cover.image) }] : [],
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

      <ClearanceGallery />
    </main>
  );
}
