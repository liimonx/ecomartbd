import { randomUUID } from "node:crypto";
import { expect, type APIRequestContext, type Page } from "@playwright/test";
import { orderSchema, paginated, productSchema, resource } from "../src/lib/types";

async function available(request: APIRequestContext, origin: string) {
  const catalog = await request.get(origin + "/api/products?per_page=48");
  return paginated(productSchema.array()).parse(await catalog.json()).data
    .filter(item => item.id !== 1 && item.variants[0].stock > 0)
    .sort((a, b) => b.variants[0].stock - a.variants[0].stock);
}

export async function verifyCheckout(page: Page, request: APIRequestContext, origin: string) {
  const packs = (await available(request, origin)).slice(0, 2);
  expect(packs).toHaveLength(2);
  const main = page.getByRole("main");
  for (const [index, item] of packs.entries()) {
    await page.goto("/products/" + item.slug);
    await main.getByRole("button", { name: "Add to Cart" }).click();
    await expect(page.getByLabel(index ? "Cart, 2 items" : "Cart, 1 item")).toBeVisible();
  }

  const quotes: string[] = [];
  page.on("request", req => {
    if (req.method() === "POST" && req.url() === origin + "/api/checkout/quote") quotes.push(req.url());
  });
  await page.goto("/checkout");
  const submit = main.getByRole("button", { name: "Place Order" });
  await expect(main.getByText("Total (BDT)")).toBeVisible();
  await expect(submit).toBeDisabled();
  await main.locator("#name").fill("Order Test");
  await main.locator("#email").fill("receipt@example.test");
  await main.locator("#address").fill("1 Test Road");
  expect(quotes).toHaveLength(1);

  const other = await page.context().newPage();
  await other.goto("/checkout");
  await expect(other.getByText("Total (BDT)")).toBeVisible();
  await other.close();
  const rejected = page.waitForResponse(r => r.request().method() === "POST" && r.url() === origin + "/api/orders");
  await submit.click();
  const stale = await rejected;
  expect(stale.status()).toBe(409);
  expect((await stale.json()).code).toBe("quote_changed");
  await expect(main.getByRole("alert")).toContainText("Review");
  await expect(submit).toBeEnabled();
  await expect(main.locator("#address")).toHaveValue("1 Test Road");
  expect(quotes).toHaveLength(2);

  // Forward the actual purchase to Laravel, then lose only its response.
  const result = Promise.withResolvers<{ id: number; key: string }>();
  await page.route(origin + "/api/orders", async route => {
    if (route.request().method() !== "POST") return route.continue();
    const response = await route.fetch();
    expect(response.status()).toBe(201);
    const receipt = resource(orderSchema).parse(await response.json()).data;
    result.resolve({ id: receipt.id, key: route.request().headers()["idempotency-key"] });
    await route.abort("failed");
  });
  await submit.click();
  const { id, key } = await result.promise;
  expect(key).not.toBe(stale.request().headers()["idempotency-key"]);
  await expect(main.getByRole("button", { name: "Retry original order" })).toBeVisible();
  await page.reload();
  await expect(page).toHaveURL("/orders/" + id);
  await expect(main.getByText("Total (BDT)")).toBeVisible();
  await expect(page.getByLabel("Cart, 0 items")).toBeVisible();
  expect(quotes).toHaveLength(2);
  for (const item of packs) {
    const response = await request.get(origin + "/api/products/" + item.slug);
    const latest = resource(productSchema).parse(await response.json()).data;
    expect(latest.variants[0].stock).toBe(item.variants[0].stock - 1);
  }

  return { id, key };
}

// A separate browser without request interception exercises the normal path.
export async function verifyPurchase(page: Page, request: APIRequestContext, origin: string, width: number) {
  await page.setViewportSize({ width, height: 850 });
  const [product] = await available(request, origin);
  const main = page.getByRole("main");
  await page.goto("/products/" + product.slug);
  await main.getByRole("button", { name: "Buy Now" }).click();
  await expect(page).toHaveURL("/checkout");
  if (width === 390) {
    await main.getByRole("link", { name: "Login" }).click();
    await main.getByRole("link", { name: "Register" }).click();
    const password = randomUUID();
    await main.locator("#name").fill("Mobile Test");
    await main.locator("#email").fill(randomUUID() + "@example.test");
    await main.locator("#password").fill(password);
    await main.locator("#password_confirmation").fill(password);
    await main.getByRole("button", { name: "Register", exact: true }).click();
    await expect(page).toHaveURL("/checkout");
  }
  await main.locator("#name").fill("Checkout Test");
  await main.locator("#email").fill("checkout@example.test");
  await main.locator("#address").fill("2 Test Road");
  await expect(main.getByText("Total (BDT)")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  const response = page.waitForResponse(r => r.request().method() === "POST" && r.url() === origin + "/api/orders");
  await main.getByRole("button", { name: "Place Order" }).press("Enter");
  const placed = await response;
  expect(placed.status()).toBe(201);
  const receipt = resource(orderSchema).parse(await placed.json()).data;
  await expect(page).toHaveURL("/orders/" + receipt.id);
  await page.reload();
  await expect(main.getByText(product.name)).toBeVisible();
  await expect(main.getByText("Total (BDT)")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
}
