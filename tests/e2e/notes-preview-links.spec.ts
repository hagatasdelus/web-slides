import { expect, test } from "./fixtures.ts";

const preview = (page: import("@playwright/test").Page) =>
  page.locator(".notes-group:not([hidden]) .notes-preview").first();

test("a click inside a preview does not take the notes window away", async ({ page }) => {
  await page.goto("/demo/notes/2/");
  await expect(page.locator('[data-client="ready"]')).toBeAttached();

  const link = preview(page).locator("a").first();
  const box = await link.boundingBox();
  if (box === null) {
    throw new Error("the link was not laid out");
  }

  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);

  await expect(page).toHaveURL(/\/demo\/notes\/2\/$/);
  await expect(page.locator(".notes")).toHaveAttribute("data-page", "2");
});

test("a hover over a link in the preview still moves the dot", async ({ page, request }) => {
  await request.post("/__current-slide", {
    data: { deck: "demo", page: 2, selection: "", pointer: null },
  });
  await page.goto("/demo/notes/2/");
  await expect(page.locator('[data-client="ready"]')).toBeAttached();

  const box = await preview(page).locator("a").first().boundingBox();
  if (box === null) {
    throw new Error("the link was not laid out");
  }

  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 4 });

  await expect(
    page.locator(".notes-group:not([hidden]) .notes-preview .pointer-dot"),
  ).toBeVisible();
});

test("the preview ships inert so it is a picture even without the client", async ({ request }) => {
  const html = await (await request.get("/demo/notes/2/")).text();

  expect(html).toContain('class="slide ');
  expect(html).toMatch(/<section[^>]*class="[^"]*slide[^"]*"[^>]*inert/);
});
