import { expect, test } from "./fixtures.ts";

const stage = (page: import("@playwright/test").Page) =>
  page.locator('.deck[data-mode="audience"]');

const send = (page: import("@playwright/test").Page, state: unknown) =>
  page.evaluate((payload) => {
    const channel = new BroadcastChannel("slides-state");
    channel.postMessage(payload);
    channel.close();
  }, state);

const validState = (page: number) => ({
  deck: "demo",
  page,
  selection: "",
  pointer: null,
  updatedAt: new Date(Date.now() + 1000).toISOString(),
});

test("ignores a poll answer that is not the current-slide json", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route("**/__current-slide?format=json", (route) =>
    route.fulfill({ body: "<html>gateway</html>", contentType: "text/html" }),
  );

  await page.goto("/demo/1/");
  await page.waitForTimeout(1200);

  await expect(stage(page)).toHaveAttribute("data-page", "1");
  expect(errors).toEqual([]);
});

const malformedFields: { name: string; patch: Record<string, unknown> }[] = [
  { name: "deck is not a string", patch: { deck: 5 } },
  { name: "page is not a number", patch: { page: "x" } },
  { name: "selection is not a string", patch: { selection: 5 } },
  { name: "pointer is not a point", patch: { pointer: { x: "bad", y: 0 } } },
  { name: "updatedAt is not a datetime", patch: { updatedAt: 12 } },
];

for (const { name, patch } of malformedFields) {
  test(`ignores a state whose ${name}`, async ({ page }) => {
    await page.goto("/demo/1/");
    await send(page, { ...validState(4), ...patch });
    await page.waitForTimeout(400);

    await expect(stage(page)).toHaveAttribute("data-page", "1");
  });
}

test("still follows a well formed state", async ({ page }) => {
  await page.goto("/demo/1/");
  await send(page, validState(4));

  await expect(stage(page)).toHaveAttribute("data-page", "4");
});
