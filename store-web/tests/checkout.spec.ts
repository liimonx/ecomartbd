import { cart, expect, order, quote, sessionHeaders, test, updatedCart, user } from "./fixtures";

const headers = {
  ...sessionHeaders,
  "access-control-allow-headers": "content-type, x-xsrf-token, idempotency-key",
  "access-control-allow-methods": "GET, POST, OPTIONS",
};

for (const conflict of [false, true]) {
  test("an unconfirmed checkout keeps its original key until " + (conflict ? "conflict lookup" : "a replayed receipt"), async ({ page }) => {
    const key = "64330291-011d-4985-88ac-c7510a8a0414";
    const attempt = { key, account: user.id, quote_id: quote.quote_id };
    await page.addInitScript(attempt => {
      sessionStorage.setItem("ecomart-checkout-" + attempt.account, JSON.stringify(attempt));
    }, attempt);
    let writes = 0;
    let lookups = 0;
    await page.route("https://api.ecomart.test/**", async route => {
      const req = route.request();
      const path = new URL(req.url()).pathname;
      if (req.method() === "OPTIONS" || path === "/sanctum/csrf-cookie") return route.fulfill({ headers, status: 204 });
      if (path === "/api/user") return route.fulfill({ headers, json: { data: user } });
      if (path === "/api/cart") return route.fulfill({ headers, json: { data: writes ? updatedCart : { ...cart, items: [], total: "0.00" } } });
      if (path === "/api/orders/123") return route.fulfill({ headers, json: { data: order } });
      expect(req.headers()["idempotency-key"]).toBe(key);
      if (path === "/api/orders/recovery") {
        lookups++;
        return route.fulfill({ headers, status: writes ? 200 : 404, json: writes ? { data: order } : {} });
      }
      expect(path).toBe("/api/orders");
      expect(req.postDataJSON().quote_id).toBe(quote.quote_id);
      writes++;
      if (conflict) return route.fulfill({ headers, status: 409, json: { message: "Mismatch", code: "idempotency_conflict" } });
      return route.fulfill({ headers, status: 200, json: { data: order } });
    });
    await page.goto("/checkout");
    const main = page.getByRole("main");
    await expect(main.getByText("Check your previous order")).toBeVisible();
    expect(writes).toBe(0);
    await main.locator("#name").fill(user.name);
    await main.locator("#email").fill(user.email);
    await main.locator("#address").fill("Address");
    await main.getByRole("button", { name: "Retry original order" }).click();
    await expect(page).toHaveURL("/orders/123");
    await expect(page.getByLabel("Cart, 2 items")).toBeVisible();
    expect(writes).toBe(1);
    expect(lookups).toBe(conflict ? 2 : 1);
    expect(await page.evaluate(() => sessionStorage.getItem("ecomart-checkout-7"))).toBeNull();
  });
}

test("order history and detail show snapshot currency, costs, tracking and refund progress", async ({ page }) => {
  const receipt = {
    ...order, status: "cancelled", currency: "BDT", payment_method: "bkash", subtotal: "6.99", items: [{ ...order.items[0], price: "6.99" }], payment_status: "refund_due",
    fulfillment_status: "cancelled", tracking_number: "TRACK-TEST", shipping: "2.50", discount: "1.00", tax: "0.50", total: "8.99",
  };
  await page.route("**/api/user", route => route.fulfill({ headers, json: { data: user } }));
  await page.route("**/api/orders**", route => route.fulfill({ headers, json: route.request().url().endsWith("/123")
    ? { data: receipt }
    : { data: [receipt], meta: { current_page: 1, last_page: 1, total: 1, per_page: 12 } },
  }));
  await page.goto("/orders");
  const main = page.getByRole("main");
  for (const url of ["/orders", "/orders/123"]) {
    await expect(page).toHaveURL(url);
    for (const text of ["TRACK-TEST", "Refund due", "Cancelled", "Total (BDT)", "8.99", "2.50", "1.00", "0.50"]) {
      await expect(main).toContainText(text);
    }
    if (url === "/orders/123") await expect(main).toContainText("৳6.99");
    if (url === "/orders") await main.getByRole("link", { name: "View details for order 123" }).click();
  }
});
