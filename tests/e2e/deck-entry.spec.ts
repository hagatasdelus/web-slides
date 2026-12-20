import { expect, test } from "./fixtures.ts";

import { activePage } from "./helpers.ts";

test("an entry without a page number shows the first page instead of following the current slide", async ({
  page,
  request,
}) => {
  await request.post("/__current-slide", {
    data: { deck: "demo", page: 5, selection: "", pointer: null },
  });

  await page.goto("/demo/");
  await page.waitForTimeout(1200);

  expect(await activePage(page)).toBe(1);
  await expect(page).toHaveURL(/\/demo\/$/);
});

test("an entry without a page number does not rewind another tab or the server state", async ({
  page,
  context,
  request,
}) => {
  await request.post("/__current-slide", {
    data: { deck: "demo", page: 5, selection: "", pointer: null },
  });

  await page.goto("/demo/5/");
  await expect.poll(() => activePage(page)).toBe(5);

  const entered = await context.newPage();
  await entered.goto("/demo/");
  await entered.waitForTimeout(1200);

  expect(await activePage(entered)).toBe(1);
  await expect.poll(() => activePage(page)).toBe(5);

  const state = await (await request.get("/__current-slide?format=json")).json();
  expect(state.page).toBe(5);
});

test("an entry at page one follows the current slide and updates the url", async ({
  page,
  request,
}) => {
  await request.post("/__current-slide", {
    data: { deck: "demo", page: 5, selection: "", pointer: null },
  });

  await page.goto("/demo/1/");

  await expect.poll(() => activePage(page), { timeout: 5000 }).toBe(5);
  await expect(page).toHaveURL(/\/demo\/5\/$/);
});

test("an entry at page one shows the first page when there is no slide to follow", async ({
  page,
}) => {
  await page.goto("/demo/1/");

  await expect.poll(() => activePage(page)).toBe(1);
  await expect(page).toHaveURL(/\/demo\/1\/$/);
});

test("going back to an entry without a page number shows the first page", async ({ page }) => {
  await page.goto("/demo/");
  await expect.poll(() => activePage(page)).toBe(1);

  await page.keyboard.press("ArrowRight");
  await expect.poll(() => activePage(page)).toBe(2);
  await expect(page).toHaveURL(/\/demo\/2\/$/);

  await page.goBack();

  await expect.poll(() => activePage(page)).toBe(1);
  await expect(page).toHaveURL(/\/demo\/$/);
});

test("an entry without a page number follows a later page change", async ({ page, request }) => {
  await request.post("/__current-slide", {
    data: { deck: "demo", page: 5, selection: "", pointer: null },
  });

  await page.goto("/demo/");
  await page.waitForTimeout(1200);
  expect(await activePage(page)).toBe(1);

  await request.post("/__current-slide", {
    data: { deck: "demo", page: 6, selection: "", pointer: null },
  });

  await expect.poll(() => activePage(page), { timeout: 5000 }).toBe(6);
});
