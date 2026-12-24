import { expect, test } from "./fixtures";

test("collections wrap all products with up to four columns below the filters", async ({ page }) => {
  await page.goto("/collections/all");
  const images = page.getByRole("region", { name: "Product results" }).getByRole("img");
  await expect(images).toHaveCount(9);
  for (const [width, columns] of [[1440, 4], [1200, 4], [992, 4], [991, 3], [768, 3], [767, 2], [390, 2], [320, 2]]) {
    await page.setViewportSize({ width, height: 900 });
    const tops = await images.evaluateAll(items => items.map(item => item.getBoundingClientRect().top));
    expect(tops.filter(top => top === tops[0]), String(width)).toHaveLength(columns);
    expect(new Set(tops).size).toBe(Math.ceil(9 / columns));
    expect(await page.evaluate(() => document.documentElement.scrollWidth), String(width)).toBe(width);
  }
  await page.getByText("Under ৳250").click();
  await expect(images).toHaveCount(4);
});

test("mobile shoppers can clear filters and switch categories", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/collections/all?sort=name-asc&q=dates");
  const main = page.getByRole("main");
  await main.getByRole("button", { name: "Clear filters" }).click();
  await expect(main).toContainText("9 products");
  await expect(main.getByLabel("Sort By")).toHaveValue("default");
  const categories = main.getByRole("navigation", { name: "Shop by category" });
  const tea = categories.getByRole("link", { name: "Tea", exact: true });
  await tea.click();
  await expect(tea).toHaveAttribute("aria-current", "page");
  await expect(main.getByRole("heading", { level: 1 })).toHaveText("Tea");
  await expect(main.getByRole("region", { name: "Product results" })).toContainText("Loose Leaf Black Tea");
});
