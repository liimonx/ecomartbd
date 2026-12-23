import { defineConfig } from "@playwright/test";

const baseURL = "http://localhost:3198";

export default defineConfig({
  testDir: "./integration",
  workers: 1,
  timeout: 60_000,
  use: { baseURL, screenshot: "only-on-failure" },
  webServer: {
    command: "npm start -- --hostname localhost --port 3198",
    env: { STORE_API_URL: "http://localhost:18002/api" },
    url: baseURL + "/login",
    reuseExistingServer: false,
  },
});
