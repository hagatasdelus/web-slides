import { expect, test } from "./fixtures.ts";

const errors = (page: import("@playwright/test").Page) => {
  const found: string[] = [];
  page.on("pageerror", (error) => found.push(error.message));
  return found;
};

test("shows nothing when the script file is missing and keeps the deck working", async ({
  page,
}) => {
  const found = errors(page);
  await page.route("**/telop/demo.json", (route) => route.fulfill({ status: 404 }));
  const fetched = page.waitForResponse("**/telop/demo.json");

  await page.goto("/demo/2/");
  await fetched;
  await expect(page.locator('html[data-client="ready"]')).toBeAttached();

  await expect(page.locator(".telop")).toBeHidden();
  await page.keyboard.press("ArrowRight");
  await expect(page.locator('.deck[data-mode="audience"]')).toHaveAttribute("data-page", "3");
  expect(found).toEqual([]);
});

test("shows nothing when the script file is not json", async ({ page }) => {
  const found = errors(page);
  await page.route("**/telop/demo.json", (route) =>
    route.fulfill({ body: "not json", contentType: "application/json" }),
  );
  const fetched = page.waitForResponse("**/telop/demo.json");

  await page.goto("/demo/2/");
  await fetched;
  await expect(page.locator('html[data-client="ready"]')).toBeAttached();

  await expect(page.locator(".telop")).toBeHidden();
  await page.keyboard.press("ArrowRight");
  await expect(page.locator('.deck[data-mode="audience"]')).toHaveAttribute("data-page", "3");
  expect(found).toEqual([]);
});

test("shows nothing on a page without a script entry", async ({ page }) => {
  await page.goto("/demo/2/");
  await expect(page.locator(".telop")).toBeVisible();

  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");

  await expect(page.locator('.deck[data-mode="audience"]')).toHaveAttribute("data-page", "4");
  await expect(page.locator(".telop")).toBeHidden();
});
