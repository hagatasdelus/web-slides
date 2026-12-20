import { expect, test } from "./fixtures.ts";

import { activePage, audience } from "./helpers.ts";

test("a tab opened at the first page follows the running slide", async ({
  page,
  context,
  request,
}) => {
  await request.post("/__current-slide", {
    data: { deck: "demo", page: 5, selection: "", pointer: null },
  });

  await page.goto("/demo/5/");
  await expect.poll(() => activePage(page)).toBe(5);

  const joined = await context.newPage();
  const posts: string[] = [];
  joined.on("request", (sent) => {
    if (sent.method() === "POST") {
      posts.push(sent.postData() ?? "");
    }
  });

  await joined.goto("/demo/1/");

  await expect.poll(() => activePage(joined), { timeout: 5000 }).toBe(5);
  await joined.waitForTimeout(600);
  expect(posts).toEqual([]);
  await expect.poll(() => activePage(page)).toBe(5);

  const state = await (await request.get("/__current-slide?format=json")).json();
  expect(state.page).toBe(5);
});

test("a link to a later page still moves the presentation", async ({ page, context, request }) => {
  await request.post("/__current-slide", {
    data: { deck: "demo", page: 5, selection: "", pointer: null },
  });

  await page.goto("/demo/1/");
  await expect.poll(() => activePage(page)).toBe(5);

  const linked = await context.newPage();
  await linked.goto("/demo/3/");
  await expect(audience(linked)).toHaveAttribute("data-page", "3");

  await expect.poll(() => activePage(page), { timeout: 5000 }).toBe(3);

  const state = await (await request.get("/__current-slide?format=json")).json();
  expect(state.page).toBe(3);
});
