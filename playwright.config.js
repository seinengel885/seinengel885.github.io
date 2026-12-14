import { defineConfig, devices } from "@playwright/test";

// Windows kennt kein python3, und der Testserver lehnt dort parallele Anfragen ab
const windows = process.platform === "win32";

export default defineConfig({
  testMatch: "**/*.spec.js",
  globalSetup: "./tools/e2e-setup.mjs",
  workers: windows ? 1 : undefined,
  webServer: {
    command: `${windows ? "python" : "python3"} -m http.server 4173`,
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
