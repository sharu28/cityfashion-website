import {
  normalizeSriLankaMobile,
  type OrderReceipt,
  OrderValidationError,
  validatePlaceOrderPayload,
} from "@/lib/order-domain";
import type { MetaConversionsSender } from "@/lib/meta-conversions";
import { freePiecesFor, isOfferActive } from "@/lib/offer";
import { orderedSizes, parseSizeRange, type SizeQuantity } from "@/lib/sizes";

export type OrderRepository = {
  create(input: {
    customerName: string;
    whatsappPhone: string;
    idempotencyKey: string;
    identityHash: string;
    productTotalLkr: number;
    /** Set to 0 for free delivery (dated offer). Left out when staff still have to set the charge. */
    deliveryChargeLkr?: number;
    items: Array<{
      productId: string;
      productSlug: string;
      productTitle: string;
      unitPriceLkr: number;
      quantity: number;
      lineTotalLkr: number;
      sizes?: SizeQuantity[];
    }>;
  }): Promise<OrderReceipt>;
};

export type OrderNotifier = {
  sendNewOrder(order: OrderReceipt & {
    customerName: string;
    whatsappPhone: string;
    /** Week offer: the buyer was promised free delivery. */
    freeDelivery?: boolean;
    items: Array<{
      productId: string;
      productTitle: string;
      unitPriceLkr: number;
      quantity: number;
      lineTotalLkr: number;
      sizes?: SizeQuantity[];
      /** Week offer: extra pieces to pack free with this style. */
      freePieces?: number;
    }>;
  }): Promise<void>;
};

export type OrderCatalogProduct = {
  id: string;
  slug: string;
  title: string;
  unitPriceLkr: number | null;
  /** Catalog size range, e.g. "M - 2XL". Sizes in an order must come from it. */
  sizeRange?: string;
};

export class OrderRateLimitError extends Error {
  constructor() {
    super("order_rate_limited");
    this.name = "OrderRateLimitError";
  }
}

export async function submitOrder(
  payload: unknown,
  dependencies: {
    catalog: OrderCatalogProduct[];
    identityHash: string;
    notifier: OrderNotifier;
    repository: OrderRepository;
    /** Meta Conversions API. Left out when off, or when the buyer turned measurement off. */
    conversions?: MetaConversionsSender;
    /** The server clock. Only tests pass their own. */
    now?: () => Date;
  },
) {
  const order = validatePlaceOrderPayload(payload);
  // The server decides if the dated offer applies, so staff can trust what the order says.
  const weekOffer = isOfferActive((dependencies.now ?? (() => new Date()))());
  const whatsappPhone = normalizeSriLankaMobile(order.whatsappNumber);
  const catalogBySlug = new Map(dependencies.catalog.map((product) => [product.slug, product]));

  const items = order.items.map((item) => {
    const product = catalogBySlug.get(item.productSlug);
    if (!product || !Number.isInteger(product.unitPriceLkr) || Number(product.unitPriceLkr) <= 0) {
      throw new OrderValidationError("style_unavailable");
    }

    let sizes: SizeQuantity[] | undefined;
    if (item.sizes) {
      const catalogSizes = parseSizeRange(product.sizeRange);
      if (item.sizes.some((entry) => !catalogSizes.includes(entry.size))) {
        throw new OrderValidationError("invalid_items");
      }
      sizes = orderedSizes(item.sizes, catalogSizes);
    }

    const unitPriceLkr = Number(product.unitPriceLkr);
    return {
      productId: product.id,
      productSlug: product.slug,
      productTitle: product.title,
      unitPriceLkr,
      quantity: item.quantity,
      lineTotalLkr: unitPriceLkr * item.quantity,
      ...(sizes ? { sizes } : {}),
    };
  });
  const productTotalLkr = items.reduce((total, item) => total + item.lineTotalLkr, 0);

  const receipt = await dependencies.repository.create({
    customerName: order.customerName,
    whatsappPhone,
    idempotencyKey: order.idempotencyKey,
    identityHash: dependencies.identityHash,
    productTotalLkr,
    ...(weekOffer ? { deliveryChargeLkr: 0 } : {}),
    items,
  });

  if (!receipt.duplicate) {
    try {
      await dependencies.notifier.sendNewOrder({
        ...receipt,
        customerName: order.customerName,
        whatsappPhone,
        ...(weekOffer ? { freeDelivery: true } : {}),
        // Buy-6-get-6 styles earn free pieces at any time; other styles only while the dated offer is on.
        items: items.map(({ productSlug: _productSlug, ...item }) => {
          const free = freePiecesFor(item.productId, item.quantity, weekOffer);
          return { ...item, ...(free > 0 ? { freePieces: free } : {}) };
        }),
      });
    } catch (error) {
      console.error("Order email notification failed.", error);
    }

    if (dependencies.conversions) {
      try {
        await dependencies.conversions.sendPurchase({
          publicNumber: receipt.publicNumber,
          productTotalLkr: receipt.productTotalLkr,
          createdAt: receipt.createdAt,
          whatsappPhone,
          items: items.map(({ productId, unitPriceLkr, quantity }) => ({ productId, unitPriceLkr, quantity })),
        });
      } catch (error) {
        console.error("Meta Conversions API purchase failed.", error);
      }
    }
  }

  return weekOffer ? { ...receipt, weekOffer: true } : receipt;
}
