import Link from "next/link";

import { AddToOrderButton } from "@/components/add-to-order-button";
import { ProductPhotoStrip } from "@/components/product-photo-strip";
import { buildWhatsAppLink, type CatalogProductView, formatLkr, isDealProduct } from "@/lib/catalog";
import { bundleDealFor, bundleDealLabel, dealSaving } from "@/lib/offer";

type ProductTileProps = {
  className?: string;
  imageSizes?: string;
  product: CatalogProductView;
  /** Use the inverted colours inside the black deals band. */
  invert?: boolean;
  /** For cards in the first row of a page: fetch the photo straight away. See ProductPhotoStrip. */
  firstPhotoLoading?: "eager" | "high";
  /** Off for cards inside a sideways row, so a swipe moves the row. Also hides the photo markers, so the names line up. */
  swipePhotos?: boolean;
};

export const tileImageSizes = "(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw";

export function ProductTile({
  className = "",
  imageSizes = tileImageSizes,
  product,
  invert = false,
  firstPhotoLoading,
  swipePhotos = true,
}: ProductTileProps) {
  const href = `/products/${product.slug}`;
  const isDeal = isDealProduct(product);
  const saving = isDeal ? dealSaving(product) : null;
  const bundle = isDeal ? bundleDealFor(product.id) : null;
  const soft = invert ? "text-white/65" : "text-[var(--text-soft)]";
  // The deal colour is too dark to read on the black band, so that band uses the lighter tone.
  const dealText = invert ? "text-[var(--deal-on-dark)]" : "text-[var(--deal)]";

  return (
    <article className={`min-w-0 ${className}`.trim()}>
      <ProductPhotoStrip
        href={href}
        images={product.images}
        title={product.title}
        imageSizes={imageSizes}
        firstPhotoLoading={firstPhotoLoading}
        swipe={swipePhotos}
        showMarkers={swipePhotos}
      >
        {isDeal ? (
          <span className="deal-label pointer-events-none absolute left-2 top-2 max-w-[calc(100%-1rem)] px-2.5 py-1.5 text-[0.6875rem] leading-none sm:text-xs">
            {/* A buy-6-get-6 label says it all, and is too long to sit beside "Deal" on a phone tile. */}
            <span>{bundle ? bundleDealLabel(bundle) : "Deal"}</span>
            {saving && !bundle ? (
              <span className="border-l border-white/40 pl-1.5 normal-case">Save {formatLkr(saving.saveLkr)}</span>
            ) : null}
          </span>
        ) : null}
        {product.orderable ? (
          <div className="absolute bottom-2 right-2">
            <AddToOrderButton product={product} />
          </div>
        ) : null}
      </ProductPhotoStrip>

      <div className="space-y-0.5 px-2.5 pb-1 pt-2 text-xs leading-[1.45] sm:text-[0.8125rem]">
        <Link href={href} className="line-clamp-2 text-[0.8125rem] font-medium hover:underline hover:underline-offset-2 sm:text-sm">
          {product.title}
        </Link>
        {saving ? (
          <p className="flex flex-wrap items-baseline gap-x-2">
            <span className="sr-only">{"Now "}</span>
            <span className={`text-[0.9375rem] font-bold sm:text-base ${dealText}`}>{formatLkr(saving.nowLkr)}</span>
            <span className="sr-only">{" Was "}</span>
            <s className={soft}>{formatLkr(saving.wasLkr)}</s>
          </p>
        ) : (
          <p className="font-semibold">{product.startingPrice || (product.unitPriceLkr ? formatLkr(product.unitPriceLkr) : "Ask price")}</p>
        )}
        <p className={soft}>
          Min {product.moq || "6 pcs"}
          {product.fabric ? ` · ${product.fabric}` : ""}
        </p>
        {product.colors.length > 0 ? (
          <p className={soft}>
            {product.colors.length} {product.colors.length === 1 ? "colour" : "colours"}
          </p>
        ) : null}
        {!product.orderable ? (
          <a href={buildWhatsAppLink(product)} data-product-id={product.id} target="_blank" rel="noreferrer" className="mt-1 inline-block font-semibold text-[var(--whatsapp)] underline underline-offset-2">
            {product.unitPriceLkr || product.startingPrice.startsWith("Rs") ? "Order on WhatsApp" : "Ask price on WhatsApp"}
          </a>
        ) : null}
      </div>
    </article>
  );
}
