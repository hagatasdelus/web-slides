import { expect, test } from "./fixtures.ts";

const CODE_PAGE = "/demo/6/";

test.beforeEach(async ({ context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
});

test("shows a fence in an unknown language as plain code that still copies", async ({ page }) => {
  await page.goto(CODE_PAGE);

  const block = page.locator('.code-block[data-lang="mermaid"]');
  await expect(block).toHaveCount(1);
  await expect(block.locator(".shiki")).toHaveCount(0);
  await expect(block.locator(".code-highlight")).toHaveCount(0);

  const code = block.locator("pre code");
  await expect(code).toHaveClass(/language-mermaid/);
  expect(await code.textContent()).toBe("graph LR\n  A --> B");

  await block.locator(".code-copy").click();
  await expect(block.locator(".code-copy")).toHaveText("コピーしました");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("graph LR\n  A --> B");
});

test("still highlights the known language on the same page", async ({ page }) => {
  await page.goto(CODE_PAGE);

  await expect(page.locator('.code-block[data-lang="ts"] .code-highlight .shiki')).toHaveCount(1);
});
