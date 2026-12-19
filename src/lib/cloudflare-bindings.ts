import "server-only";

import { getCloudflareContext } from "@opennextjs/cloudflare";

import type { OrderEmailSender } from "@/lib/order-email";

export function getOrdersDb(): D1Database {
  const db = getCloudflareContext().env.ORDERS_DB;
  if (!db) throw new Error("ORDERS_DB binding is missing.");
  return db;
}

/** Cloudflare `send_email` binding for the owner's order email. Undefined when not set up. */
export function getOrderEmailSender(): OrderEmailSender | undefined {
  const binding = getCloudflareContext().env.ORDER_EMAIL;
  return binding ? { send: (message) => binding.send(message) } : undefined;
}

/** Lets work finish after the response is sent, so the buyer does not wait for it. */
export function runAfterResponse(work: Promise<unknown>) {
  try {
    getCloudflareContext().ctx.waitUntil(work);
  } catch {
    // No Worker context (local tools): the promise still runs on its own.
  }
}
