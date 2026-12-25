import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { CategoryTabs } from "@/components/category-tabs";
import { ProductBrowser } from "@/components/product-browser";
import { categoryHeading, categoryIntroParagraph, categoryMetaDescription, categorySeoTitle, getCategory, populatedCategories, productsByCategory } from "@/lib/catalog";
import { categoryItemListJsonLd, jsonLdString } from "@/lib/structured-data";
import { shareMetadata } from "@/lib/share-metadata";
import { formattedWhatsAppNumber, whatsappUrl } from "@/lib/site";

type CategoryPageProps = {
  params: Promise<{
    slug: string;
  }>;
};

export const dynamicParams = false;

export function generateStaticParams() {
  return populatedCategories.map((category) => ({
    slug: category.slug,
  }));
}

export async function generateMetadata({ params }: CategoryPageProps): Promise<Metadata> {
  const { slug } = await params;
  const category = getCategory(slug);

  if (!category) {
    return {};
  }

  const description = categoryMetaDescription(category);
  const seoTitle = categorySeoTitle(category);

  return {
    title: { absolute: seoTitle },
    description,
    alternates: {
      canonical: `/category/${category.slug}`,
    },
    ...shareMetadata(
      `/category/${category.slug}`,
      seoTitle,
      `${description} WhatsApp ${formattedWhatsAppNumber}.`,
    ),
  };
}

export default async function CategoryPage({ params }: CategoryPageProps) {
  const { slug } = await params;
  const category = getCategory(slug);

  if (!category) {
    notFound();
  }

  const products = productsByCategory(slug);

  return (
    <main className="pb-16">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdString(categoryItemListJsonLd(products)) }}
      />
      <nav aria-label="Breadcrumb" className="px-4 pt-4 text-xs text-[var(--text-soft)] sm:px-6 lg:px-10">
        <Link href="/" className="hover:text-[var(--ink)]">
          Home
        </Link>
        <span aria-hidden> / </span>
        <span className="text-[var(--ink)]">{category.name}</span>
      </nav>

      <header className="px-4 pt-5 sm:px-6 sm:pt-8 lg:px-10">
        <h1 className="text-[2.25rem] font-bold leading-[0.95] tracking-[-0.035em] sm:text-[3.25rem] lg:text-[4rem]">
          {categoryHeading(category)}
        </h1>
        <p className="mt-3 max-w-2xl text-pretty text-sm leading-6 text-[var(--text-soft)] sm:text-base">
          {categoryIntroParagraph(category)}
        </p>
        <p className="mt-2.5 text-sm text-[var(--text-soft)] sm:text-base">
          {products.length} {products.length === 1 ? "style" : "styles"}
        </p>
      </header>

      <CategoryTabs activeSlug={category.slug} className="mt-5" />

      <div className="mt-6">
        <ProductBrowser products={products} topOfPage />
      </div>

      <p className="mt-10 border-t border-[var(--line)] px-4 pt-5 text-sm leading-6 text-[var(--text-soft)] sm:px-6 lg:px-10">
        Need help with sizes? Message{" "}
        <a href={whatsappUrl} className="underline underline-offset-4">
          {formattedWhatsAppNumber}
        </a>{" "}
        on WhatsApp with the style codes you like.
      </p>
    </main>
  );
}
