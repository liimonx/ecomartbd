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

test("home collections, pantry pairings and offer packs lead to the right products", async ({ page }) => {
  await page.goto("/");
  const featured = page.locator('[aria-label="Featured Products"]');
  const recent = page.locator('[aria-label="Recently Viewed Products"]');
  await expect(recent).toHaveCount(0);
  await featured.getByRole("button", { name: "Best sellers" }).click();
  await expect(featured.getByText("Spicy Chanachur")).toBeVisible();
  await expect(featured.getByText("View all best sellers")).toHaveAttribute("href", "/collections/best-sellers");
  await featured.getByRole("button", { name: "New arrivals" }).click();
  await expect(featured.getByText("Golden Raisins")).toBeVisible();
  const banners = page.locator('[aria-label="Explore collections"]');
  await expect(banners.getByRole("link", { name: /Shop favourites/ })).toHaveAttribute("href", "/collections/best-sellers");
  await expect(banners.getByRole("link", { name: /See what’s new/ })).toHaveAttribute("href", "/collections/new");
  const pairing = page.locator('[aria-label="Pantry pairings"]');
  await expect(pairing.getByRole("link", { name: "Spicy Chanachur" })).toHaveAttribute("href", "/products/spicy-chanachur");
  await pairing.getByText("Loose Leaf Black Tea").click();
  await expect(page).toHaveURL("/products/black-tea");
  await expect(recent).toBeVisible();
  await page.goto("/");
  await expect(recent).toContainText("Loose Leaf Black Tea");
  await page.getByRole("link", { name: "Shop offer" }).click();
  await expect(page).toHaveURL("/products/medjool-dates?pack=2");
  await expect(page.getByRole("main")).toContainText("Save ৳200.00");
  await expect(page.getByRole("main")).toContainText("৳1,199.00");
});
