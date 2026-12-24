import { test, expect } from "./fixtures";

test("navbar search handles empty results", async ({ page }) => {
  await page.goto("/");
  const search = page.getByLabel("Search products");
  await search.fill("no matches");
  await search.press("Enter");
  await expect(page).toHaveURL("/collections/all?q=no+matches");
  await expect(page.getByText("No products found.", { exact: false })).toBeVisible();
  await page.getByRole("link", { name: "Clear filters" }).click();
  await expect(page.getByRole("main")).toContainText("9 products");
});

test("filtered pagination survives copying and browser history", async ({ page }) => {
  await page.goto("/collections/all?sort=price-desc&per_page=2&page=2");
  const main = page.getByRole("main");
  await main.getByText("Under ৳250").click();
  await expect(main).toContainText("4 products");
  await main.getByText("৳1,000 and up").click();
  await expect(main).toContainText("5 products");
  expect(new URL(page.url()).searchParams.has("page")).toBe(false);
  expect(page.url()).toContain("1000%2B");
  await main.getByRole("link", { name: "Next" }).click();
  await expect(main).toContainText("Page 2 of 3");
  const copied = page.url();
  await expect(main.getByRole("region", { name: "Product results" }).getByRole("link").first()).toHaveText("Golden Raisins");
  await page.goBack();
  await expect(main.getByRole("region", { name: "Product results" }).getByRole("link").first()).toHaveText("Wildflower Honey");
  await page.goto(copied);
  await expect(main.getByRole("region", { name: "Product results" }).getByRole("link").first()).toHaveText("Golden Raisins");
  await expect(main.locator("input[id^=price-]:checked")).toHaveCount(2);
});

test("missing images, unavailable recommendations and removed history entries are local", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("ecomart-recently-viewed", JSON.stringify(["removed", "black-tea"])));
  await page.goto("/products/no-photo");
  await expect(page.getByAltText("Photo unavailable")).toBeVisible();
  await expect(page.locator('[aria-label="Recently Viewed Products"]')).toContainText("Loose Leaf Black Tea");
  await expect(page.locator('[aria-label="Related Products"]')).toHaveCount(0);
});

test("only missing records show the missing page", async ({ page, request }) => {
  for (const path of ["/products/removed", "/collections/removed"]) {
    const response = await request.get(path);
    expect(response.status()).toBe(404);
    expect(await response.text()).toContain("Page not found");
  }
  for (const path of ["/products/offline", "/collections/timeout"]) {
    await page.goto(path);
    await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
  }
});
