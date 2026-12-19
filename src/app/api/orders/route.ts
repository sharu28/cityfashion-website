import { createHash } from "node:crypto";

import { NextResponse } from "next/server";

import { allProducts } from "@/lib/catalog";
import {
  normalizeSriLankaMobile,
  OrderValidationError,
} from "@/lib/order-domain";
import { getOrderEmailSender, getOrdersDb, runAfterResponse } from "@/lib/cloudflare-bindings";
import { createD1OrderRepository } from "@/lib/d1-order-repository";
import { createMetaConversionsSender, type MetaConversionsSender, readCookie } from "@/lib/meta-conversions";
import { createCloudflareOrderNotifier } from "@/lib/order-email";
import { OrderRateLimitError, submitOrder } from "@/lib/order-service";

const maxBodyBytes = 20 * 1024;
const recoveryMessage =
  "We could not place your order. Your items are still saved. Try again or message us on WhatsApp.";

function response(message: string, status: number) {
  return NextResponse.json({ message }, { status });
}

function clientIp(request: Request) {
  return request.headers.get("cf-connecting-ip")?.trim() || "unknown";
}

/** The order page sends the buyer's cookie choice. Only "granted" turns the Conversions API on. */
const trackingConsentHeader = "x-tracking-consent";

function metaConversions(request: Request): MetaConversionsSender | undefined {
  if (request.headers.get(trackingConsentHeader) !== "granted") return undefined;

  const cookies = request.headers.get("cookie");
  const ipAddress = request.headers.get("cf-connecting-ip")?.trim();
  const sender = createMetaConversionsSender({
    ...(ipAddress ? { ipAddress } : {}),
    userAgent: request.headers.get("user-agent")?.slice(0, 512) || undefined,
    fbp: readCookie(cookies, "_fbp"),
    fbc: readCookie(cookies, "_fbc"),
    sourceUrl: request.headers.get("referer") || undefined,
  });
  if (!sender) return undefined;

  // Sent after the response, so the buyer never waits on Meta.
  return {
    async sendPurchase(order) {
      runAfterResponse(
        sender.sendPurchase(order).catch((error) => console.error("Meta Conversions API purchase failed.", error)),
      );
    },
  };
}

function validationMessage(code: OrderValidationError["code"]) {
  if (code === "invalid_name") return "Enter your name";
  if (code === "invalid_phone") return "Enter a valid WhatsApp number";
  if (code === "style_unavailable") return "This style is no longer available to order";
  return "Check your order and try again";
}

export async function POST(request: Request) {
  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (Number.isFinite(contentLength) && contentLength > maxBodyBytes) {
    return response("Check your order and try again", 400);
  }

  let payload: unknown;
  try {
    const body = await request.text();
    if (Buffer.byteLength(body, "utf8") > maxBodyBytes) {
      return response("Check your order and try again", 400);
    }
    payload = JSON.parse(body);
  } catch {
    return response("Check your order and try again", 400);
  }

  const rateLimitSalt = process.env.ORDER_RATE_LIMIT_SALT;
  if (!rateLimitSalt) {
    console.error("ORDER_RATE_LIMIT_SALT is not set; website orders are off.");
    return response(recoveryMessage, 503);
  }

  try {
    const phoneValue =
      payload && typeof payload === "object" && !Array.isArray(payload)
        ? Reflect.get(payload, "whatsappNumber")
        : "";
    const normalizedPhone = normalizeSriLankaMobile(
      typeof phoneValue === "string" ? phoneValue : "",
    );
    const identityHash = createHash("sha256")
      .update(`${rateLimitSalt}|${clientIp(request)}|${normalizedPhone}`)
      .digest("hex");

    const receipt = await submitOrder(payload, {
      catalog: allProducts,
      identityHash,
      notifier: createCloudflareOrderNotifier(getOrderEmailSender()),
      repository: createD1OrderRepository(getOrdersDb()),
      conversions: metaConversions(request),
    });

    return NextResponse.json(receipt, { status: 201 });
  } catch (error) {
    if (error instanceof OrderValidationError) {
      return response(validationMessage(error.code), error.code === "style_unavailable" ? 409 : 400);
    }
    if (error instanceof OrderRateLimitError) {
      return response("Please wait before placing another order", 429);
    }

    console.error("Website order submission failed.", error);
    return response(recoveryMessage, 503);
  }
}
