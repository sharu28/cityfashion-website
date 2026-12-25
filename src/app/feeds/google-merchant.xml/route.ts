import { allProducts } from "@/lib/catalog";
import { buildMerchantFeed } from "@/lib/merchant-feed";

export function GET() {
  return new Response(buildMerchantFeed(allProducts), {
    headers: {
      "content-type": "application/xml; charset=utf-8",
      "cache-control": "public, max-age=3600",
    },
  });
}
