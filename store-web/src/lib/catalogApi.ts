import "server-only";

import { notFound } from "next/navigation";
import { cache } from "react";
import { catalogQuery, type Filters } from "./catalogFilters";
import { z } from "zod";
import { collectionSchema, collectionSummarySchema, paginated, productSchema, resource, settingsSchema } from "@/lib/types";

type Page = Pick<Filters, "page" | "per_page">;

export class CatalogError extends Error {
  constructor(readonly status: number) {
    super(`Catalog request failed (${status})`);
  }
}

export async function primaryResource<T>(load: () => Promise<T>) {
  try {
    return await load();
  } catch (error) {
    if (error instanceof CatalogError && error.status === 404) notFound();
    return null;
  }
}

async function read<T>(path: string, schema: z.ZodType<T>, filters: Filters = {}): Promise<T> {
  const base = process.env.STORE_API_URL || process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api";
  const url = new URL(base.replace(/\/+$/, "") + path);
  url.search = catalogQuery(filters);

  const response = await fetch(url, {
    headers: { Accept: "application/json" },
    credentials: "omit", cache: "no-store", redirect: "error",
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new CatalogError(response.status);
  return schema.parse(await response.json());
}

function slugPath(slug: string) {
  if (!slug || slug === "." || slug === "..") throw new CatalogError(404);
  return encodeURIComponent(slug);
}

export const catalogApi = {
  settings: () => read("/catalog/settings", resource(settingsSchema)),
  products: (filters?: Filters) => read("/products", paginated(z.array(productSchema)), filters),
  product: (slug: string) => read(`/products/${slugPath(slug)}`, resource(productSchema)),
  related: async (slug: string, page?: Page) =>
    read(`/products/${slugPath(slug)}/related`, paginated(z.array(productSchema)), page),
  collections: (page?: Page) => read("/collections", paginated(z.array(collectionSummarySchema)), page),
  collection: (slug: string, filters?: Filters) =>
    read(`/collections/${slugPath(slug)}`, paginated(collectionSchema), filters),
};

// Share the menu and category reads within a single server render.
export const getCollections = cache(async () => {
  try {
    const { data, meta } = await catalogApi.collections({ per_page: 48 });
    for (let page = 2; page <= meta.last_page; page++) {
      data.push(...(await catalogApi.collections({ page, per_page: 48 })).data);
    }
    return data;
  } catch {
    return [];
  }
});
