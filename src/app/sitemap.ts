import type { MetadataRoute } from "next";

import { allProducts, populatedCategories, productsByCategory } from "@/lib/catalog";
import { getAbsoluteUrl } from "@/lib/site";
import productLastmod from "../../data/generated/product-lastmod.json";

const lastmod = productLastmod as Record<string, string>;

function productLastModified(slug: string) {
  return lastmod[slug] ?? undefined;
}

function latestLastModified(dates: string[]) {
  if (dates.length === 0) return undefined;
  return dates.sort((a, b) => Date.parse(a) - Date.parse(b))[dates.length - 1];
}

export default function sitemap(): MetadataRoute.Sitemap {
  const categoryPages = populatedCategories.map((category) => ({
    url: getAbsoluteUrl("/category/" + category.slug),
    lastModified: latestLastModified(
      productsByCategory(category.slug).map((product) => productLastModified(product.slug)).filter(Boolean) as string[],
    ),
    changeFrequency: "weekly" as const,
    priority: 0.7,
  }));

  const productPages = allProducts.map((product) => ({
    url: getAbsoluteUrl("/products/" + product.slug),
    lastModified: productLastModified(product.slug),
    changeFrequency: "weekly" as const,
    priority: 0.8,
  }));

  return [
    {
      url: getAbsoluteUrl("/"),
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: getAbsoluteUrl("/clearance"),
      changeFrequency: "weekly",
      priority: 0.9,
    },
    ...categoryPages,
    ...productPages,
  ];
}
