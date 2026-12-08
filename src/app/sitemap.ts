import type { MetadataRoute } from "next";

import { allProducts, populatedCategories } from "@/lib/catalog";
import { getAbsoluteUrl } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const categoryPages = populatedCategories.map((category) => ({
    url: getAbsoluteUrl(`/category/${category.slug}`),
    changeFrequency: "weekly" as const,
    priority: 0.7,
  }));

  const productPages = allProducts.map((product) => ({
    url: getAbsoluteUrl(`/products/${product.slug}`),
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
