import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:3195";
export default defineConfig({
  testDir: "tests", workers: 2, use: { baseURL },
  webServer: { command: "node_modules/.bin/next start -H 127.0.0.1 -p 3195", url: baseURL },
});
