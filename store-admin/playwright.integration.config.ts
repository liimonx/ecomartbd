import { defineConfig } from "@playwright/test";

const baseURL = "http://localhost:3194";
export default defineConfig({
  testDir: "integration", workers: 1, use: { baseURL },
  webServer: [
    { command: "node_modules/.bin/next start -H localhost -p 3194", url: baseURL },
    { command: "node integration/storefront.mjs", url: "http://localhost:3193/login", timeout: 120000,
      gracefulShutdown: {signal:"SIGTERM", timeout:10000} },
  ],
});
