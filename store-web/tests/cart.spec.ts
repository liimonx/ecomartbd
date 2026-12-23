import { user, cart, expect, test, updatedCart } from "./fixtures";

const headers = {
  "access-control-allow-origin": "http://127.0.0.1:3197",
  "access-control-allow-credentials": "true",
  "access-control-allow-headers": "content-type, x-xsrf-token",
  "access-control-allow-methods": "GET, PATCH, DELETE, OPTIONS",
};

test("cart recovers from errors, updates totals and removes the last item", async ({ page }, info) => {
  let current = cart;
  let failRead = true;
  let failUpdate = true;
  await page.route("https://api.ecomart.test/**", (route) => {
    const request = route.request();
    if (request.url().endsWith("/api/user")) return route.fulfill({ headers, json: { data: user } });
    if (request.method() === "OPTIONS" || request.url().endsWith("/sanctum/csrf-cookie")) {
      return route.fulfill({ status: 204, headers });
    }
    if (request.method() === "GET") {
      expect(request.url()).toContain("/api/cart");
      if (failRead) {
        failRead = false;
        return route.abort();
      }
    } else {
      expect(request.url()).toContain("/api/cart/items/4");
      if (request.method() === "PATCH") {
        expect(request.postDataJSON()).toEqual({ quantity: 2 });
        if (failUpdate) {
          failUpdate = false;
          return route.fulfill({ status: 409, headers, json: {} });
        }
        current = updatedCart;
      } else {
        expect(request.method()).toBe("DELETE");
        current = { ...cart, items: [], total: "0.00" };
      }
    }
    return route.fulfill({ headers, json: { data: current } });
  });

  await page.goto("/cart");
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByLabel(/Decrease quantity/)).toBeDisabled();
  for (const width of [320, 390, 1024, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    await page.screenshot({ animations: "disabled", path: info.outputPath(`cart-${width}.png`) });
  }
  const increase = page.getByLabel(/Increase quantity/);
  await increase.press("Enter");
  await expect(page.getByRole("main").getByRole("alert")).toContainText("Availability changed");
  await expect(page.getByLabel("Cart, 1 item")).toBeVisible();
  await increase.click();
  await expect(page.getByText("৳1,398.00", { exact: true })).toHaveCount(2);
  await expect(page.getByLabel("Cart, 2 items")).toBeVisible();
  await page.getByRole("link", { name: "Proceed to checkout" }).click();
  await expect(page).toHaveURL(/\/checkout$/);
  await page.goBack();
  await page.getByLabel(/Remove Medjool/).click();
  await expect(page.getByText("Your cart is empty")).toBeVisible();
  await expect(page.getByRole("link", { name: "Browse products" })).toHaveAttribute("href", "/collections/all");
});

test("cart blocks checkout when stock falls below quantity", async ({ page }) => {
  const item = cart.items[0];
  const items = [{ ...item, variant: { ...item.variant!, stock: 0 } }];
  await page.route("**/api/cart", (route) => route.fulfill({ headers, json: { data: { ...cart, items } } }));
  await page.goto("/cart");
  await expect(page.getByText("Out of stock")).toBeVisible();
  await expect(page.getByLabel(/Increase quantity/)).toBeDisabled();
  await expect(page.getByRole("button", { name: "Proceed to checkout" })).toBeDisabled();
});

test("refresh clears a failed cart edit and checkout reviews the latest stock", async ({ page }) => {
  let current = cart;
  await page.route("https://api.ecomart.test/**", (route) => {
    const request = route.request();
    if (request.url().endsWith("/api/user")) return route.fulfill({ headers, json: { data: user } });
    if (request.method() === "OPTIONS" || request.url().endsWith("/sanctum/csrf-cookie")) {
      return route.fulfill({ status: 204, headers });
    }
    if (request.method() === "PATCH") return route.fulfill({ headers, status: 409, json: {} });
    return route.fulfill({ headers, json: { data: current } });
  });
  await page.goto("/cart");
  await page.getByLabel(/Increase quantity/).click();
  await page.getByRole("button", { name: "Refresh cart" }).click();
  const checkout = page.getByRole("link", { name: "Proceed to checkout" });
  await expect(checkout).toBeVisible();
  const item = cart.items[0];
  current = { ...cart, items: [{ ...item, variant: { ...item.variant!, stock: 0 } }] };
  await checkout.click();
  await expect(page.getByRole("button", { name: "Place Order" })).toBeDisabled();
  await expect(page.getByText("Medjool Dates")).toBeVisible();
  await page.getByRole("link", { name: "Edit cart" }).click();
  await expect(page.getByText("Out of stock")).toBeVisible();
});

test("Laravel price and stock flags block increases while keeping reductions and removal available", async ({ page }) => {
  const line = { ...cart.items[0], quantity: 2, price_changed: true, stock_conflict: true };
  await page.route("**/api/cart", route => route.fulfill({ headers, json: {
    data: { ...updatedCart, items: [line] },
  } }));
  await page.goto("/cart");
  await expect(page.getByText(/Price changed/)).toBeVisible();
  await expect(page.getByLabel(/Increase quantity/)).toBeDisabled();
  await expect(page.getByLabel(/Decrease quantity/)).toBeEnabled();
  await expect(page.getByLabel(/Remove Medjool/)).toBeEnabled();
  await expect(page.getByRole("button", { name: "Proceed to checkout" })).toBeDisabled();
});
