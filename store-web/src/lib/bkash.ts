import { z } from "zod";
import { api } from "./api";
import { resource, type Order } from "./types";

const hostedCheckout = resource(z.object({ checkout_url: z.url() }));
const sandboxOrigins = new Set(["https://sandbox.payment.bkash.com", "https://payment.sandbox.bka.sh"]);

export function canPay(order: Order) {
  return order.payment_method === "bkash" && order.currency === "BDT" &&
    order.status === "pending_payment" && order.payment_status === "pending" &&
    order.fulfillment_status === "unfulfilled";
}

export function unresolved(order: Order) {
  return order.payment_method === "bkash" &&
    ["pending", "creating", "executing", "refund_due", "refunding"].includes(order.payment_status);
}

export async function checkoutUrl(order: Order, signal: AbortSignal) {
  if (!canPay(order)) throw new Error("Payment unavailable");
  const response = await api.post("/orders/" + order.id + "/bkash", undefined, { signal });
  const url = new URL(hostedCheckout.parse(response.data).data.checkout_url);
  if (url.protocol !== "https:" || !sandboxOrigins.has(url.origin) || url.username || url.password) {
    throw new Error("Unexpected checkout destination");
  }
  return url.href;
}
