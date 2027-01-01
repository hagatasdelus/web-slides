import { expect, test } from "./fixtures.ts";

const cutPolling = (page: import("@playwright/test").Page) =>
  page.route("**/__current-slide*", (route) => route.abort());

const post = (page: import("@playwright/test").Page, message: unknown) =>
  page.evaluate((payload) => {
    const channel = new BroadcastChannel("slides-state");
    channel.postMessage(payload);
    channel.close();
  }, message);

test("follows the notes screen while the server is unreachable", async ({ context }) => {
  const notes = await context.newPage();
  await cutPolling(notes);
  await notes.goto("/demo/notes/2/");

  const audience = await context.newPage();
  await cutPolling(audience);
  await audience.goto("/demo/2/");

  await notes.keyboard.press("ArrowRight");

  await expect(audience.locator(".deck")).toHaveAttribute("data-page", "3");
});

test("takes a newer message and ignores an older one", async ({ context }) => {
  const sender = await context.newPage();
  await sender.goto("/");

  const audience = await context.newPage();
  await cutPolling(audience);
  await audience.goto("/demo/2/");

  const now = Date.now();
  await post(sender, {
    deck: "demo",
    page: 4,
    selection: "",
    pointer: null,
    updatedAt: new Date(now + 60_000).toISOString(),
  });
  await expect(audience.locator(".deck")).toHaveAttribute("data-page", "4");

  await post(sender, {
    deck: "demo",
    page: 6,
    selection: "",
    pointer: null,
    updatedAt: new Date(now + 30_000).toISOString(),
  });
  await expect(audience.locator(".deck")).toHaveAttribute("data-page", "4");
});
