import { expect, test } from "./fixtures.ts";

const seconds = (text: string | null): number => {
  const parts = (text ?? "").trim().split(":").map(Number);
  return parts.reduce((total, part) => total * 60 + part, 0);
};

test("opening the notes screen keeps the elapsed time of the talk", async ({
  page,
  context,
  request,
}) => {
  await request.post("/__current-slide", {
    data: { deck: "demo", page: 4, selection: "", pointer: null },
  });

  await page.goto("/demo/4/");
  await expect(page.locator('[data-client="ready"]')).toBeAttached();

  const audienceTimer = page.locator("[data-timer]").first();
  await expect
    .poll(async () => seconds(await audienceTimer.textContent()))
    .toBeGreaterThanOrEqual(3);
  const before = seconds(await audienceTimer.textContent());

  const notes = await context.newPage();
  await notes.goto("/demo/notes/1/");
  await expect(notes).toHaveURL(/\/demo\/notes\/4\/$/);
  await notes.waitForTimeout(300);

  expect(seconds(await notes.locator("[data-timer]").first().textContent())).toBeGreaterThanOrEqual(
    before - 1,
  );
  expect(seconds(await audienceTimer.textContent())).toBeGreaterThanOrEqual(before - 1);
});
