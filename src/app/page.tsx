import Link from "next/link";
import type { Metadata } from "next";

import { CategoryTabs } from "@/components/category-tabs";
import { HeroCarousel, type HeroSlide } from "@/components/hero-carousel";
import { ProductBrowser } from "@/components/product-browser";
import { ProductGrid } from "@/components/product-grid";
import { DealClaims, DealCountdown } from "@/components/offer-bits";
import { ProductRail } from "@/components/product-rail";
import { ProductTile } from "@/components/product-tile";
import { SectionTitle } from "@/components/section-title";
import {
  allProducts,
  buildWhatsAppLink,
  featuredProducts,
  formatLkr,
  isDealProduct,
  newStylesOnly,
  retailerDeals,
} from "@/lib/catalog";
import { bundleDealFor, maxDealPercentOff, maxDealSaving } from "@/lib/offer";
import { catalogShareDescription, catalogShareTitle, shareMetadata } from "@/lib/share-metadata";
import {
  company,
  formattedWhatsAppNumber,
  getAbsoluteUrl,
  phoneNumber,
  shopLandlineNumber,
  shopMobileNumber,
  siteDescription,
  whatsappUrl,
} from "@/lib/site";

export const metadata: Metadata = {
  title: { absolute: catalogShareTitle },
  alternates: {
    canonical: "/",
  },
  ...shareMetadata("/", catalogShareTitle, catalogShareDescription),
  description: siteDescription,
};

const businessStructuredData = {
  "@context": "https://schema.org",
  "@type": "ClothingStore",
  "@id": getAbsoluteUrl("/#business"),
  name: company.name,
  description: `${siteDescription} Wholesale ladies wear shop in Pettah, Colombo 11.`,
  url: getAbsoluteUrl(),
  logo: getAbsoluteUrl("/icon.png"),
  image: getAbsoluteUrl("/icon.png"),
  telephone: shopMobileNumber,
  priceRange: "LKR",
  address: {
    "@type": "PostalAddress",
    streetAddress: company.streetAddress,
    addressLocality: company.addressLocality,
    postalCode: company.postalCode,
    addressCountry: "LK",
  },
  openingHours: "Mo-Sa 09:00-19:00",
  contactPoint: [
    {
      "@type": "ContactPoint",
      contactType: "customer service",
      telephone: shopMobileNumber,
    },
    {
      "@type": "ContactPoint",
      contactType: "customer service",
      telephone: shopLandlineNumber,
    },
    {
      "@type": "ContactPoint",
      contactType: "customer service",
      telephone: phoneNumber,
      url: whatsappUrl,
    },
  ],
};

const orderingSteps = [
  { title: "Pick your styles", body: "Tap + on a style. It adds 6 pieces in a mix of sizes." },
  { title: "Check your order", body: "Change sizes or pieces if you want. 6 pieces or more a style." },
  { title: "Send your details", body: "Just your name and WhatsApp number. Our staff call to confirm." },
];

export default function Home() {
  // Shipment 2 styles only, spotlight launches first (see catalog.ts). Deals are never shown here:
  // they have their own band, so no style appears twice.
  const freshStyles = newStylesOnly.length > 0 ? newStylesOnly : featuredProducts.filter((product) => !isDealProduct(product));
  const arrivals = freshStyles;
  // The newest styles with a photo take turns in the hero.
  const heroSlides: HeroSlide[] = freshStyles
    .filter((product) => product.coverImage)
    .slice(0, 5)
    .map((product) => ({
      slug: product.slug,
      title: product.title,
      image: product.coverImage as string,
      price: product.startingPrice,
    }));
  const maxSavingLkr = maxDealSaving(retailerDeals);
  // The band leads with its strongest true claims. Each one shows only while a deal style really has it.
  const bandBundleDeal = retailerDeals.map((product) => bundleDealFor(product.id)).find(Boolean) ?? null;

  return (
    <main>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(businessStructuredData).replace(/</g, "\\u003c") }}
      />
      <HeroCarousel slides={heroSlides} />

      <CategoryTabs className="mt-6" />

      {retailerDeals.length > 0 ? (
        <section
          id="retailer-deals"
          aria-labelledby="retailer-deals-title"
          className="mt-8 scroll-mt-14 border-t-4 border-[var(--deal)] bg-[var(--deal-soft)] pb-10 pt-9 sm:pb-14 sm:pt-12"
        >
          <div className="flex flex-col px-4 sm:px-6 lg:flex-row lg:items-end lg:justify-between lg:gap-10 lg:px-10">
            <div className="min-w-0">
              <h2
                id="retailer-deals-title"
                className="text-[2.5rem] font-bold leading-[0.92] tracking-[-0.04em] text-[var(--deal)] sm:text-[3.75rem] lg:-ml-[0.06em] lg:text-[4.5rem]"
              >
                Deals for shops
              </h2>
              <p className="mt-3 text-base leading-6 sm:text-lg">
                {maxSavingLkr > 0 ? (
                  <>
                    Save up to <strong className="font-bold">{formatLkr(maxSavingLkr)}</strong> a piece on these styles.
                  </>
                ) : (
                  "Special wholesale prices on these styles."
                )}
              </p>
            </div>
            {/* On computers these sit at the right edge, on the same line as the text under the heading. */}
            <div className="flex flex-col lg:shrink-0 lg:items-end lg:gap-4">
              <DealClaims bundleDeal={bandBundleDeal} maxPercentOff={maxDealPercentOff(retailerDeals)} />
              <DealCountdown />
            </div>
          </div>

          <div className="mt-7 sm:mt-9">
            <ProductRail label="Deal styles" tone="deal" listClassName="reveal-stagger" autoScroll>
              {retailerDeals.map((product) => (
                <ProductTile
                  key={product.slug}
                  product={product}
                  swipePhotos={false}
                  imageSizes="(max-width: 640px) 46vw, (max-width: 1024px) 30vw, 22vw"
                />
              ))}
            </ProductRail>
          </div>

          <div className="mt-8 flex flex-col gap-3 px-4 sm:flex-row sm:px-6 lg:px-10">
            <Link
              href="/clearance"
              className="inline-flex min-h-12 items-center justify-center rounded-full bg-[var(--deal)] px-7 text-sm font-semibold text-white hover:bg-[var(--deal-deep)]"
            >
              See all clearance
            </Link>
            <a
              href={buildWhatsAppLink()}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-12 items-center justify-center rounded-full border border-[var(--ink)]/25 bg-white px-7 text-sm font-semibold hover:border-[var(--ink)]"
            >
              Ask on WhatsApp
            </a>
          </div>
        </section>
      ) : null}

      <section id="new-arrivals" aria-labelledby="new-arrivals-title" className="scroll-mt-16 pb-14 pt-12 sm:pb-20 sm:pt-16">
        <SectionTitle
          id="new-arrivals-title"
          title="New arrivals"
          body="The newest styles in the shop. Order from 6 pieces."
        />
        <ProductGrid products={arrivals} className="mt-7 sm:mt-9" />
      </section>

      <section
        id="all-styles"
        aria-labelledby="all-styles-title"
        className="scroll-mt-16 border-t border-[var(--line)] bg-[var(--fill)] pb-16 pt-12 sm:pb-20 sm:pt-16"
      >
        <SectionTitle
          id="all-styles-title"
          title="All styles"
          body="Search by style code, or pick a category at the top."
        />
        <div className="mt-7 sm:mt-9">
          <ProductBrowser products={allProducts} />
        </div>
      </section>

      <section id="how-to-order" aria-labelledby="how-ordering-works" className="scroll-mt-16 border-t border-[var(--line)] bg-white py-14 sm:py-20">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10">
          <h2
            id="how-ordering-works"
            className="text-[1.875rem] font-bold leading-[0.95] tracking-[-0.035em] sm:text-[2.75rem] lg:text-[3.25rem]"
          >
            How ordering works
          </h2>
          <ol className="mt-9 grid gap-8 sm:grid-cols-3 sm:gap-10">
            {orderingSteps.map((step, index) => (
              <li key={step.title} className="border-t-2 border-[var(--ink)] pt-5">
                <p className="text-[2.5rem] font-bold leading-none tabular-nums tracking-[-0.04em] text-[var(--ink)]/15">
                  {index + 1}
                </p>
                <p className="mt-4 text-xl font-semibold tracking-[-0.01em]">{step.title}</p>
                <p className="mt-2 max-w-xs text-sm leading-6 text-[var(--text-soft)]">{step.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="visit-us" aria-labelledby="visit-us-title" className="bg-[var(--ink)] py-14 text-white sm:py-16">
        <div className="mx-auto grid max-w-[1440px] gap-8 px-4 sm:px-6 md:grid-cols-[1.3fr_1fr] md:items-end lg:px-10">
          <div>
            <p className="text-sm font-medium text-white/60">Visit or message us</p>
            <h2 id="visit-us-title" className="mt-3 max-w-lg text-3xl font-semibold leading-tight tracking-[-0.02em] sm:text-4xl">
              Come to our shop, or send us a message any time.
            </h2>
            <p className="mt-4 text-sm text-white/70">{company.address}</p>
          </div>
          <div className="flex flex-col gap-3 md:items-end">
            <a
              href={buildWhatsAppLink()}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-12 items-center justify-center gap-2 bg-[var(--whatsapp)] px-6 text-sm font-semibold text-white md:min-w-72"
            >
              WhatsApp {formattedWhatsAppNumber}
            </a>
            <Link
              href="/order"
              className="inline-flex min-h-12 items-center justify-center border border-white/40 px-6 text-sm font-semibold text-white hover:bg-white/10 md:min-w-72"
            >
              View your order
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
