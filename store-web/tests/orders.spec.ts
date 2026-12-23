import { user, expect, order, test } from "./fixtures";

const headers = {
  "access-control-allow-origin": "http://127.0.0.1:3197",
  "access-control-allow-credentials": "true",
};

test.beforeEach(async ({ page }) => {
  await page.route("**/api/user", route => route.fulfill({ headers, json: { data: user } }));
});

test("order history links to the matching itemized order and paginates", async ({ page }) => {
  await page.route("**/api/orders**", route => {
    const url = new URL(route.request().url());
    if (url.pathname === "/api/orders/123") {
      return route.fulfill({ headers, json: { data: order } });
    }
    const second = url.searchParams.get("page") === "2";
    return route.fulfill({ headers, json: {
      data: [second ? { ...order, id: 122, status: "completed", fulfillment_status: "delivered" } : order],
      meta: { current_page: second ? 2 : 1, last_page: 2, per_page: 1, total: 2 },
    } });
  });
  await page.goto("/");
  await page.getByRole("link", { name: "My Orders" }).click();
  const main = page.getByRole("main");
  await main.getByText("Next", { exact: true }).click();
  await expect(page).toHaveURL("/orders?page=2");
  await expect(main.getByText("Completed")).toBeVisible();
  await main.getByText("Previous").click();
  await main.getByRole("link", { name: "View details for order 123" }).click();
  await expect(page).toHaveURL("/orders/123");
  await expect(main.getByText("Medjool Dates")).toBeVisible();
  await expect(main.getByText("250 g · 1 × ৳699.00")).toBeVisible();
  await expect(main.getByText("Confirmed")).toBeVisible();
  await main.getByText("All orders").click();
  await expect(page).toHaveURL("/orders");
});

test("orders distinguish retry, empty and sign-in states", async ({ page }) => {
  let status = 503;
  await page.route("**/api/orders**", route => route.fulfill({ status, headers, json: { data: [], meta: { current_page: 1, last_page: 1, per_page: 12, total: 0 } } }));
  await page.goto("/orders");
  const main = page.getByRole("main");
  await expect(main.getByRole("alert")).toBeVisible();
  status = 200;
  await main.getByText("Try again").click();
  await expect(main.getByText("No orders yet")).toBeVisible();
  status = 401;
  await page.reload();
  await expect(main.getByRole("link", { name: "Login" })).toHaveAttribute("href", "/login?returnTo=%2Forders");
});

test("unavailable or mismatched orders never display purchase information", async ({ page }) => {
  let status = 404;
  await page.route("**/api/orders/999", route => route.fulfill({ status, headers, json: { data: order } }));
  await page.goto("/orders/999");
  await expect(page.getByText("This order is unavailable")).toBeVisible();
  status = 200;
  await page.reload();
  await expect(page.getByText("Try again")).toBeVisible();
  await expect(page.getByText("Medjool Dates")).toHaveCount(0);
});
