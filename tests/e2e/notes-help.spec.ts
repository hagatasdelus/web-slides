import { expect, test } from "./fixtures.ts";

test("the notes screen opens the help for the keys it supports", async ({ page }) => {
  await page.goto("/demo/notes/2/");
  await expect(page.locator('[data-client="ready"]')).toBeAttached();

  await page.keyboard.press("?");

  const help = page.locator("dialog[data-help]");
  await expect(help).toBeVisible();
  await expect(help.locator(".help-keys")).toContainText("次のページ");
  await expect(help.locator(".help-keys")).toContainText("フルスクリーン");
  await expect(help.locator(".help-keys")).toContainText("テロップ");
  await expect(help.locator(".help-keys")).toContainText("読み上げ");
  await expect(help.locator(".help-keys")).not.toContainText("ライトテーブル");

  await page.keyboard.press("Escape");
  await expect(help).toBeHidden();
  await expect(page).toHaveURL(/\/demo\/notes\/2\/$/);
});

test("the audience help still lists every key", async ({ page }) => {
  await page.goto("/demo/1/");
  await expect(page.locator('[data-client="ready"]')).toBeAttached();

  await page.keyboard.press("?");

  const help = page.locator("dialog[data-help]");
  await expect(help).toBeVisible();
  await expect(help.locator(".help-keys")).toContainText("次のページ");
  await expect(help.locator(".help-keys")).toContainText("前のページ");
  await expect(help.locator(".help-keys")).toContainText("最初のページ / 最後のページ");
  await expect(help.locator(".help-keys")).toContainText("フルスクリーン");
  await expect(help.locator(".help-keys")).toContainText("ライトテーブル（一覧）");
  await expect(help.locator(".help-keys")).toContainText("テロップの表示切替");
  await expect(help.locator(".help-keys")).toContainText("読み上げの開始と停止");
  await expect(help.locator(".help-keys")).toContainText("このヘルプ");
  await expect(help.locator(".help-keys")).toContainText("閉じる");
});
