import { expect, sessionHeaders, test, user } from "./fixtures";

const headers = {
  ...sessionHeaders,
  "access-control-allow-headers": "content-type, x-xsrf-token",
  "access-control-allow-methods": "GET, PATCH, OPTIONS",
};

test("profile changes persist and password updates require confirmation", async ({ page }) => {
  let account = user;
  await page.route("https://api.ecomart.test/**", route => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (request.method() === "OPTIONS" || path === "/sanctum/csrf-cookie") {
      return route.fulfill({ headers, status: 204 });
    }
    if (path === "/api/user") {
      if (request.method() === "PATCH") {
        expect(request.postDataJSON()).toEqual({ name: "Sara Khan", email: "sara@example.test", current_password: "example-only" });
        account = { ...user, name: "Sara Khan", email: "sara@example.test" };
      }
      return route.fulfill({ headers, json: { data: account } });
    }
    if (path === "/api/user/password") {
      const fields = request.postDataJSON();
      expect(fields.current_password).toBe("example-only");
      if (fields.password !== fields.password_confirmation) {
        return route.fulfill({ headers, status: 422, json: { message: "Invalid", errors: { password: ["Passwords must match."] } } });
      }
      return route.fulfill({ headers, status: 204 });
    }
    return route.fallback();
  });
  await page.goto("/profile");
  const main = page.getByRole("main");
  await expect(main.locator("#name")).toHaveValue(user.name);
  await main.locator("#name").fill("Sara Khan");
  await main.locator("#email").fill("sara@example.test");
  await main.locator("#current_password").fill("example-only");
  await main.getByText("Save changes").click();
  await expect(main.getByText("Profile saved.")).toBeVisible();
  await page.reload();
  await expect(main.locator("#name")).toHaveValue("Sara Khan");
  await main.getByRole("link", { name: "Account settings" }).click();
  await main.locator("#current_password").fill("example-only");
  await main.locator("#password").fill("different-example");
  await main.locator("#password_confirmation").fill("not-matching");
  await main.getByText("Update password").click();
  await expect(main.getByRole("alert")).toHaveText("Passwords must match.");
  await main.locator("#password_confirmation").fill("different-example");
  await main.getByText("Update password").click();
  await expect(main.getByText("Password updated.")).toBeVisible();
  await expect(main.locator("#password")).toHaveValue("");
});

for (const path of ["profile", "settings"]) {
  test(`guests can sign in and return to /${path}`, async ({ page }) => {
    await page.goto("/" + path);
    const main = page.getByRole("main");
    await main.getByRole("link", { name: "Login" }).click();
    await expect(page).toHaveURL("/login?returnTo=%2F" + path);
    await expect(main.getByRole("link", { name: "Register" })).toHaveAttribute("href", "/register?returnTo=%2F" + path);
  });
}
