import { expect, test } from "./fixtures";

test("collections wrap all products with up to four columns beside the filters", async ({ page }) => {
  await page.goto("/collections/all");
  const images = page.getByRole("main").getByRole("img");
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
