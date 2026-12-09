import { getCloudflareContext } from "@opennextjs/cloudflare";

import { getOrdersDb } from "@/lib/cloudflare-bindings";
import { isBotUserAgent, maxFunnelBodyBytes, parseFunnelBody } from "@/lib/funnel-events";
import { insertFunnelEvent } from "@/lib/funnel-repository";

export const dynamic = "force-dynamic";

function noContent() {
  return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
}

/**
 * Counts one funnel event. Always answers 204, whatever was sent, and never fails the page.
 * Nothing about the visitor is read or stored: no IP address, no user agent, no cookies.
 */
export async function POST(request: Request) {
  try {
    if (isBotUserAgent(request.headers.get("user-agent"))) return noContent();

    // Browsers say where a request came from. Only our own pages may count events.
    const fetchSite = request.headers.get("sec-fetch-site");
    if (fetchSite && fetchSite !== "same-origin") return noContent();

    const contentLength = Number(request.headers.get("content-length") ?? 0);
    if (Number.isFinite(contentLength) && contentLength > maxFunnelBodyBytes) return noContent();

    const event = parseFunnelBody(await request.text());
    if (!event) return noContent();

    const write = insertFunnelEvent(getOrdersDb(), event).catch((error) => {
      console.error("Funnel event was not saved.", error);
    });

    // Answer straight away and let the write finish after the reply.
    try {
      getCloudflareContext().ctx.waitUntil(write);
    } catch {
      await write;
    }
  } catch (error) {
    console.error("Funnel event failed.", error);
  }

  return noContent();
}
