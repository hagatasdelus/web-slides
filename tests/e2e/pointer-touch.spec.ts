import { expect, test } from "./fixtures.ts";

test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

const dispatchPointer = async (page: import("@playwright/test").Page, pointerType: string) => {
  const box = await page.locator('.deck[data-mode="audience"]').boundingBox();
  if (box === null) {
    throw new Error("the stage was not laid out");
  }
  await page.locator('.deck[data-mode="audience"]').dispatchEvent("pointermove", {
    pointerType,
    clientX: box.x + box.width / 2,
    clientY: box.y + box.height / 2,
    isPrimary: true,
    bubbles: true,
  });
};

test("ignores touch input and keeps pen and mouse", async ({ page, request }) => {
  const pointers: { pointer?: unknown }[] = [];
  await page.route("**/__current-slide", async (route) => {
    if (route.request().method() === "POST") {
      pointers.push(JSON.parse(route.request().postData() ?? "{}"));
      await route.fulfill({ status: 204, body: "" });
      return;
    }
    await route.fulfill({ status: 200, contentType: "application/json", body: "{}" });
  });
  await request.post("/__current-slide", { data: { deck: "demo", page: 2, pointer: null } });
  await page.goto("/demo/2/");

  await dispatchPointer(page, "touch");
  await page.touchscreen.tap(195, 400);
  await page.waitForTimeout(300);

  await expect(page.locator(".pointer-dot")).toBeHidden();
  expect(pointers.filter((body) => body.pointer != null)).toEqual([]);

  await dispatchPointer(page, "pen");
  await expect(page.locator(".pointer-dot")).toBeVisible();
  expect(pointers.filter((body) => body.pointer != null).length).toBeGreaterThan(0);
});
