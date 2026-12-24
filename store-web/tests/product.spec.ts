import { expect, product, test, updatedCart } from "./fixtures";

test("gallery, variant stock and subtotal respond to selection", async ({ page }, info) => {
  await page.goto(`/products/${product.slug}`);
  const main = page.getByRole("main");
  const button = (name: string) => main.getByRole("button", { name, exact: true });
  await button("Show image 2").click();
  await expect(button("Show image 2")).toHaveAttribute("aria-pressed", "true");
  await button("Enlarge product image").click();
  const viewer = page.getByRole("dialog", { name: "Photo viewer" });
  await expect(viewer).toBeVisible();
  await expect(viewer.getByAltText("Medjool Dates — photo 2").first()).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await expect(button("Show image 1")).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Escape");
  await expect(viewer).toBeHidden();
  await expect(button("Decrease quantity")).toBeDisabled();
  await button("Increase quantity").click();
  await button("Increase quantity").click();
  await expect(button("Increase quantity")).toBeDisabled();
  const salePack = main.getByRole("button", { name: /500 g.*৳1,199.00/ });
  await salePack.click();
  await expect(salePack).toHaveAttribute("aria-pressed", "true");
  await button("Increase quantity").click();
  await expect(main).toContainText("৳2,398.00");
  await expect(main).toContainText("Save ৳400.00");
  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    await main.screenshot({ path: info.outputPath(`product-${width}.png`) });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  }
  await main.getByRole("button", { name: /1000 g.*Sold out/ }).click();
  await expect(button("Out of Stock")).toBeDisabled();
  await expect(button("Buy Now")).toBeDisabled();
});

test("Buy Now adds the chosen quantity before checkout", async ({ page }) => {
  const headers = {
    "access-control-allow-origin": "http://127.0.0.1:3197",
    "access-control-allow-credentials": "true",
    "access-control-allow-headers": "content-type, x-xsrf-token",
  };
  await page.route("https://api.ecomart.test/**", route => {
    const request = route.request();
    if (request.url().endsWith("/api/user")) return route.fallback();
    if (request.method() === "OPTIONS" || request.url().endsWith("/sanctum/csrf-cookie")) {
      return route.fulfill({ status: 204, headers });
    }
    if (request.method() === "GET" && request.url().endsWith("/api/cart")) {
      return route.fulfill({ headers, json: { data: updatedCart } });
    }
    expect(request.url()).toContain("/api/cart/items");
    expect(request.postDataJSON()).toEqual({ product_id: 1, variant_id: 1, quantity: 2 });
    return route.fulfill({ headers, json: { data: updatedCart } });
  });
  await page.goto(`/products/${product.slug}`);
  await page.getByRole("button", { name: "Increase quantity" }).click();
  await page.getByRole("button", { name: "Buy Now" }).click();
  await expect(page).toHaveURL("/checkout");
  await expect(page.getByLabel("Cart, 2 items")).toBeVisible();
});

test("related and recently viewed products exclude the current product and preserve visit order", async ({ page }) => {
  await page.goto("/products/medjool-dates");
  const related = page.locator('[aria-label="Related Products"]');
  const recent = page.locator('[aria-label="Recently Viewed Products"]');
  await expect(recent).toContainText("Other products you view will appear here");
  await expect(related).not.toContainText("Medjool Dates");
  await related.getByRole("link", { name: "Golden Raisins" }).click();
  await expect(recent).toContainText("Medjool Dates");
  await related.getByRole("link", { name: "Whole Cashews" }).click();
  await expect(recent).toContainText(/Golden Raisins.*Medjool Dates/);
  await recent.getByRole("link", { name: "Medjool Dates" }).click();
  await expect(recent).toContainText(/Whole Cashews.*Golden Raisins/);
  await page.reload();
  await expect(recent).toContainText(/Whole Cashews.*Golden Raisins/);
  await expect(recent).not.toContainText("Medjool Dates");
});

test("recommendations fit one responsive row from mobile through xl", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("ecomart-recently-viewed", JSON.stringify([
      "wildflower-honey", "date-palm-jaggery", "garam-masala", "spicy-chanachur", "almond-seed-mix",
    ]));
  });
  await page.goto(`/products/${product.slug}`);
  for (const [width, count] of [[1200, 5], [992, 4], [768, 3], [767, 2], [390, 2], [320, 2]]) {
    await page.setViewportSize({ width, height: 900 });
    for (const title of ["Related Products", "Recently Viewed Products"]) {
      const cards = page.locator(`[aria-label="${title}"]`).getByRole("img");
      await expect(cards).toHaveCount(count);
      const tops = await cards.evaluateAll(images => images.map(img => img.getBoundingClientRect().top));
      expect(new Set(tops).size).toBe(1);
    }
  }
});
