import { z } from "zod";

const id = z.int().positive();
const amount = z.string().regex(/^\d+\.\d{2}$/);
const text = z.string().trim().min(1);
export const filters = {
  status: ["pending_payment", "confirmed", "completed", "cancelled"],
  payment_method: ["test", "bkash"],
  payment_status: ["unpaid", "pending", "creating", "executing", "paid", "void", "refund_due", "refunding", "refunded"],
  fulfillment_status: ["unfulfilled", "packed", "shipped", "delivered", "cancelled"],
} as const;
export const labels = {
  status: "Order status", payment_method: "Method", payment_status: "Payment", fulfillment_status: "Fulfillment",
};
export function label(value: string) {
  return value === "bkash" ? "bKash" : value[0].toUpperCase() + value.slice(1).replaceAll("_", " ");
}

const order = z.object({
  id, status: z.enum(filters.status), payment_method: z.enum(filters.payment_method),
  payment_status: z.enum(filters.payment_status), fulfillment_status: z.enum(filters.fulfillment_status),
  created_at: z.iso.datetime(), tracking_number: text.nullable(), currency: z.string().regex(/^[A-Z]{3}$/),
  subtotal: amount, discount: amount, tax: amount, shipping: amount, total: amount,
  items: z.array(z.object({
    id, product: z.object({name: text}), variant: z.object({name: text, value: text}),
    quantity: id, price: amount,
  })).min(1),
});
export type Order = z.infer<typeof order>;
export const receipt = z.object({data: order});
export const queue = z.object({
  data: z.array(order),
  meta: z.object({current_page: id, last_page: id, total: z.int().nonnegative(), per_page: id}),
});
export const contact = z.object({data: z.object({id, name: text, address: text, email: text})});

export function money(currency: string, amount: string, quantity = 1) {
  const minor = BigInt(amount.replace(".", "")) * BigInt(quantity);
  const fraction = (minor % BigInt(100)).toString().padStart(2, "0");
  return new Intl.NumberFormat("en-US", {
    style: "currency", currency, currencyDisplay: "narrowSymbol", minimumFractionDigits: 2, maximumFractionDigits: 2,
  }).formatToParts(minor / BigInt(100)).map(part => part.type === "fraction" ? fraction : part.value).join("");
}

export function date(utc: string) {
  return new Date(utc).toLocaleString("en-GB", {
    timeZone: "Asia/Dhaka", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
  });
}

// Only carry known queue filters into record links.
export function query(params: URLSearchParams, page?: number) {
  const result = new URLSearchParams();
  const id = params.get("id");
  if (id && /^[1-9][0-9]{0,17}$/.test(id)) result.set("id", id);
  for (const [key, choices] of Object.entries(filters)) {
    const value = params.get(key);
    if (value && choices.some(c => c === value)) result.set(key, value);
  }
  const current = page ?? Number(params.get("page"));
  if (Number.isInteger(current) && current > 1 && current <= 1000000) result.set("page", String(current));
  return result.size ? "?" + result : "";
}
