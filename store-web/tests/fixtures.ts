import { test as base, expect } from "@playwright/test";
import type { Cart, Collection, Order, Product, Quote, User } from "../src/lib/types";

export const product: Product = {
  id: 1, currency: "BDT", name: "Medjool Dates", slug: "medjool-dates",
  price: "699.00", description: "Dates", images: ["/food/medjool-dates.webp"],
  variants: [{ id: 1, name: "Pack size", value: "250 g", price: "699.00", stock: 3 }],
};
export const collection: Collection = { id: 1, name: "All", slug: "all", is_category: false, thumbnail: null, products: [product] };
export const catalog = {
  data: [product], meta: { current_page: 1, per_page: 12, last_page: 1, total: 1 },
};
export const user: User = { id: 7, name: "Test Customer", email: "buyer@example.test" };
export const cart: Cart = {
  id: 9, currency: "BDT", total: "699.00",
  items: [{ price_changed: false, stock_conflict: false, id: 4, product, variant: product.variants[0], quantity: 1, price: "699.00" }],
};
export const updatedCart: Cart = {
  ...cart, total: "1398.00", items: [{ ...cart.items[0], quantity: 2 }],
};
const totals = {
  currency: "BDT", payment_method: "test", subtotal: "699.00", shipping: "0.00",
  discount: "0.00", tax: "0.00", total: cart.total,
} as const;
export const quote: Quote = { ...totals, quote_id: "b12fe372-2bf3-4f27-814b-10732b86b7bb" };
export const order: Order = {
  ...totals, id: 123, status: "confirmed", payment_status: "unpaid",
  fulfillment_status: "unfulfilled", tracking_number: null,
  items: [{ id: 1, product, variant: product.variants[0], quantity: 1, price: product.price }],
  created_at: "2026-01-01T00:00:00Z",
};
export const validation = { message: "Invalid input.", errors: { quantity: ["Check the submitted value."] } };
export const conflict = { message: "Stock changed.", code: "stock_conflict", available: 0 };

export const sessionHeaders = {
  "access-control-allow-origin": "http://127.0.0.1:3197",
  "access-control-allow-credentials": "true",
};
export const test = base.extend({
  page: async ({ page }, provide) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    // Only local reads are allowed unless a test explicitly mocks a request.
    await page.route("**/*", (route) => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.origin === "https://api.ecomart.test" && request.method() === "GET") {
        if (url.pathname === "/api/user") return route.fulfill({ status: 401, headers: sessionHeaders, json: {} });
        if (url.pathname === "/api/cart") return route.fulfill({ headers: sessionHeaders, json: {
          data: { id: 1, currency: "BDT", items: [], total: "0.00" },
        } });
      }
      if (url.origin === "http://127.0.0.1:3197" && request.method() === "GET") {
        return route.continue();
      }
      return route.abort();
    });
    await provide(page);
    expect(errors).toEqual([]);
  },
});
export { expect };
