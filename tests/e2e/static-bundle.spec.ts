import { existsSync } from "node:fs";
import { join } from "node:path";

import { expect, test } from "./fixtures.ts";

import { startStaticServer, stopStaticServer } from "./static-server.ts";

const DIST = join(import.meta.dirname, "..", "..", "dist");

let base: string;

test.beforeAll(async () => {
  base = await startStaticServer();
});

test.afterAll(stopStaticServer);

test("does not write the live server next to the pages", () => {
  expect(existsSync(join(DIST, "index.js"))).toBe(false);
});

test("does not serve the live server", async ({ request }) => {
  const response = await request.get(`${base}/index.js`);

  expect(response.status()).toBe(404);
});
