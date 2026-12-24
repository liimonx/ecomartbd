import { expect, test } from "@playwright/test";
import { execFileSync, spawn } from "node:child_process";
import { verifyCheckout, verifyPurchase } from "./checkout";
import { randomUUID } from "node:crypto";
import { resolve } from "node:path";
import { cartSchema, resource, userSchema } from "../src/lib/types";

const origin = "http://localhost:18002";
const cwd = resolve(process.cwd(), "../store-api");
const env = {
  ...process.env, APP_ENV: "local", APP_DEBUG: "false", APP_URL: origin,
  FRONTEND_URL: "http://localhost:3198", SANCTUM_STATEFUL_DOMAINS: "localhost:3198",
  DB_DATABASE: "ecomart_test", DB_URL: "", SESSION_DRIVER: "database",
  SESSION_DOMAIN: "null", SESSION_SECURE_COOKIE: "false",
  CACHE_PREFIX: randomUUID(), BKASH_SANDBOX_ENABLED: "false", STORE_BDT_PRICE_BREAKS: "250,500,1000", STORE_SHIPPING_MINOR: "0", STORE_TAX_BPS: "0", STORE_DISCOUNT_BPS: "0",
};

function testDatabase(script: string, ...args: string[]) {
  return execFileSync("php", ["-r", String.raw`
    require "vendor/autoload.php";
    $app = require "bootstrap/app.php";
    $app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();
    $db = $app["db"]->connection();
    if ($db->getDatabaseName() !== "ecomart_test") throw new RuntimeException("Expected test DB");
  ` + script, ...args], { cwd, env, encoding: "utf8" });
}

function renameDates(name: string) {
  return testDatabase(`
    $dates = $db->table("products")->where("slug", "medjool-dates");
    echo $dates->value("name");
    $dates->update(["name" => $argv[1]]);
  `, name);
}

test("storefront sessions, checkout and interrupted order recovery", async ({ page, request, browser }) => {
  test.setTimeout(120_000);
  // Start the API only after exercising the real offline state. No page.route mocks.
  await page.goto("/");
  const featured = page.locator('[aria-label="Featured Products"]');
  await expect(featured.getByRole("alert")).toContainText("unavailable");
  for (const args of [["config:clear"], ["migrate"], ["db:seed", "--class=CatalogSeeder"]]) {
    execFileSync("php", ["artisan", ...args], { cwd, env });
  }

  const server = spawn("php", ["-S", "localhost:18002", "-t", "public"], { cwd, env, stdio: "ignore" });
  try {
    await expect.poll(async () => {
      if (server.exitCode !== null) throw new Error("Laravel could not start on port 18002");
      return request.get(origin + "/up").then(r => r.status()).catch(() => 0);
    }).toBe(200);
    await featured.getByRole("button", { name: "Try again" }).click();
    await expect(featured.getByRole("link", { name: "Medjool Dates" })).toBeVisible();

    const search = page.getByLabel("Search products");
    await search.fill("Medjool");
    await search.press("Enter");
    await expect(page).toHaveURL("/collections/all?q=Medjool");
    const main = page.getByRole("main");
    await main.getByRole("link", { name: "Medjool Dates" }).click();
    await main.getByRole("button", { name: /^500 g\b/ }).click();
    await expect(main).toContainText("৳1,199.00");
    await expect(main).toContainText("Save ৳200.00");
    await main.getByRole("button", { name: /^1000 g\b/ }).click();
    await expect(main.getByRole("button", { name: "Out of Stock" })).toBeDisabled();
    await expect(page.locator('[aria-label="Related Products"]').getByRole("link").first()).toHaveText("Golden Raisins");

    const original = renameDates("Fresh Medjool Dates");
    try {
      await page.reload();
      await expect(main).toContainText("Fresh Medjool Dates");
    } finally {
      renameDates(original);
    }

    await page.goto("/collections/all?price_ranges[]=0-250&price_ranges[]=1000%2B&sort=price-desc&per_page=2");
    await expect(main).toContainText("5 products");
    await main.getByRole("link", { name: "Next" }).click();
    await expect(main.getByRole("region", { name: "Product results" }).getByRole("link").first()).toHaveText("Golden Raisins");
    const shared = page.url();
    await page.goBack();
    await expect(main.getByRole("region", { name: "Product results" }).getByRole("link").first()).toHaveText("Wildflower Honey");
    await page.goto(shared);
    await expect(main.getByRole("region", { name: "Product results" }).getByRole("link").first()).toHaveText("Golden Raisins");

    const cartRead = page.waitForResponse(origin + "/api/cart");
    await page.goto("/cart");
    const cart = resource(cartSchema).parse(await (await cartRead).json()).data;
    expect(cart.items).toEqual([]);
    await expect(page.getByText("Your cart is empty")).toBeVisible();

    async function addTwo() {
      await page.goto("/products/medjool-dates");
      await main.getByRole("button", { name: "Increase quantity", exact: true }).click();
      await main.getByRole("button", { name: "Add to Cart" }).click();
      await expect(page.getByLabel("Cart, 2 items")).toBeVisible();
    }
    await addTwo();
    const email = randomUUID() + "@example.test";
    const password = randomUUID();
    await page.goto("/register");
    await page.locator("#name").fill("Integration Test");
    await page.locator("#email").fill(email);
    await page.locator("#password").fill(password);
    await page.locator("#password_confirmation").fill(password);
    const registration = page.waitForResponse(r => r.url() === origin + "/api/register" && r.request().method() === "POST");
    await page.getByRole("button", { name: "Register", exact: true }).click();
    const response = await registration;
    expect(response.status()).toBe(201);
    const account = resource(userSchema).parse(await response.json()).data;
    expect(account.email).toBe(email);
    await expect(page).toHaveURL("/");
    await expect(page.getByLabel("Cart, 2 items")).toBeVisible();
    await page.reload();
    const current = await page.evaluate(async url => {
      const response = await fetch(url, { credentials: "include", headers: { Accept: "application/json" } });
      return response.json();
    }, origin + "/api/user");
    expect(resource(userSchema).parse(current).data).toEqual(account);
    const logout = page.getByRole("button", { name: "Logout" });
    const other = await page.context().newPage();
    await other.goto("/cart");
    await expect(other.getByText("Medjool Dates")).toBeVisible();
    await logout.click();
    await expect(page.getByLabel("Cart, 0 items")).toBeVisible();
    await expect(other.getByText("Your cart is empty")).toBeVisible();

    await addTwo();
    await page.goto("/checkout");
    await main.getByRole("link", { name: "Login" }).click();
    await page.locator("#email").fill(email);
    await page.locator("#password").fill(password);
    await main.getByRole("button", { name: "Login", exact: true }).click();
    await expect(page).toHaveURL("/checkout");
    await expect(page.getByLabel("Cart, 4 items")).toBeVisible();
    await expect(main.getByRole("button", { name: "Place Order" })).toBeDisabled();
    await expect(other.getByText("Only 3 available")).toBeVisible();
    await main.getByRole("link", { name: "Edit cart" }).click();
    await expect(main.getByText("Only 3 available")).toBeVisible();
    await expect(main.locator("output")).toHaveText("4");
    await main.getByLabel(/Decrease quantity/).click();
    await expect(main.locator("output")).toHaveText("3");
    await expect(main.getByText("Only 3 available")).toHaveCount(0);
    await expect(main.getByRole("link", { name: "Proceed to checkout" })).toBeVisible();
    await logout.click();
    await expect(main.getByText("Your cart is empty")).toBeVisible();

    await page.goto("/register?returnTo=%2Fcart");
    await page.locator("#name").fill("Another Customer");
    await page.locator("#email").fill(randomUUID() + "@example.test");
    await page.locator("#password").fill(password);
    await page.locator("#password_confirmation").fill(password);
    await main.getByRole("button", { name: "Register", exact: true }).click();
    await expect(page).toHaveURL("/cart");
    await expect(main.getByText("Your cart is empty")).toBeVisible();
    await expect(other.getByRole("button", { name: "Logout" })).toBeVisible();
    await expect(other.getByText("Your cart is empty")).toBeVisible();
    await other.close();

    await page.goto("/contact");
    await page.locator("#contact-name").fill("Integration Test");
    await page.locator("#contact-email").fill(email);
    await page.locator("#contact-subject").fill("Pack sizes");
    await page.locator("#contact-message").fill("Which sizes are available?");
    const message = page.waitForResponse(r => r.url() === origin + "/api/contact" && r.request().method() === "POST");
    await main.getByRole("button", { name: "Send message" }).click();
    const receipt = await message;
    expect(receipt.status()).toBe(201);
    expect(await receipt.json()).toEqual({ data: { received: true } });
    await expect(main.getByText("Message received")).toBeVisible();

    const { id, key } = await verifyCheckout(page, request, origin);
    const audit = testDatabase(`
      $order = $db->table("orders")->find($argv[1]);
      $movements = $db->table("inventory_movements")
        ->join("order_items", "order_items.id", "=", "inventory_movements.order_item_id")
        ->where("order_items.order_id", $order->id)->pluck("quantity_delta", "variant_id");
      echo json_encode([$db->table("orders")->where("user_id", $order->user_id)->count(), $movements->values()]);
    `, String(id));
    expect(JSON.parse(audit)).toEqual([1, [-1, -1]]);
    await logout.click();
    await expect(main.getByText("Log in to see this order")).toBeVisible();
    await main.getByRole("link", { name: "Login" }).click();
    await page.locator("#email").fill(email);
    await page.locator("#password").fill(password);
    await main.getByRole("button", { name: "Login", exact: true }).click();
    await expect(page).toHaveURL("/orders/" + id);
    await expect(main.getByText("This order is unavailable")).toBeVisible();
    const denied = await page.evaluate(async ({ origin, key }) => {
      const response = await fetch(origin + "/api/orders/recovery", {
        credentials: "include", headers: { Accept: "application/json", "Idempotency-Key": key },
      });
      return response.status;
    }, { origin, key });
    expect(denied).toBe(404);

    const shopper = await browser.newPage({ baseURL: env.FRONTEND_URL });
    try {
      await verifyPurchase(shopper, request, origin, 390);
      await verifyPurchase(shopper, request, origin, 1280);
    } finally {
      await shopper.close();
    }
  } finally {
    server.kill();
  }
});

test("isolated BDT checkout verifies duplicate callbacks, cancellation and full refund", async ({ page, request, browser }) => {
  const slug = "test-" + randomUUID();
  const staff = randomUUID() + "@example.test";
  const password = randomUUID();
  execFileSync("php", ["artisan", "migrate"], { cwd, env });
  // Disposable test SKU and synthetic rates. No changes to the local catalog prices.
  const pack = testDatabase(String.raw`
    $product = $db->table("products")->insertGetId([
      "slug" => $argv[1], "name" => "Sandbox pack", "description" => "Test only", "published" => true,
    ]);
    echo $db->table("variants")->insertGetId([
      "product_id" => $product, "sku" => $argv[1], "name" => "Pack", "value" => "100 g",
      "position" => 0, "price_minor" => 50000, "stock" => 2,
    ]);
    App\Models\User::factory()->create(["email" => $argv[2], "password" => $argv[3], "role" => "admin"]);
  `, slug, staff, password);
  const server = spawn("php", ["-S", "localhost:18002", "-t", "public", "tests/Browser/bkash.php"], {
    cwd, stdio: "ignore", env: {
      ...env, CACHE_PREFIX: randomUUID(), APP_URL: "https://api.example.test",
      STORE_BDT_PRICE_BREAKS: "250,500", STORE_SHIPPING_MINOR: "5000",
      STORE_DISCOUNT_BPS: "1000", STORE_TAX_BPS: "500", BKASH_SANDBOX_ENABLED: "true",
      BKASH_USERNAME: "fixture", BKASH_PASSWORD: "fixture", BKASH_APP_KEY: "fixture", BKASH_APP_SECRET: "fixture",
    },
  });
  const operator = await browser.newPage({ baseURL: env.FRONTEND_URL });
  try {
    await expect.poll(() => request.get(origin + "/up").then(r => r.status()).catch(() => 0)).toBe(200);
    const main = page.getByRole("main");
    await page.route("https://sandbox.payment.bkash.com/**", route => route.fulfill({ body: "Simulated checkout" }));
    await page.goto("/register");
    await main.locator("#name").fill("Sandbox Customer");
    await main.locator("#email").fill(randomUUID() + "@example.test");
    await main.locator("#password").fill(password);
    await main.locator("#password_confirmation").fill(password);
    await main.getByRole("button", { name: "Register", exact: true }).click();
    await expect(page).toHaveURL("/");
    await page.goto("/collections/all");
    await main.getByText(/৳500 and up/).click();
    await expect(page).toHaveURL(/500%2B/);
    await expect(main).toContainText(/৳500.00/);
    await main.getByRole("link", { name: "Sandbox pack" }).click();
    await expect(main).toContainText(/৳500.00/);
    await main.getByRole("button", { name: "Buy Now" }).click();
    await expect(main).toContainText(/৳522.50/);
    await main.locator("#name").fill("Sandbox Customer");
    await main.locator("#email").fill("customer@example.test");
    await main.locator("#address").fill("Test address");
    await main.getByRole("button", { name: "Continue to bKash" }).click();
    await expect(page).toHaveURL(/^https:\/\/sandbox\.payment\.bkash\.com\/checkout\//);
    const reference = new URL(page.url()).pathname.split("/").pop();
    const callback = origin + "/api/payments/bkash/" + reference + "?paymentID=fixture-" + reference + "&status=success";
    for (let i = 0; i < 2; i++) {
      await page.goto(callback);
      await expect(main.getByText("Payment confirmed by bKash.")).toBeVisible();
    }
    const id = new URL(page.url()).pathname.split("/").pop();
    await operator.goto("/login");
    await operator.locator("#email").fill(staff);
    await operator.locator("#password").fill(password);
    await operator.getByRole("button", { name: "Login", exact: true }).click();
    await expect(operator).toHaveURL("/");
    for (const action of ["fulfillment", "refund"]) {
      const status = await operator.evaluate(async ({ origin, id, action }) => {
        const token = document.cookie.split("; ").find(cookie => cookie.startsWith("XSRF-TOKEN="))!.split("=")[1];
        const cancel = action === "fulfillment";
        const response = await fetch(origin + "/api/staff/orders/" + id + "/" + action, {
          method: cancel ? "PATCH" : "POST", credentials: "include",
          headers: { Accept: "application/json", "Content-Type": "application/json", "X-XSRF-TOKEN": decodeURIComponent(token) },
          body: JSON.stringify({ reason: "Simulated cancellation", ...(cancel && { status: "cancelled" }) }),
        });
        return response.status;
      }, { origin, id, action });
      expect(status).toBe(200);
      await page.reload();
      await expect(main).toContainText(action === "fulfillment" ? "A full refund is due" : "has been refunded");
    }
    const audit = testDatabase(`
      $payment = $db->table("bkash_payments")->where("order_id", $argv[2])->first();
      echo json_encode([$db->table("variants")->find($argv[1])->stock,
        $db->table("inventory_movements")->where("variant_id", $argv[1])->pluck("quantity_delta"),
        $db->table("stock_adjustments")->where("variant_id", $argv[1])->pluck("quantity_delta"),
        $payment->transaction_id, $payment->refund_id]);
    `, pack, String(id));
    expect(JSON.parse(audit)).toEqual([2, [-1], [1], "trx-" + reference, "refund-" + reference]);
  } finally {
    server.kill();
    await operator.close();
    testDatabase('$db->table("products")->where("slug", $argv[1])->update(["published" => false]);', slug);
  }
});
