import { expect, test } from "./fixtures.ts";

import { activePage } from "./helpers.ts";

test("applies a polled page change without posting it back", async ({ page, request }) => {
  const posts: string[] = [];
  page.on("request", (outgoing) => {
    if (outgoing.method() === "POST" && outgoing.url().includes("__current-slide")) {
      posts.push(outgoing.url());
    }
  });

  await page.goto("/demo/1/");
  await expect.poll(() => activePage(page)).toBe(1);
  posts.length = 0;

  const response = await request.post("/__current-slide", { data: { deck: "demo", page: 3 } });
  expect(response.status()).toBe(204);

  await expect.poll(() => activePage(page), { timeout: 5000 }).toBe(3);
  await page.waitForTimeout(1500);

  expect(posts).toEqual([]);
});

test("stops posting once the page settles", async ({ page }) => {
  const posts: string[] = [];
  page.on("request", (outgoing) => {
    if (outgoing.method() === "POST" && outgoing.url().includes("__current-slide")) {
      posts.push(outgoing.url());
    }
  });

  await page.goto("/demo/2/");
  await page.waitForTimeout(2000);

  expect(posts).toHaveLength(1);
});
