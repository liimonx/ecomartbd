import { readFileSync } from "node:fs";
import type { Collection, Product } from "@/lib/types";

// Use the same pack prices and curated order as the Laravel demo catalog.
type Food = Product & { relatedIds: number[] };
type List = Pick<Collection, "id" | "name" | "slug"> & { productIds: number[] };
const seed: { products: Omit<Food, "price" | "currency">[]; collections: List[] } =
  JSON.parse(readFileSync(new URL("../../store-api/database/seeders/catalog.json", import.meta.url), "utf8"));

export const products: Food[] = seed.products.map(product => ({
  ...product, currency: "BDT", price: product.variants[0].price,
}));
export const categories = seed.collections.filter(item =>
  !["all", "featured", "best-sellers", "new", "sale"].includes(item.slug)
);
export const collections = seed.collections.map(({ productIds, ...item }) => ({
  ...item,
  products: item.slug === "all" ? products
    : item.slug === "sale" ? products.filter(product => product.variants.some(pack => pack.regularPrice))
    : productIds.map(id => products.find(product => product.id === id)!),
}));
