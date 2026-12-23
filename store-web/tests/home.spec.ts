import { test, expect } from "./fixtures";

test("homepage collection shortcuts open the matching catalog pages", async ({ page }) => {
  for (const [name, slug] of [
    ["Dry Food", "dry-food"],
    ["Honey", "honey"],
    ["Jaggery", "jaggery"],
    ["Masala", "masala"],
    ["Mix Food", "mix-food"],
    ["Nuts & Seeds", "nuts-seeds"],
    ["Tea", "tea"],
  ]) {
    await page.goto("/");
    await page.getByRole("main").getByRole("link", { name, exact: true }).click();
    await expect(page).toHaveURL(`/collections/${slug}`);
    await expect(page.getByRole("main")).toContainText(name);
  }
});

test("shopping questions can be opened and closed by keyboard", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/");
  const question = page.getByRole("button", { name: /shop within my budget/ });
  await question.focus();
  await page.keyboard.press("Enter");
  await expect(question).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByText(/least expensive items first/)).toBeInViewport();
  await page.keyboard.press("Space");
  await expect(question).toHaveAttribute("aria-expanded", "false");
});

test("featured products fit one responsive row", async ({ page }) => {
  await page.goto("/");
  const cards = page.locator('[aria-label="Featured Products"]').getByRole("img");
  for (const [width, count] of [[1200, 5], [992, 4], [768, 3], [767, 2], [320, 2]]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(cards).toHaveCount(count);
    const tops = await cards.evaluateAll(images => images.map(img => img.getBoundingClientRect().top));
    expect(new Set(tops).size).toBe(1);
  }
});
