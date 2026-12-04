import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testMatch: "**/*.spec.js",
  globalSetup: "./tools/e2e-setup.mjs",
  webServer: {
    command: "python3 -m http.server 4173",
    url: "http://localhost:4173",
    reuseExistingServer: true,
    stdout: "ignore",
  },
  use: { baseURL: "http://localhost:4173" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    // kein WebKit im Container: iPhone-Maße mit Chromium
    { name: "iphone", use: { ...devices["iPhone 15"], browserName: "chromium" } },
  ],
});
