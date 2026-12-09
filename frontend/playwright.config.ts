import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests against the real API and a production build of the web app.
 *
 *   npm run e2e        headless, no video; the walkthroughs are skipped
 *   npm run e2e:demo   the two walkthroughs, paced for people and recorded with a visible
 *                      pointer; videos go to test-results/
 */
const demo = process.env.DEMO === "1";
const viewport = { width: 1280, height: 860 };

export default defineConfig({
  testDir: "./e2e",
  outputDir: "./test-results",
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  timeout: demo ? 300_000 : 60_000,
  expect: { timeout: 10_000 },
  reporter: [["list"], ["html", { open: "never", outputFolder: "playwright-report" }]],
  use: {
    baseURL: "http://localhost:3100",
    trace: "retain-on-failure",
    video: demo ? { mode: "on", size: viewport } : "off",
    launchOptions: { slowMo: demo ? 200 : 0 },
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"], viewport } }],
  webServer: [
    {
      name: "api",
      command: ".venv/bin/uvicorn app.main:app --port 8100",
      cwd: "../backend",
      url: "http://localhost:8100/up",
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
    {
      name: "web",
      command: "npm run build && npm start",
      env: { PORT: "3100" },
      url: "http://localhost:3100",
      reuseExistingServer: !process.env.CI,
      timeout: 240_000,
    },
  ],
});
