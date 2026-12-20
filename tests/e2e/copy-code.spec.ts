import { expect, test } from "./fixtures.ts";

const CODE_PAGE = "/demo/6/";

test.beforeEach(async ({ context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
});

test("copies the plain source and restores the label", async ({ page }) => {
  await page.goto(CODE_PAGE);

  const button = page.locator('.code-block[data-lang="ts"] .code-copy');
  await button.click();

  await expect(button).toHaveText("コピーしました");
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toContain("export function add");

  await expect(button).toHaveText("コピー", { timeout: 4000 });
});

test("copies from the keyboard", async ({ page }) => {
  await page.goto(CODE_PAGE);

  const button = page.locator('.code-block[data-lang="ts"] .code-copy');
  await button.focus();
  await page.keyboard.press("Enter");

  await expect(button).toHaveText("コピーしました");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain(
    "export function add",
  );
});

test("selects the code when the clipboard is unavailable", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", { value: undefined, configurable: true });
  });
  await page.goto(CODE_PAGE);

  const button = page.locator('.code-block[data-lang="ts"] .code-copy');
  await button.click();

  await expect(button).toContainText("選択しました");
  const selected = await page.evaluate(() => window.getSelection()?.toString() ?? "");
  expect(selected).toContain("export function add");
});
