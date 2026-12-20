import { expect, test } from "./fixtures.ts";

test("moves the current marker when the page changes from another window", async ({
  page,
  request,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/demo/2/");
  await expect(page.locator('[data-client="ready"]')).toBeAttached();

  await page.keyboard.press("o");
  await expect(page.locator(".light-table")).toBeVisible();
  await expect(page.locator('.light-table-cell[data-current="true"]')).toHaveAttribute(
    "data-page",
    "2",
  );

  await request.post("/__current-slide", {
    data: { deck: "demo", page: 4, selection: "", pointer: null },
  });

  await expect(page.locator('.light-table-cell[data-current="true"]')).toHaveAttribute(
    "data-page",
    "4",
    { timeout: 5000 },
  );

  await page.keyboard.press("Escape");
  await expect(page.locator('.deck[data-mode="audience"] [data-page="4"]')).toHaveClass(/active/);
});
