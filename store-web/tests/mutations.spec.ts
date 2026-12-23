import { cart, conflict, expect, order, quote, product, test, updatedCart, user, validation } from "./fixtures";

const flows = [
  { path: "/contact", endpoint: "/contact", action: "Send message", result: { received: true }, destination: null },
  { path: "/login", endpoint: "/login", action: "Login", result: user, destination: "/" },
  { path: "/register", endpoint: "/register", action: "Register", result: user, destination: "/" },
  { path: "/checkout", endpoint: "/orders", action: "Place Order", result: order, destination: "/orders/123" },
  { path: `/products/${product.slug}`, endpoint: "/cart/items", action: "Add to Cart", result: updatedCart, destination: null },
];

for (const flow of flows) {
  for (const failure of ["422", "network", "csrf", "409", "malformed"] as const) {
    if (failure === "409" && !["/cart/items", "/orders"].includes(flow.endpoint)) continue;

    test(`${flow.action} recovers from ${failure}`, async ({ page }) => {
      let fail = true;
      let writes = 0;
      let csrf = 0;
      let quotes = 0;
      let placed = false;
      const checkout = flow.endpoint === "/orders";
      const keys = new Set<string>();
      const headers = {
        "access-control-allow-origin": "http://127.0.0.1:3197",
        "access-control-allow-credentials": "true",
        "access-control-allow-headers": "content-type, x-xsrf-token, idempotency-key",
        "access-control-allow-methods": "GET, POST, OPTIONS",
      };
      await page.route("https://api.ecomart.test/**", async (route) => {
        const request = route.request();
        if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers });
        const path = new URL(request.url()).pathname;
        if (flow.endpoint === "/orders" && path === "/api/orders/123" && request.method() === "GET") {
          return route.fulfill({ headers, json: { data: order } });
        }
        if (path === "/api/user") return route.fulfill({ status: flow.endpoint === "/orders" ? 200 : 401, headers, json: { data: user } });
        if (path === "/api/cart" && request.method() === "GET") {
          return route.fulfill({ headers, json: { data: placed ? { ...cart, items: [], total: "0.00" } : cart } });
        }
        if (checkout && path === "/api/checkout/quote") {
          quotes++;
          return route.fulfill({ headers, json: { data: quote } });
        }
        if (path === "/sanctum/csrf-cookie") {
          csrf++;
          return route.fulfill({ status: fail && failure === "csrf" && (!checkout || quotes > 0) ? 419 : 204, headers });
        }
        expect(path).toBe("/api" + flow.endpoint);
        expect(request.method()).toBe("POST");
        if (flow.endpoint === "/orders") {
          const key = request.headers()["idempotency-key"];
          expect(key).toBeTruthy();
          keys.add(key);
          expect(request.postDataJSON().quote_id).toBe(quote.quote_id);
        }
        writes++;
        if (fail && failure === "malformed") return route.fulfill({ headers, json: { data: {} } });
        if (fail && failure === "network") return route.abort("failed");
        if (fail && failure === "422") return route.fulfill({ status: 422, headers, json: validation });
        if (fail && failure === "409") return route.fulfill({ status: 409, headers, json: conflict });
        placed = checkout;
        return route.fulfill({ status: flow.endpoint === "/contact" ? 201 : 200, headers, json: { data: flow.result } });
      });

      await page.addInitScript((items) => {
        if (!localStorage.getItem("cart")) {
          localStorage.setItem("cart", JSON.stringify({ state: { items }, version: 0 }));
        }
      }, cart.items);
      await page.goto(flow.path);
      const main = page.getByRole("main");
      await expect(page.getByLabel("Cart, 1 item")).toBeVisible();
      if (checkout) await expect(main.locator("#address")).toBeVisible();
      if (flow.endpoint !== "/cart/items") {
        for (const field of await main.locator("input").all()) {
          const type = await field.getAttribute("type");
          await field.fill(type === "email" ? user.email : type === "password" ? "Test123456!" : user.name);
        }
      }

      if (flow.endpoint === "/contact") await main.locator("textarea").fill("Which pack sizes are available?");
      const submit = main.getByRole("button", { name: checkout ? /^(Place Order|Retry original order)$/ : flow.action, exact: true });
      await submit.click();
      const message = { malformed: "could not complete", "422": "Check the submitted value", csrf: "session expired", network: "Connection interrupted", "409": "Availability changed" };
      await expect(main.getByRole("alert")).toContainText(message[failure]);
      await expect(submit).toBeEnabled();
      await expect(page).toHaveURL(flow.path);
      expect(await page.evaluate(() => localStorage.getItem("cart"))).toBeNull();
      await expect(page.getByLabel("Cart, 1 item")).toBeVisible();
      expect(writes).toBe(failure === "csrf" ? 0 : 1);
      expect(csrf).toBe(1 + quotes);
      if (checkout) {
        expect(quotes).toBe(failure === "409" ? 2 : 1);
        await expect(main.locator("#address")).toHaveValue(user.name);
      }

      fail = false;
      await submit.evaluate((button: HTMLButtonElement) => {
        button.click();
        button.click();
      });
      if (flow.destination) await expect(page).toHaveURL(flow.destination);
      else if (flow.endpoint === "/contact") await expect(main.getByText("Message received")).toBeVisible();
      else await expect(page.getByLabel("Cart, 2 items")).toBeVisible();
      if (flow.endpoint === "/orders") await expect(page.getByLabel("Cart, 0 items")).toBeVisible();
      expect(writes).toBe(failure === "csrf" ? 1 : 2);
      expect(csrf).toBe(2 + quotes);
      if (flow.endpoint === "/orders") expect(keys.size).toBe(["422", "409"].includes(failure) ? 2 : 1);
    });
  }
}

test("account links and password visibility work by keyboard", async ({ page }) => {
  await page.goto("/login");
  const main = page.getByRole("main");
  for (const path of ["/login", "/register"]) {
    await expect(page).toHaveURL(path);
    const field = main.locator("#password");
    await field.fill("Example123");
    const toggle = main.getByRole("button", { name: "Show password", exact: true });
    await expect(toggle.locator("svg")).toBeVisible();
    await toggle.focus();
    await page.keyboard.press("Enter");
    await expect(field).toHaveAttribute("type", "text");
    await expect(field).toHaveValue("Example123");
    await page.keyboard.press("Space");
    await expect(field).toHaveAttribute("type", "password");
    await main.getByRole("link", { name: path === "/login" ? "Register" : "Login" }).click();
  }
  await expect(page).toHaveURL("/login");
});
