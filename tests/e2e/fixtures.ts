import { test as base, expect } from "@playwright/test";

// The dev server keeps one slide state for all tests, so every test starts from a known page.
export const test = base.extend<{ cleanState: undefined }>({
  cleanState: [
    async ({ request }, use) => {
      await request.post("/__current-slide", {
        data: { deck: "demo", page: 1, selection: "", pointer: null },
      });
      await use(undefined);
    },
    { auto: true },
  ],
});

export { expect };
