import { expect, test } from "./fixtures.ts";

const shown = (selector: string) => `.notes-group:not([hidden]) ${selector}`;

test("shows the pointer on the audience and the notes screen", async ({ page, context }) => {
  const notes = await context.newPage();
  await page.goto("/demo/2/");
  await notes.goto("/demo/notes/2/");

  const box = await page.locator('.deck[data-mode="audience"]').boundingBox();
  if (box === null) {
    throw new Error("the stage was not laid out");
  }

  await page.mouse.move(box.x + box.width * 0.4, box.y + box.height * 0.6);
  await page.mouse.move(box.x + box.width * 0.42, box.y + box.height * 0.62);

  await expect(page.locator(".pointer-dot")).toBeVisible();
  await expect(notes.locator(shown(".notes-preview .pointer-dot"))).toBeVisible({
    timeout: 5000,
  });

  await page.mouse.move(1, 1);
  await expect(page.locator(".pointer-dot")).toBeHidden();
});
