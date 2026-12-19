import type { Metadata } from "next";
import Link from "next/link";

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
      <nav aria-label="Breadcrumb" className="px-4 pt-4 text-xs text-[var(--text-soft)] sm:px-6 lg:px-10">
        <Link href="/" className="hover:text-[var(--ink)]">
          Home
        </Link>
        <span aria-hidden> / </span>
        <span className="text-[var(--ink)]">Clearance</span>
      </nav>

      <header className="px-4 pt-5 sm:px-6 sm:pt-8 lg:px-10">
        <h1 className="text-[2.25rem] font-bold leading-[0.95] tracking-[-0.035em] sm:text-[3.25rem] lg:text-[4rem]">
          Clearance
        </h1>
        <p className="mt-2.5 text-sm text-[var(--text-soft)] sm:text-base">
          {styles.length} {styles.length === 1 ? "style" : "styles"} · Ask for today&apos;s offer on WhatsApp
        </p>
      </header>

      <CategoryTabs activeSlug="clearance" className="mt-5" />

      <div className="mt-6">
        <ClearanceGallery />
      </div>
    </main>
  );
}
