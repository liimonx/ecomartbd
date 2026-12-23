import type { Page } from "@playwright/test";
import { cart, expect, order, quote, sessionHeaders, test, user } from "./fixtures";
import type { Order } from "../src/lib/types";

const headers = {
  ...sessionHeaders,
  "access-control-allow-headers": "content-type, x-xsrf-token, idempotency-key",
  "access-control-allow-methods": "GET, POST, OPTIONS",
};
const hosted = "https://sandbox.payment.bkash.com/checkout?test=1";
// Synthetic amounts for browser tests only.
const totals = {
  currency: "BDT", payment_method: "bkash", subtotal: "540.00", shipping: "60.00",
  discount: "20.00", tax: "10.00", total: "590.00",
} as const;

async function scenario(page: Page) {
  const state = {
    url: hosted, starts: 0, orders: 0, reads: 0, timeout: false,
    receipt: { ...order, ...totals, status: "pending_payment", payment_status: "pending",
      items: [{ ...order.items[0], price: totals.subtotal }] } as Order,
  };
  await page.route("https://sandbox.payment.bkash.com/**", route => route.fulfill({ body: "Simulated checkout" }));
  await page.route("https://api.ecomart.test/**", route => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    const data = (data: unknown, status = 200) => route.fulfill({ headers, status, json: { data } });
    if (request.method() === "OPTIONS" || path === "/sanctum/csrf-cookie") return route.fulfill({ headers, status: 204 });
    if (path === "/api/user") return data(user);
    if (path === "/api/cart") return data({
      ...cart, currency: "BDT", total: state.orders ? "0.00" : totals.subtotal,
      items: state.orders ? [] : [{ ...cart.items[0], price: totals.subtotal }],
    });
    if (path === "/api/checkout/quote") return data({ ...quote, ...totals });
    if (path === "/api/orders") {
      state.orders++;
      expect(request.postDataJSON().quote_id).toBe(quote.quote_id);
      return data(state.receipt, 201);
    }
    if (path === "/api/orders/123/bkash") {
      expect(request.method()).toBe("POST");
      state.starts++;
      if (state.timeout) return route.abort("timedout");
      return data({ checkout_url: state.url });
    }
    expect(path).toBe("/api/orders/123");
    state.reads++;
    return data(state.receipt);
  });
  return state;
}

async function checkout(page: Page) {
  await page.goto("/cart");
  const main = page.getByRole("main");
  await expect(main).toContainText(/৳540.00/);
  await main.getByText("Proceed to checkout").click();
  await expect(main).toContainText(/৳590.00/);
  await main.locator("#name").fill(user.name);
  await main.locator("#email").fill(user.email);
  await main.locator("#address").fill("Test Road");
  await main.getByRole("button", { name: "Continue to bKash" }).click();
}

test("pending BDT purchase opens hosted checkout and ignores browser payment claims", async ({ page }) => {
  const state = await scenario(page);
  await checkout(page);
  await expect(page).toHaveURL(hosted);
  expect(state.starts).toBe(1);
  await page.goto("/orders/123?status=success");
  await expect(page.getByText(/Payment is pending/)).toBeVisible();
  await expect(page.getByText("Payment confirmed by bKash.")).toHaveCount(0);
  state.receipt.status = "confirmed";
  state.receipt.payment_status = "paid";
  await page.getByRole("button", { name: "Refresh status" }).click();
  await expect(page.getByText("Payment confirmed by bKash.")).toBeVisible();
  await expect(page.getByText("Resume bKash payment")).toHaveCount(0);
  expect(state.starts).toBe(1);
  expect(state.orders).toBe(1);
});

test("timed-out start reloads the existing order and allows deliberate resumption", async ({ page }) => {
  const state = await scenario(page);
  state.timeout = true;
  await checkout(page);
  await expect(page).toHaveURL("/orders/123");
  const resume = page.getByRole("button", { name: "Resume bKash payment" });
  await expect(resume).toBeVisible();
  expect(state.reads).toBeGreaterThan(0);
  expect(state.starts).toBe(1);
  state.timeout = false;
  state.url = "https://sandbox.payment.bkash.com.example.test/fake";
  await resume.click();
  await expect.poll(() => state.reads).toBeGreaterThan(1);
  await expect(page).toHaveURL("/orders/123");
  state.url = hosted;
  await resume.click();
  await expect(page).toHaveURL(hosted);
  expect(state.orders).toBe(1);
});

test("verification polling stops after three refreshes and refunds never restart payment", async ({ page }) => {
  const state = await scenario(page);
  state.receipt.payment_status = "executing";
  await page.clock.install();
  await page.goto("/orders/123");
  await expect(page.getByText(/verification is in progress/)).toBeVisible();
  await expect(page.getByText("Resume bKash payment")).toHaveCount(0);
  for (let read = 2; read <= 4; read++) {
    await page.clock.fastForward(15000);
    await expect.poll(() => state.reads).toBe(read);
    await expect(page.getByText(/verification is in progress/)).toBeVisible();
  }
  await page.clock.fastForward(60000);
  expect(state.reads).toBe(4);
  state.receipt.status = "cancelled";
  state.receipt.fulfillment_status = "cancelled";
  for (const status of ["refund_due", "refunding", "refunded"] as const) {
    state.receipt.payment_status = status;
    await page.getByRole("button", { name: "Refresh status" }).click();
    await expect(page.getByText(({ refund_due: /full refund is due/, refunding: /refund is being verified/, refunded: /has been refunded/ })[status])).toBeVisible();
  }
  await expect(page.getByText("Refresh status")).toHaveCount(0);
  expect(state.starts).toBe(0);
});
