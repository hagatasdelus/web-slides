import { expect, test } from "./fixtures.ts";

const CODE_PAGE = "/demo/6/";

test("highlights code blocks on the server", async ({ page }) => {
  await page.goto(CODE_PAGE);

  const block = page.locator('.code-block[data-lang="ts"]');
  await expect(block.locator(".code-highlight .shiki")).toHaveCount(1);

  const colors = await block.evaluate(
    (element) =>
      new Set(
        [...element.querySelectorAll(".shiki span")]
          .map((span) => getComputedStyle(span).color)
          .filter((color) => color !== ""),
      ).size,
  );
  expect(colors).toBeGreaterThanOrEqual(3);
});

test("keeps the code text exact for the copy button", async ({ page }) => {
  await page.goto(CODE_PAGE);

  const block = page.locator('.code-block[data-lang="ts"]');
  await expect(block.locator("code")).toContainText("export function add");

  const text = await block.locator("code").evaluate((element) => element.textContent ?? "");
  expect(text.trim()).toBe(
    [
      "export function add(left: number, right: number): number {",
      "  return left + right;",
      "}",
    ].join("\n"),
  );
});

test("switches the palette with the theme", async ({ page }) => {
  await page.goto(CODE_PAGE);

  const token = page.locator('.code-block[data-lang="ts"] .shiki span[style]').first();
  const colorIn = (theme: "dark" | "light") => {
    return token.evaluate((element, next) => {
      document.documentElement.dataset.theme = next;

      return getComputedStyle(element).color;
    }, theme);
  };

  const dark = await colorIn("dark");
  const light = await colorIn("light");

  expect(dark).not.toBe(light);
  expect(dark).toBe("rgb(249, 117, 131)");
  expect(light).toBe("rgb(215, 58, 73)");
});
