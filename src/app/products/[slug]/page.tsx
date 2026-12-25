import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ProductOfferBox } from "@/components/offer-bits";
import { ProductColorSwatches } from "@/components/product-color-swatches";
import { ProductGallery } from "@/components/product-gallery";
import { ProductGrid } from "@/components/product-grid";
import { ProductOrderPanel } from "@/components/product-order-panel";
import { ProductPageStateProvider } from "@/components/product-page-state";
import { ProductViewTracker } from "@/components/product-view-tracker";
import { SectionTitle } from "@/components/section-title";
import { allProducts, buildWhatsAppLink, formatLkr, getProduct, getRelatedProducts, isDealProduct } from "@/lib/catalog";
import { bundleDealFor, bundleDealLabel, dealSaving } from "@/lib/offer";
import { colorOptions } from "@/lib/product-colors";
import { productBreadcrumbJsonLd, productJsonLd, jsonLdString } from "@/lib/structured-data";
import { productShareImage, shareMetadata } from "@/lib/share-metadata";
import { siteName } from "@/lib/site";

type ProductPageProps = {
  params: Promise<{
    slug: string;
  }>;
};

export const dynamicParams = false;

export function generateStaticParams() {
  return allProducts.map((product) => ({
    slug: product.slug,
  }));
}

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const { slug } = await params;
  const product = getProduct(slug);

  if (!product) {
    return {};
  }

  const detailLine = [product.fabric, product.sizeRange].filter(Boolean).join(". ");
  const description = `${product.description} Starting price ${product.startingPrice}. MOQ ${product.moq}.${detailLine ? ` ${detailLine}.` : ""} Add it to your wholesale order online.`;

  return {
    title: `${product.title}`,
    description,
    alternates: {
      canonical: `/products/${product.slug}`,
    },
    ...shareMetadata(
      `/products/${product.slug}`,
      `${product.title} | ${siteName}`,
      description,
      productShareImage(product),
    ),
  };
}

export default async function ProductPage({ params }: ProductPageProps) {
  const { slug } = await params;
  const product = getProduct(slug);

  if (!product) {
    notFound();
  }

  const relatedProducts = getRelatedProducts(product);
  const isDeal = isDealProduct(product);
  const saving = isDeal ? dealSaving(product) : null;
  const bundle = isDeal ? bundleDealFor(product.id) : null;
  // Sizes are already covered ("any sizes" and the size rows below), so only a missing fabric sends buyers to WhatsApp.
  const unknown = product.fabric ? "" : "fabric";
  const facts = [
    { label: "Minimum order", value: `${product.moq || "6 pcs"} (any sizes)` },
    ...(product.fabric ? [{ label: "Fabric", value: product.fabric }] : []),
    ...(product.sizeRange ? [{ label: "Sizes", value: product.sizeRange }] : []),
  ];
  // Descriptions written as sentences read better as a short list.
  const points = product.description
    .split(/(?<=\.)\s+/)
    .map((point) => point.trim().replace(/\.$/, ""))
    .filter(Boolean);
  const options = colorOptions(product);

  return (
    <ProductPageStateProvider>
    <main className={relatedProducts.length > 0 ? undefined : "pb-10"}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdString(productJsonLd(product)) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdString(productBreadcrumbJsonLd(product)) }}
      />
      <ProductViewTracker
        category={product.categoryMeta.name}
        merchandisingLane={product.merchandisingLane}
        productId={product.id}
        unitPriceLkr={product.unitPriceLkr}
        productName={product.title}
      />

      <nav aria-label="Breadcrumb" className="mx-auto max-w-[1440px] px-4 py-3 text-xs text-[var(--text-soft)] sm:px-6 lg:px-10">
        <Link href="/" className="hover:text-[var(--ink)]">
          Home
        </Link>
        <span className="mx-1.5">/</span>
        <Link href={`/category/${product.categoryMeta.slug}`} className="hover:text-[var(--ink)]">
          {product.categoryMeta.name}
        </Link>
      </nav>

      <div className="mx-auto max-w-[1440px] lg:grid lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:gap-12 lg:px-10">
        <section aria-label="Photos" className="min-w-0">
          <div className="mx-auto w-full lg:max-w-[calc((100dvh-7rem)*0.75)]">
            <ProductGallery images={product.images} colors={product.colors} title={product.title} />
          </div>
        </section>

        <aside className="min-w-0 px-4 pt-5 sm:px-6 lg:sticky lg:top-20 lg:self-start lg:px-0 lg:pt-0">
          <p className="label flex flex-wrap items-center gap-2 text-[var(--text-soft)]">
            <span>Style {product.id}</span>
            {isDeal ? (
              <span className="deal-label px-2.5 py-1.5 text-xs leading-none">
                {bundle ? bundleDealLabel(bundle) : "Deal"}
              </span>
            ) : null}
          </p>
          <h1 className="mt-2 text-balance text-[1.75rem] font-bold leading-[1.05] tracking-[-0.025em] sm:text-[2.25rem]">{product.title}</h1>
          {saving ? (
            <div className="mt-2">
              <p className="flex flex-wrap items-baseline gap-x-2.5">
                <span className="sr-only">{"Now "}</span>
                <span className="text-[1.75rem] font-bold tracking-[-0.02em] text-[var(--deal)]">{formatLkr(saving.nowLkr)}</span>
                <span className="text-sm text-[var(--text-soft)]">/ piece</span>
                <span className="sr-only">{" Was "}</span>
                <s className="text-base text-[var(--text-soft)]">{formatLkr(saving.wasLkr)}</s>
              </p>
              <p className="mt-1 text-sm font-semibold text-[var(--deal)]">You save {formatLkr(saving.saveLkr)} a piece</p>
            </div>
          ) : (
            <p className="mt-2 text-[1.375rem] font-bold tracking-[-0.015em]">
              {product.startingPrice} <span className="text-sm font-normal text-[var(--text-soft)]">/ piece</span>
            </p>
          )}

          <dl className="mt-5 divide-y divide-[var(--line)] border-y border-[var(--line)] text-sm">
            {facts.map((fact) => (
              <div key={fact.label} className="flex justify-between gap-4 py-2.5">
                <dt className="text-[var(--text-soft)]">{fact.label}</dt>
                <dd className="text-right font-medium">{fact.value}</dd>
              </div>
            ))}
            {unknown ? (
              <div className="flex justify-between gap-4 py-2.5">
                <dt className="text-[var(--text-soft)]">{unknown[0].toUpperCase() + unknown.slice(1)}</dt>
                <dd className="text-right">
                  <a
                    href={buildWhatsAppLink(product)}
                    data-product-id={product.id}
                    target="_blank"
                    rel="noreferrer"
                    className="font-medium text-[var(--whatsapp)] underline underline-offset-4"
                  >
                    Ask on WhatsApp
                  </a>
                </dd>
              </div>
            ) : null}
          </dl>

          {options.length > 0 ? (
            <div className="mt-5">
              <ProductColorSwatches options={options} />
            </div>
          ) : null}

          {/* Offers are for website orders, so they show only on styles that can be ordered here. */}
          {product.orderable ? (
            <div className="mt-5">
              <ProductOfferBox productId={product.id} />
            </div>
          ) : null}

          <div className="mt-6">
            <ProductOrderPanel product={product} />
          </div>

          {points.length > 1 ? (
            <ul className="mt-5 list-disc space-y-1 pl-5 text-sm leading-6 text-[var(--text-soft)]">
              {points.map((point) => (
                <li key={point}>{point}</li>
              ))}
            </ul>
          ) : product.description ? (
            <p className="mt-4 text-pretty text-sm leading-6 text-[var(--text-soft)]">{product.description}</p>
          ) : null}

          {/* Styles without a price already show a big WhatsApp button in the order panel. */}
          {product.orderable ? (
            <a
              href={buildWhatsAppLink(product)}
              data-product-id={product.id}
              target="_blank"
              rel="noreferrer"
              className="mt-4 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[var(--whatsapp)] underline underline-offset-4"
            >
              Ask on WhatsApp
            </a>
          ) : null}

        </aside>
      </div>

      {relatedProducts.length > 0 ? (
        <section className="mt-16 border-t border-[var(--line)] bg-[var(--fill)] pb-14 pt-10 sm:pt-14">
          <div className="mx-auto max-w-[1440px]">
            <SectionTitle size="md" title={`More from ${product.categoryMeta.name}`} seeAllHref={`/category/${product.categoryMeta.slug}`} />
            <ProductGrid products={relatedProducts} className="mt-6 sm:mt-8" />
          </div>
        </section>
      ) : null}
    </main>
    </ProductPageStateProvider>
  );
}
