"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

import { trackAnalyticsEvent, trackFunnelEvent } from "@/lib/analytics";

/**
 * Counts page views and WhatsApp taps for the funnel page (/admin/funnel).
 * One page view per page load and per move to another page.
 * Every WhatsApp link on the site is counted here, so the links themselves stay plain links.
 */
export function FunnelTracker() {
  const pathname = usePathname();

  useEffect(() => {
    // Google Analytics counts its own page views; this one goes only to our own counts.
    trackFunnelEvent("page_view");
  }, [pathname]);

  useEffect(() => {
    function onClick(event: MouseEvent) {
      const target = event.target instanceof Element ? event.target.closest("a[href]") : null;
      const href = target?.getAttribute("href") ?? "";
      if (!target || !/^https:\/\/(wa\.me|api\.whatsapp\.com)\//.test(href)) return;

      const productId = target.getAttribute("data-product-id");
      trackAnalyticsEvent("whatsapp_click", productId ? { item_id: productId } : {});
    }

    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  return null;
}
