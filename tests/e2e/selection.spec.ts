import { expect, test } from "./fixtures.ts";

const selectFirstLine = async (page: import("@playwright/test").Page, index: number) => {
  await page.evaluate((step) => {
    const targets = document.querySelectorAll('[data-page="2"] .slide-body li');
    const target = targets[step % targets.length];
    if (target === null || target === undefined) {
      throw new Error("no list item on page 2");
    }

    const range = document.createRange();
    range.selectNodeContents(target);
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
  }, index);
};

test("publishes the selected text after a pause", async ({ page, request }) => {
  await page.goto("/demo/2/");
  await expect(page.locator('[data-client="ready"]')).toBeAttached();

  const selected = await page.evaluate(() => {
    const target = document.querySelector('[data-page="2"] .slide-body li');
    const range = document.createRange();
    range.selectNodeContents(target!);
    const selection = window.getSelection()!;
    selection.removeAllRanges();
    selection.addRange(range);
    return selection.toString().replace(/\s+/g, " ").trim();
  });

  await expect
    .poll(
      async () => {
        const response = await request.get("/__current-slide?format=json");
        return ((await response.json()) as { selection: string }).selection;
      },
      { timeout: 5000 },
    )
    .toBe(selected);

  const tap = await (await request.get("/__current-slide")).text();
  expect(tap).toContain(`選択中: ${selected}`);

  const state = (await (await request.get("/__current-slide?format=json")).json()) as {
    page: number;
    pointer: unknown;
  };
  expect(state.page).toBe(2);
  expect(state.pointer).toBeNull();
});

test("sends one update for a burst of selections", async ({ page }) => {
  await page.goto("/demo/2/");
  await expect(page.locator('[data-client="ready"]')).toBeAttached();

  const bodies: string[] = [];
  page.on("request", (request) => {
    if (request.method() === "POST" && request.url().includes("/__current-slide")) {
      bodies.push(request.postData() ?? "");
    }
  });

  await selectFirstLine(page, 0);
  await selectFirstLine(page, 1);
  await selectFirstLine(page, 2);

  await page.waitForTimeout(900);

  const withSelection = bodies.filter((body) => {
    const selection = (JSON.parse(body) as { selection?: string }).selection;
    return selection !== undefined && selection !== "";
  });
  expect(withSelection).toHaveLength(1);
});
