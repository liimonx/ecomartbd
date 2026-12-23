import { test, expect } from "@playwright/test";
import { cart, catalog, collection, conflict, order, quote, user, validation } from "./fixtures";
import {
  apiErrorSchema, cartSchema, collectionSchema, collectionSummarySchema, orderSchema,
  paginated, productSchema, quoteSchema, userSchema,
} from "../src/lib/types";

test("catalog pages require pagination and distinguish summaries from collection contents", () => {
  const summary = { id: 1, name: "All", slug: "all", is_category: false, thumbnail: null };
  expect(collectionSummarySchema.parse(summary)).toEqual(summary);
  expect(collectionSchema.safeParse(summary).success).toBe(false);
  expect(paginated(collectionSchema).parse({ data: collection, meta: catalog.meta }).data).toEqual(collection);
  expect(paginated(productSchema.array()).parse(catalog)).toEqual(catalog);
  expect(paginated(productSchema.array()).safeParse({ data: [] }).success).toBe(false);
});

test("cart flags and historical snapshots have different requirements", () => {
  expect(cartSchema.parse(cart)).toEqual(cart);
  expect(orderSchema.parse(order)).toEqual(order);
  expect(cartSchema.safeParse({ ...cart, items: order.items }).success).toBe(false);
  expect(orderSchema.safeParse({ ...order, total: 6.99 }).success).toBe(false);
  expect(quoteSchema.parse(quote)).toEqual(quote);
  expect(quoteSchema.safeParse({ ...quote, quote_id: "invalid" }).success).toBe(false);
  expect(userSchema.parse(user)).toEqual(user);
  expect(apiErrorSchema.parse(conflict)).toEqual(conflict);
  expect(apiErrorSchema.parse(validation)).toEqual(validation);
});
