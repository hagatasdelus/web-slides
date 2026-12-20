import { expect, test } from "./fixtures.ts";

test("backs off to one second while polling fails", async ({ page }) => {
  const times: number[] = [];
  let failures = 3;
  let snapshot = true;

  await page.route("**/__current-slide?format=json*", async (route) => {
    if (snapshot) {
      snapshot = false;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          deck: "demo",
          page: 1,
          updatedAt: new Date().toISOString(),
          selection: "",
          pointer: null,
        }),
      });
      return;
    }

    times.push(Date.now());
    if (failures > 0) {
      failures -= 1;
      await route.fulfill({ status: 500, body: "" });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        deck: "demo",
        page: 1,
        updatedAt: new Date().toISOString(),
        selection: "",
        pointer: null,
      }),
    });
  });

  await page.goto("/demo/1/");
  await expect.poll(() => times.length, { timeout: 8000 }).toBeGreaterThanOrEqual(6);

  const gaps = times.slice(1).map((time, index) => time - (times[index] ?? time));
  const failing = gaps.slice(0, 3);
  const healthy = gaps.slice(3);

  for (const gap of failing) {
    expect(gap).toBeGreaterThanOrEqual(750);
  }
  for (const gap of healthy.slice(0, 2)) {
    expect(gap).toBeLessThan(600);
  }
});
