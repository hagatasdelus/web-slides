import { describe, expect, test } from "vitest";

import { createApp } from "../../app/server.tsx";
import type { DeckRegistry } from "../../app/lib/decks.ts";

const message = "app/routes/broken.mdx: title: Invalid input: expected string, received number";

const registry: DeckRegistry = {
  decks: [
    {
      slug: "ok",
      frontmatter: {
        title: "正常",
        description: "",
        slide: true,
        theme: "dark",
        telop: false,
      },
      slides: [{ page: 1, layout: "title", notes: "" }],
      Content: () => undefined,
    },
  ],
  pages: [],
  errors: new Map([["broken", message]]),
};

const app = createApp(registry, false);

describe("a deck that failed validation", () => {
  test("answers 500 with the file and the key", async () => {
    const response = await app.request("/broken/1");
    const body = await response.text();

    expect(response.status).toBe(500);
    expect(body).toContain("app/routes/broken.mdx");
    expect(body).toContain("title: Invalid input: expected string");
  });

  test("answers 500 on the notes screen too", async () => {
    const response = await app.request("/broken/notes/1");

    expect(response.status).toBe(500);
  });

  test("does not stop the other decks from serving", async () => {
    const response = await app.request("/ok/1");

    expect(response.status).toBe(200);
    expect(await response.text()).toContain("正常");
  });

  test("does not leak the failing deck into the deck list", async () => {
    const body = await (await app.request("/")).text();

    expect(body).toContain("正常");
    expect(body).not.toContain("/broken/");
  });
});
