import { expect, test } from "./fixtures.ts";

import { startStaticServer, stopStaticServer } from "./static-server.ts";

let base: string;

test.beforeAll(async () => {
  base = await startStaticServer();
});

test.afterAll(stopStaticServer);

test("shows the first slide within a second", async ({ page }) => {
  const samples: number[] = [];

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const started = performance.now();
    await page.goto(`${base}/demo/1/`);
    await expect(page.locator(".slide.active").first()).toContainText("Web Slide");
    samples.push(performance.now() - started);
  }

  console.log(`first paint samples: ${samples.map((value) => Math.round(value)).join(", ")}`);

  expect(Math.max(...samples)).toBeLessThan(1000);
});
