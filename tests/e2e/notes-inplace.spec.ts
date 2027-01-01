import { expect, test } from "./fixtures.ts";

const shown = (selector: string) => `.notes-group:not([hidden]) ${selector}`;

test("paging on the notes screen swaps the panels without loading the page again", async ({
  page,
}) => {
  await page.goto("/demo/notes/6/");
  await expect(page.locator('[data-client="ready"]')).toBeAttached();
  await page.evaluate(() => {
    (window as unknown as { survived: boolean }).survived = true;
  });

  const notesBefore = await page.locator(shown(".notes-frame-notes")).innerText();
  await page.keyboard.press("ArrowRight");
  await expect(page.locator(".notes")).toHaveAttribute("data-page", "7");
  await expect(page).toHaveURL(/\/demo\/notes\/7\/$/);
  await expect(page).toHaveTitle(/ノート \| 7 \/ 8$/);
  expect(await page.evaluate(() => (window as unknown as { survived?: boolean }).survived)).toBe(
    true,
  );

  await expect(page.locator(shown(".notes-current .notes-preview"))).toHaveAttribute(
    "data-current",
    "7",
  );
  await expect(page.locator(shown(".notes-frame-notes"))).not.toHaveText(notesBefore);
  await expect(page.locator(shown(".notes-frame-notes"))).toContainText(
    "このページのノートはここに書く",
  );
  await expect(page.locator(".notes-footer [data-counter]")).not.toContainText("/");
  await expect(page.locator(".notes-footer [data-counter] [data-counter-current]")).toHaveText("7");
  await expect(page.locator(".notes-footer [data-counter] [data-counter-total]")).toHaveText("8");
});

test("paging stops at the last page and takes the Next panel away", async ({ page }) => {
  await page.goto("/demo/notes/5/");
  await expect(page.locator('[data-client="ready"]')).toBeAttached();

  for (let press = 0; press < 4; press += 1) {
    await page.keyboard.press("ArrowRight");
  }

  await expect(page.locator(".notes")).toHaveAttribute("data-page", "8");
  await expect(page.locator(".notes")).toHaveAttribute("data-has-next", "false");
  await expect(page.locator(shown(".notes-next"))).toHaveCount(0);
  await expect(page.locator(".notes-footer [data-counter]")).not.toContainText("/");
  await expect(page.locator(".notes-footer [data-counter] [data-counter-current]")).toHaveText("8");
  await expect(page.locator(".notes-footer [data-counter] [data-counter-total]")).toHaveText("8");
  await expect(page).toHaveURL(/\/demo\/notes\/8\/$/);
});

test("the shared page follows the notes screen and back", async ({ page, request }) => {
  await page.goto("/demo/notes/2/");
  await expect(page.locator('[data-client="ready"]')).toBeAttached();

  await page.keyboard.press("ArrowRight");
  await expect(page.locator(".notes")).toHaveAttribute("data-page", "3");
  await expect
    .poll(async () => (await (await request.get("/__current-slide?format=json")).json()).page)
    .toBe(3);

  await page.keyboard.press("ArrowLeft");
  await expect(page.locator(".notes")).toHaveAttribute("data-page", "2");
  await expect
    .poll(async () => (await (await request.get("/__current-slide?format=json")).json()).page)
    .toBe(2);
});
