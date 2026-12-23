import { z } from "zod";
import { filters, queue } from "@/features/orders/model";

const summary = z.object({
  id: z.int().positive(),
  status: z.enum(filters.status),
  payment_method: z.enum(filters.payment_method),
  payment_status: z.enum(filters.payment_status),
  currency: z.string().regex(/^[A-Z]{3}$/),
  total: z.string().regex(/^\d+\.\d{2}$/),
  updated_at: z.iso.datetime(),
});

export const payments = z.object({data:z.array(summary), meta:queue.shape.meta});
export const detail = z.object({data:summary.extend({
  action:z.enum(["refund","reconcile","unavailable"]).nullable(),
})});
export type Payment = z.infer<typeof detail>["data"];

export function query(source:URLSearchParams,page = Number(source.get("page"))) {
  const next = new URLSearchParams();
  const id = source.get("id");
  const state = source.get("payment_status");
  const method = source.get("payment_method");
  if (id && /^[1-9][0-9]{0,17}$/.test(id)) next.set("id",id);
  if (state && (state === "all" || state === "unresolved" || filters.payment_status.some(s => s === state))) next.set("payment_status",state);
  if (method && filters.payment_method.some(m => m === method)) next.set("payment_method",method);
  if (Number.isInteger(page) && page > 1 && page <= 1000000) next.set("page", String(page));
  return next.size ? "?" + next : "";
}
