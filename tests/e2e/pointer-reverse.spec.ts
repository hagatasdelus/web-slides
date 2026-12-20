import { expect, test } from "./fixtures.ts";

const shown = (selector: string) => `.notes-group:not([hidden]) ${selector}`;

test("shows the pointer on the audience when the notes preview is hovered", async ({
  page,
  context,
}) => {
  const notes = await context.newPage();
  await page.goto("/demo/2/");
  await notes.goto("/demo/notes/2/");

  const preview = notes.locator(shown(".notes-current .notes-preview")).first();
  const box = await preview.boundingBox();
  if (box === null) {
    throw new Error("the notes preview was not laid out");
  }

  await notes.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.4);
  await notes.mouse.move(box.x + box.width * 0.32, box.y + box.height * 0.42);

  await expect(notes.locator(shown(".pointer-dot"))).toBeVisible();
  const audienceDot = page.locator(".pointer-dot").first();
  await expect(audienceDot).toBeVisible({ timeout: 5000 });

  const stage = await page.locator('.deck[data-mode="audience"]').boundingBox();
  const dot = await audienceDot.boundingBox();
  if (stage === null || dot === null) {
    throw new Error("the audience stage or the dot was not laid out");
  }

  const relative = (dot.x + dot.width / 2 - stage.x) / stage.width;
  expect(relative).toBeGreaterThan(0.2);
  expect(relative).toBeLessThan(0.45);
  expect(dot.width / stage.width).toBeGreaterThan(0.01);
  expect(dot.width / stage.width).toBeLessThan(0.035);
});

test("points at the same content on the notes preview and the audience screen", async ({
  page,
  context,
}) => {
  const notes = await context.newPage();
  await page.setViewportSize({ width: 1280, height: 720 });
  await notes.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/demo/2/");
  await notes.goto("/demo/notes/2/");

  const normalizedCenter = async (target: typeof page, locator: string) =>
    target.locator(locator).evaluate((element) => {
      const slide = element.closest(".slide")!.getBoundingClientRect();
      const box = element.getBoundingClientRect();
      return {
        x: (box.left + box.width / 2 - slide.left) / slide.width,
        y: (box.top + box.height / 2 - slide.top) / slide.height,
      };
    });

  for (const child of [":first-child", ":last-child"]) {
    const inPreview = await normalizedCenter(
      notes,
      `${shown(".notes-current .notes-preview")} .slide-body > ${child}`,
    );
    const inAudience = await normalizedCenter(
      page,
      `.deck[data-mode="audience"] .slide.active .slide-body > ${child}`,
    );
    expect(Math.abs(inPreview.x - inAudience.x) * 1280).toBeLessThanOrEqual(4);
    expect(Math.abs(inPreview.y - inAudience.y) * 720).toBeLessThanOrEqual(4);
  }
});
