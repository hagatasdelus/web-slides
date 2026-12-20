import { expect, test } from "./fixtures.ts";

import { activePage, openPresenter } from "./helpers.ts";

test("follows the notes screen", async ({ page, context }) => {
  const notes = await context.newPage();
  await openPresenter(page, "/demo/1/");
  await openPresenter(notes, "/demo/notes/1/");

  await notes.bringToFront();
  await notes.keyboard.press("ArrowRight");
  await expect.poll(() => new URL(notes.url()).pathname).toBe("/demo/notes/2/");
  await expect.poll(() => activePage(page), { timeout: 5000 }).toBe(2);
});

test("keeps working when polling fails", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route("**/__current-slide*", (route) => route.abort());
  await openPresenter(page, "/demo/1/");

  await page.keyboard.press("ArrowRight");

  await expect.poll(() => activePage(page)).toBe(2);
  expect(errors).toEqual([]);
});

test("does not post back when it applies a remote page", async ({ page, context }) => {
  const notes = await context.newPage();
  await openPresenter(page, "/demo/1/");
  await openPresenter(notes, "/demo/notes/1/");

  const posts: string[] = [];
  page.on("request", (request) => {
    if (request.method() === "POST" && request.url().includes("/__current-slide")) {
      posts.push(request.url());
    }
  });

  await notes.bringToFront();
  await notes.keyboard.press("ArrowRight");
  await expect.poll(() => activePage(page), { timeout: 5000 }).toBe(2);
  expect(posts).toEqual([]);
});
