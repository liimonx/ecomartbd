import { z } from "zod";

const id = z.int().positive();
const amount = z.string().regex(/^\d+\.\d{2}$/);
const text = z.string().trim().min(1);

export const variantSchema = z.object({
  id, name: text, value: text, price: amount, regularPrice: amount.optional(),
  stock: z.int().nonnegative(),
});

const currency = z.literal("BDT");
const historicalCurrency = z.string().regex(/^[A-Z]{3}$/);
export const settingsSchema = z.object({
  currency,
  price_bands: z.array(z.object({ key: text, min: amount, max: amount.nullable() })),
});
export type CatalogSettings = z.infer<typeof settingsSchema>;

const productFields = z.object({
  id, name: text, slug: text, description: z.string(), price: amount,
  images: z.array(text), variants: z.array(variantSchema),
});

// Withdrawn cart lines can have an empty gallery and pack list.
const snapshotSchema = productFields.extend({ variants: z.array(variantSchema).min(1), currency: historicalCurrency.optional() });
export const productSchema = snapshotSchema.extend({ currency });
export const collectionSummarySchema = z.object({ id, name: text, slug: text, is_category: z.boolean(), thumbnail: text.nullable() });
export const collectionSchema = collectionSummarySchema.extend({ products: z.array(productSchema) });
export const paginationSchema = z.object({
  current_page: id, last_page: id, per_page: id, total: z.int().nonnegative(),
});

export const resource = <T extends z.ZodType>(schema: T) => z.object({ data: schema });
export const paginated = <T extends z.ZodType>(schema: T) =>
  z.object({ data: schema, meta: paginationSchema });

export const userSchema = z.object({ id, name: text, email: text });
export const orderItemSchema = z.object({
  id, product: snapshotSchema, variant: variantSchema, quantity: id, price: amount,
});
export const cartItemSchema = orderItemSchema.extend({
  product: productFields.extend({ currency: historicalCurrency.optional() }), price_changed: z.boolean(), stock_conflict: z.boolean(),
});
export const cartSchema = z.object({ id, currency, items: z.array(cartItemSchema), total: amount });

const totals = z.object({
  subtotal: amount, shipping: amount, discount: amount, tax: amount, total: amount,
  currency,
  payment_method: z.enum(["test", "bkash"]),
});
export const quoteSchema = totals.extend({ quote_id: z.uuid() });
export const orderSchema = totals.extend({
  currency: historicalCurrency,
  id,
  status: z.enum(["pending_payment", "confirmed", "completed", "cancelled"]),
  payment_status: z.enum(["unpaid", "pending", "creating", "executing", "paid", "void", "refund_due", "refunding", "refunded"]),
  fulfillment_status: z.enum(["unfulfilled", "packed", "shipped", "delivered", "cancelled"]),
  tracking_number: text.nullable(),
  items: z.array(orderItemSchema).min(1),
  created_at: z.iso.datetime(),
});

export const apiErrorSchema = z.object({
  message: text,
  code: z.enum(["stock_conflict", "price_conflict", "quote_changed", "empty_cart",
    "idempotency_conflict", "total_limit", "zero_total"]).optional(),
  item_id: id.optional(), available: z.int().nonnegative().optional(),
  errors: z.record(z.string(), z.array(text)).optional(),
});

export type Variant = z.infer<typeof variantSchema>;
export type Product = z.infer<typeof productSchema>;
export type CollectionSummary = z.infer<typeof collectionSummarySchema>;
export type Collection = z.infer<typeof collectionSchema>;
export type Pagination = z.infer<typeof paginationSchema>;
export type User = z.infer<typeof userSchema>;
export type OrderItem = z.infer<typeof orderItemSchema>;
export type CartItem = z.infer<typeof cartItemSchema>;
export type Cart = z.infer<typeof cartSchema>;
export type Quote = z.infer<typeof quoteSchema>;
export type Order = z.infer<typeof orderSchema>;
export type ApiError = z.infer<typeof apiErrorSchema>;
