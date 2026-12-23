import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:3197";

export default defineConfig({
  testDir: "./tests",
  fullyParallel: true,
  workers: 2,
  forbidOnly: !!process.env.CI,
  use: { baseURL, screenshot: "only-on-failure", trace: "retain-on-failure" },
  webServer: [{
    command: "node tests/catalog-server.mjs",
    url: "http://127.0.0.1:3196/health",
    reuseExistingServer: false,
  }, {
    command: "npm start -- --hostname 127.0.0.1 --port 3197",
    url: baseURL,
    env: { STORE_API_URL: "http://127.0.0.1:3196/api" },
    reuseExistingServer: false,
  }],
});
