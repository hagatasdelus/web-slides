import { defineConfig, devices } from "@playwright/test";

const baseURL = process.env.BASE_URL ?? "http://127.0.0.1:5199";
const reuse = process.env.BASE_URL !== undefined;

export default defineConfig({
  testDir: "tests/e2e",
  globalSetup: "./tests/e2e/global-setup.ts",
  timeout: 20_000,
  expect: { timeout: 5_000 },
  fullyParallel: false,
  workers: 1,
  reporter: "line",
  use: {
    baseURL,
    trace: "off",
    ...devices["Desktop Chrome"],
  },
  webServer: reuse
    ? undefined
    : {
        command: "bunx --bun vp dev --host 127.0.0.1 --port 5199",
        url: baseURL,
        reuseExistingServer: false,
        timeout: 60_000,
      },
});
