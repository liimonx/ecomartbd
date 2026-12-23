import { z } from "zod";
import { api } from "./api";
import { orderSchema, quoteSchema, resource, type Quote } from "./types";

const attemptSchema = z.object({ account: z.int().positive(), key: z.uuid(), quote_id: z.uuid() });
export type Attempt = z.infer<typeof attemptSchema>;

function storageKey(account: number) {
  return "ecomart-checkout-" + account;
}

export function outstanding(account: number) {
  const raw = sessionStorage.getItem(storageKey(account));
  if (raw === null) return null;
  const attempt = attemptSchema.parse(JSON.parse(raw));
  if (attempt.account !== account) throw new Error("Wrong account");
  return attempt;
}

export function forget(attempt: Attempt) {
  if (outstanding(attempt.account)?.key === attempt.key) {
    sessionStorage.removeItem(storageKey(attempt.account));
  }
}

// Laravel replaces the active quote on each POST. Share concurrent reviews
// within one identity, but never reuse a completed quote on a new visit.
const pending = new WeakMap<AbortSignal, Promise<Quote>>();

export function requestQuote(signal: AbortSignal) {
  const current = pending.get(signal);
  if (current) return current;
  const request = api.post("/checkout/quote", undefined, { signal })
    .then(response => resource(quoteSchema).parse(response.data).data)
    .finally(() => pending.delete(signal));
  pending.set(signal, request);
  return request;
}

export async function recover(attempt: Attempt, signal: AbortSignal) {
  const response = await api.get("/orders/recovery", {
    headers: { "Idempotency-Key": attempt.key }, signal,
    validateStatus: status => status === 200 || status === 404,
  });
  return response.status === 404 ? null : resource(orderSchema).parse(response.data).data;
}

export async function place(attempt: Attempt, form: { name: string; email: string; address: string }, signal: AbortSignal) {
  // Fail closed if this tab cannot retain the key before the write.
  sessionStorage.setItem(storageKey(attempt.account), JSON.stringify(attempt));
  const response = await api.post("/orders", { ...form, quote_id: attempt.quote_id }, {
    headers: { "Idempotency-Key": attempt.key }, signal,
    validateStatus: status => status === 200 || status === 201,
  });
  return resource(orderSchema).parse(response.data).data;
}
