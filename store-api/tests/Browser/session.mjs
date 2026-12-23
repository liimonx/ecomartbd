import { createServer } from "node:http";
import { once } from "node:events";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(new URL("../../../store-web/package.json", import.meta.url));
const { chromium } = require("@playwright/test");
const browser = await chromium.launch();

const origin = createServer((_, res) => res.end("<title>Session test</title>"));
try {
  origin.listen(13000, "localhost");
  await once(origin, "listening");
  const page = await browser.newPage();
  await page.goto("http://localhost:13000/");

  const request = (path, body, csrf = true, method = body ? "POST" : "GET", key) =>
    page.evaluate(async ({ path, body, csrf, method, key }) => {
      const api = "http://localhost:18001";
      const headers = { Accept: "application/json" };
      if (key) headers["Idempotency-Key"] = key;
      if (method !== "GET") {
        headers["Content-Type"] = "application/json";
        if (csrf) {
          await fetch(api + "/sanctum/csrf-cookie", { credentials: "include" });
          const cookie = document.cookie.split("; ").find(c => c.startsWith("XSRF-TOKEN="));
          headers["X-XSRF-TOKEN"] = decodeURIComponent(cookie.split("=")[1]);
        }
      }
      const response = await fetch(api + "/api/" + path, {
        credentials: "include", headers, method,
        body: JSON.stringify(body),
      });
      return { status: response.status, data: response.status === 204 ? null : (await response.json()).data };
    }, { path, body, csrf, method, key });

  const email = crypto.randomUUID() + "@example.test";
  const password = crypto.randomUUID();
  assert.equal((await request("login", { email, password }, false)).status, 419);
  const pack = { product_id: 1, variant_id: 1, quantity: 2 };
  const guest = await request("cart/items", pack);
  assert.equal(guest.status, 200);
  assert.equal(guest.data.total, "1398.00");
  await page.reload();
  assert.deepEqual(await request("cart"), guest);

  const registered = await request("register", {
    email, name: "Browser Test", password, password_confirmation: password,
  });
  assert.equal(registered.status, 201);
  assert.ok(registered.data.id > 0);
  assert.equal(registered.data.email, email);
  await page.reload();
  assert.deepEqual(await request("user"), { status: 200, data: registered.data });
  const account = await request("cart");
  assert.deepEqual(account.data.items, guest.data.items);
  const linePath = "cart/items/" + account.data.items[0].id;
  const cookies = await page.context().cookies();
  assert.ok(cookies.some(c => c.httpOnly && c.name.includes("session")));
  assert.equal((await request("logout", {})).status, 204);
  assert.equal((await request("user")).status, 401);
  assert.deepEqual((await request("cart")).data.items, []);
  assert.equal((await request(linePath, undefined, true, "DELETE")).status, 404);
  await page.context().addCookies(cookies);
  assert.equal((await request("user")).status, 401);
  assert.equal((await request("cart/items", pack)).status, 200);
  assert.equal((await request("login", { email, password: "wrong" })).status, 401);
  assert.equal((await request("cart")).data.total, "1398.00");
  assert.deepEqual(await request("login", { email, password }), { status: 200, data: registered.data });
  const merged = await request("cart");
  assert.equal(merged.data.id, account.data.id);
  assert.equal(merged.data.items.length, 1);
  assert.equal(merged.data.items[0].quantity, 4);
  assert.equal(merged.data.items[0].stock_conflict, true);
  assert.equal((await request(linePath, { quantity: 3 }, true, "PATCH")).data.total, "2097.00");
  assert.equal((await request("cart/items", pack)).status, 409);
  await page.reload();
  assert.equal((await request("cart")).data.total, "2097.00");
  const removed = await request(linePath, undefined, true, "DELETE");
  assert.equal(removed.status, 200);
  assert.deepEqual(removed.data.items, []);
  assert.equal(removed.data.total, "0.00");

  // Keep the cart checks' Medjool Dates stock intact across browser reruns.
  const products = (await request("products")).data;
  const product = products.find(p => p.id !== 1 && p.variants[0].stock > 0);
  const variant = product.variants[0];
  const purchase = { product_id: product.id, variant_id: variant.id, quantity: 1 };
  assert.equal((await request("cart/items", purchase)).status, 200);
  const key = crypto.randomUUID();
  const quote = await request("checkout/quote", {});
  assert.equal(quote.status, 200);
  assert.equal(quote.data.total, variant.price);
  const checkout = { name: "Browser Test", email, address: "1 Example Road", quote_id: quote.data.quote_id };
  assert.equal((await request("staff/orders")).status, 403);
  const placed = await request("orders", checkout, true, "POST", key);
  assert.equal(placed.status, 201);
  assert.equal(placed.data.total, variant.price);
  assert.equal(placed.data.items[0].variant.id, variant.id);
  assert.ok(placed.data.id > 0);
  await page.reload();
  const expected = { status: 200, data: placed.data };
  assert.deepEqual(await request("orders", checkout, true, "POST", key), expected);
  assert.deepEqual(await request("orders/" + placed.data.id), expected);
  assert.deepEqual((await request("orders")).data, [placed.data]);
  assert.deepEqual((await request("cart")).data.items, []);
  assert.equal((await request("products/" + product.slug)).data.variants[0].stock, variant.stock - 1);
  assert.equal((await request("logout", {})).status, 204);
  assert.deepEqual((await request("cart")).data.items, []);
  assert.equal((await request("orders/" + placed.data.id)).status, 401);
  console.log("Chromium session, cart and checkout checks passed");
} finally {
  origin.close();
  await browser.close();
}
