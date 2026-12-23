import { cart, expect, order, sessionHeaders, test, user } from "./fixtures";

const headers = {
  ...sessionHeaders,
  "access-control-allow-headers": "content-type, x-xsrf-token",
  "access-control-allow-methods": "GET, POST, OPTIONS",
};

test("bootstrap hides stale counts and reads identity once across route groups", async ({ page }) => {
  await page.addInitScript(items => localStorage.setItem("cart", JSON.stringify({ state: { items } })), cart.items);
  const reads: string[] = [];
  const gate = Promise.withResolvers<void>();
  await page.route("**/api/user", async route => {
    reads.push("user");
    await gate.promise;
    await route.fulfill({ headers, status: 401, json: {} });
  });
  await page.route("**/api/cart", route => {
    reads.push("cart");
    return route.fulfill({ headers, json: { data: { ...cart, items: [], total: "0.00" } } });
  });
  await page.goto("/");
  await expect.poll(() => reads).toEqual(["user"]);
  await expect(page.getByLabel("Cart", { exact: true })).toBeVisible();
  gate.resolve();
  await expect(page.getByLabel("Cart, 0 items")).toBeVisible();
  await page.locator(".store-nav").getByText("Login").click();
  await expect(page).toHaveURL("/login");
  expect(reads).toEqual(["user", "cart"]);
});

test("logout drops orders and a late cart response from the previous account", async ({ page }) => {
  let loggedIn = true;
  const gate = Promise.withResolvers<void>();
  await page.route("https://api.ecomart.test/**", async route => {
    const path = new URL(route.request().url()).pathname;
    if (route.request().method() === "OPTIONS" || path === "/sanctum/csrf-cookie") {
      return route.fulfill({ headers, status: 204 });
    }
    if (path === "/api/user") return route.fulfill({ headers, json: { data: user } });
    if (path === "/api/orders/123") return route.fulfill({ headers, json: { data: order } });
    if (path === "/api/logout") {
      loggedIn = false;
      return route.fulfill({ headers, status: 204 });
    }
    if (path === "/api/cart" && loggedIn) {
      await gate.promise;
      return route.fulfill({ headers, json: { data: cart } });
    }
    return route.fallback();
  });
  await page.goto("/orders/123");
  const main = page.getByRole("main");
  await expect(main.getByText("Medjool Dates")).toBeVisible();
  await page.getByRole("button", { name: "Logout" }).click();
  await expect(main.getByText("Log in to see this order")).toBeVisible();
  gate.resolve();
  await expect(page.getByLabel("Cart, 0 items")).toBeVisible();
  await expect(main.getByText("Medjool Dates")).toHaveCount(0);
});

test("account forms keep checkout but reject external return URLs", async ({ page }) => {
  await page.goto("/login?returnTo=%2Fcheckout");
  const main = page.getByRole("main");
  await main.getByRole("link", { name: "Register" }).click();
  await expect(page).toHaveURL("/register?returnTo=%2Fcheckout");
  await page.goto("/login?returnTo=%2F%2Fexample.test");
  await expect(main.getByRole("link", { name: "Register" })).toHaveAttribute("href", "/register");
});

test("contact shows each rejected field and rate limit guidance without repeating posts", async ({ page }) => {
  let writes = 0;
  await page.route("https://api.ecomart.test/**", route => {
    const req = route.request();
    if (req.method() === "OPTIONS" || req.url().endsWith("csrf-cookie")) return route.fulfill({ headers, status: 204 });
    if (req.method() !== "POST") return route.fallback();
    writes++;
    return route.fulfill({ headers, status: writes === 1 ? 422 : 429, json: {
      message: "Invalid", ...(writes === 1 && { errors: { subject: ["Fix subject"], message: ["Fix message"] } }),
    } });
  });
  await page.goto("/contact");
  for (const field of ["name", "email", "subject", "message"]) {
    await page.locator("#contact-" + field).fill(field === "email" ? user.email : "Test");
  }
  const submit = page.getByRole("button", { name: "Send message" });
  await submit.click();
  await expect(page.getByText("Fix subject")).toBeVisible();
  await expect(page.getByText("Fix message")).toBeVisible();
  expect(writes).toBe(1);
  await submit.click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText("Wait a moment");
  expect(writes).toBe(2);
});
