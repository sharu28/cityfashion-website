"use client";

import { useEffect } from "react";

import { trackAnalyticsEvent } from "@/lib/analytics";
import type { MerchandisingLane } from "@/lib/catalog";

type ProductViewTrackerProps = {
  category: string;
  merchandisingLane: MerchandisingLane;
  productId: string;
  productName: string;
  /** Price a piece in LKR, when the style has one. */
  unitPriceLkr?: number | null;
};

export function ProductViewTracker({ category, merchandisingLane, productId, productName, unitPriceLkr }: ProductViewTrackerProps) {
  const price = typeof unitPriceLkr === "number" && unitPriceLkr > 0 ? unitPriceLkr : null;

  useEffect(() => {
    trackAnalyticsEvent("view_item", {
      item_category: category,
      item_id: productId,
      item_name: productName,
      merchandising_lane: merchandisingLane,
      currency: "LKR",
      ...(price ? { value: price } : {}),
      items: [
        {
          item_category: category,
          item_id: productId,
          item_name: productName,
          ...(price ? { price } : {}),
          quantity: 1,
        },
      ],
    });
  }, [category, merchandisingLane, price, productId, productName]);

  return null;
}
