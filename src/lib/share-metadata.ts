import type { Metadata } from "next";

import { formattedWhatsAppNumber, getAbsoluteUrl, siteDescription, siteName } from "@/lib/site";

export const catalogShareAlt = "City Fashion wholesale ladies wear, Pettah, Colombo 11";
export const catalogShareSize = { width: 1200, height: 630 };
export const catalogShareTitle = `${siteName} | Wholesale Ladies Wear, Pettah, Colombo 11`;
export const catalogShareDescription = `${siteDescription} WhatsApp ${formattedWhatsAppNumber}.`;

const catalogShareImage = {
  url: getAbsoluteUrl("/opengraph-image?v=3"),
  ...catalogShareSize,
  type: "image/png",
  alt: catalogShareAlt,
};

export function shareMetadata(
  path: string,
  title: string,
  description: string,
  productImage?: { url: string; alt: string; width?: number; height?: number; type?: string },
): Pick<Metadata, "openGraph" | "twitter"> {
  return {
    openGraph: {
      type: "website",
      locale: "en_LK",
      siteName,
      url: getAbsoluteUrl(path),
      title,
      description,
      // Only one picture, so WhatsApp and Facebook never pick the catalog cover over the style.
      images: [productImage ?? catalogShareImage],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [productImage ?? catalogShareImage],
    },
  };
}

/**
 * The 1200x630 JPEG made for each style by scripts/make-share-images.mjs.
 * WhatsApp often shows no picture for the WebP gallery photos, so link previews use this.
 */
export function productShareImage(product: { slug: string; title: string; coverImage: string | null }) {
  if (!product.coverImage) return undefined;
  if (!product.coverImage.startsWith("/products/")) {
    return { url: product.coverImage, alt: product.title };
  }
  return {
    url: getAbsoluteUrl(`/products/${product.slug}/share.jpg`),
    ...catalogShareSize,
    type: "image/jpeg",
    alt: product.title,
  };
}
