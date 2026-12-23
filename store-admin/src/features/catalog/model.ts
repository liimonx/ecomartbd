import { z } from "zod";

const id = z.int().positive();
export const limit = 2147483647;
const count = z.int().min(0).max(limit);
const text = z.string().min(1);
const summary = z.object({ id, name: text, slug: text, published: z.boolean() });
const pack = z.object({ id, name: text, value: text, stock: count, sku: text });
const priced = pack.extend({
  position: count, price_minor: count, regular_price_minor: count.nullable(), catalog_version: id,
});
const product = summary.extend({
  description: z.string(), catalog_version: id, images: z.array(text), variants: z.array(priced),
});
const inventory = pack.extend({ product: summary });
const meta = z.object({current_page: id, last_page: id, per_page: id, total: z.int().nonnegative()});
export const products = z.object({data: z.array(product), meta});
export const variants = z.object({data: z.array(inventory), meta});
export const detail = z.object({data: product});
export type Product = z.infer<typeof product>;
export type Pack = z.infer<typeof priced>;
export type Stock = z.infer<typeof inventory>;
export type Pagination = z.infer<typeof meta>;

export function decimal(minor: number) {
  return Math.floor(minor / 100) + "." + String(minor % 100).padStart(2, "0");
}

export function taka(minor: number) {
  return "৳" + decimal(minor).replace(/\B(?=(\d{3})+\.)/g, ",");
}

export function poisha(value: string) {
  if (!/^\d+(\.\d{1,2})?$/.test(value)) return undefined;
  const [whole, fraction = ""] = value.split(".");
  const minor = Number(whole + fraction.padEnd(2, "0"));
  return minor <= limit ? minor : undefined;
}

export function change(value: string, current: number) {
  if (!/^[+-]?\d+$/.test(value.trim())) return undefined;
  const delta = Number(value);
  return delta && current + delta >= 0 && current + delta <= limit ? delta : undefined;
}

export function query(source: URLSearchParams, page = Number(source.get("page"))) {
  const params = new URLSearchParams();
  const q = source.get("q")?.trim();
  if (q) params.set("q", q.slice(0,100));
  const visibility = source.get("visibility");
  if (visibility === "published" || visibility === "hidden") params.set("visibility", visibility);
  const stock = source.get("stock");
  if (stock === "in" || stock === "out") params.set("stock", stock);
  if (Number.isInteger(page) && page > 1 && page <= 1000000) params.set("page", String(page));
  return params.size ? "?" + params : "";
}
