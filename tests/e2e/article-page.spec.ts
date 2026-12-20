import { expect, test } from "./fixtures.ts";

test("the top page is an article that puts the deck list where the markdown asks", async ({
  page,
}) => {
  await page.goto("/");

  await expect(page.locator("article.article-body h1")).toHaveText("Slides");
  await expect(page.locator('.deck-list-link[href="/demo/"]')).toContainText(
    "Web Slide でつくる発表資料",
  );

  const order = await page.evaluate(() => {
    const article = document.querySelector("article.article-body");
    if (article === null) {
      return undefined;
    }

    return [...article.children].map(
      (child) => child.tagName.toLowerCase() + ":" + child.className,
    );
  });

  expect(order).toEqual(["h1:", "h2:", "ul:deck-list"]);

  expect(await page.content()).not.toContain("DeckList");
  await expect(page.locator(".deck")).toHaveCount(0);
  await expect(page.locator(".stage")).toHaveCount(0);

  for (const link of await page.locator(".deck-list-link").all()) {
    const response = await page.request.get(
      new URL((await link.getAttribute("href")) ?? "/", page.url()).href,
    );
    expect(response.status()).toBe(200);
  }
});

test("a page that is not a deck has no page numbers and no notes", async ({ page, baseURL }) => {
  const response = await page.request.get(new URL("/about/", baseURL).href);
  expect(response.status()).toBe(404);

  const pageTwo = await page.request.get(new URL("/1/", baseURL).href);
  expect(pageTwo.status()).toBe(404);
});
