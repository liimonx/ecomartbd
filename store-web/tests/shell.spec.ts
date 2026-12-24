import axe from "axe-core";
import { test, expect } from "./fixtures";
declare global {
  interface Window { axe: typeof axe }
}

const routes = [
  ["/", "Featured Products"],
  ["/about", "About Ecomart"],
  ["/contact", "Contact Ecomart"],
  ["/privacy", "Privacy Policy"],
  ["/terms", "Terms of Service"],
  ["/collections/all", "All Products"],
  ["/products/medjool-dates", "Medjool Dates"],
  ["/login", "Login"], ["/register", "Register"], ["/cart", "Cart"],
  ["/checkout", "Checkout"], ["/orders", "Orders"], ["/orders/123", "Order: 123"],
];

for (const [path, text] of routes) {
  test(`responsive shell ${path}`, async ({ page }, info) => {
    const response = await page.goto(path);
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("main")).toContainText(text);
    const nav = page.getByRole("navigation", { name: "Store" });
    for (const width of [320, 390, 768, 820, 1024, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      expect(await overflow(), `closed at ${width}`).toBeLessThanOrEqual(0);
      if (width < 1088) {
        const menu = nav.getByRole("button", { name: "Toggle navigation" });
        await menu.click();
        await expect(nav.getByText("Login")).toBeVisible();
        expect(await overflow(), `open at ${width}`).toBeLessThanOrEqual(0);
        if (path === "/" && [320, 768].includes(width)) {
          await nav.screenshot({ path: info.outputPath(`menu-${width}.png`) });
        }
        await nav.getByText("Login").focus();
        await page.keyboard.press("Escape");
        await expect(menu).toHaveAttribute("aria-expanded", "false");
        await expect(menu).toBeFocused();
      }
    }
    await expect(nav.getByText("Login")).toHaveAttribute("href", "/login");
    await expect(nav.getByLabel("Search products")).toBeEnabled();
    if (path === "/") {
      await nav.screenshot({ path: info.outputPath("desktop.png") });
    }
    await page.addScriptTag({ content: axe.source });
    const violations = await page.evaluate(async () =>
      (await window.axe.run(".store-nav")).violations.map((item) => item.id)
    );
    expect(violations).toEqual([]);
  });
}

test("collection filter and sort components work together", async ({ page }) => {
  await page.goto("/collections/all");
  const main = page.getByRole("main");
  await main.getByText("Under ৳250", { exact: true }).click();
  await expect(main).toContainText("4 products");
  await main.getByText("Under ৳250", { exact: true }).click();
  await expect(main).toContainText("9 products");
  await main.getByRole("combobox", { name: "Sort By" }).selectOption("price-desc");
  await expect(main.getByRole("region", { name: "Product results" }).getByRole("link").first()).toHaveText("Wildflower Honey");
});

test("Atomix navigation follows links and closes the mobile menu", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "Store" });
  const toggle = nav.getByRole("button", { name: "Toggle navigation" });
  await toggle.click();
  await nav.getByText("Shop", { exact: true }).click();
  await expect(page).toHaveURL("/collections/all");
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await toggle.click();
  await nav.getByText("Login").click();
  await expect(page).toHaveURL("/login");
});

test("policy contents and related links work from the footer", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("contentinfo").getByText("Privacy Policy").click();
  const main = page.getByRole("main");
  await main.getByRole("link", { name: "Contact messages" }).click();
  await expect(page).toHaveURL("/privacy#messages");
  await expect(main.getByRole("heading", { name: "Contact messages" })).toBeInViewport();
  await main.getByRole("link", { name: "Terms of Service" }).click();
  await expect(page).toHaveURL("/terms");
  await main.getByRole("link", { name: "Contact us" }).click();
  await expect(page).toHaveURL("/contact");
});
