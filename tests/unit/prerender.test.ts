import { describe, expect, test } from "vitest";

import { inlineStyles } from "../../scripts/prerender.ts";

const page =
  '<!DOCTYPE html><html><head><meta charset="utf-8"/><link rel="stylesheet" href="/static/client.css"/></head><body></body></html>';

describe("static export styles", () => {
  test("puts the stylesheet in the head", () => {
    const html = inlineStyles(page, ".slide{color:red}");

    expect(html).toContain("<style>.slide{color:red}</style></head>");
  });

  test("drops the external stylesheet", () => {
    const html = inlineStyles(page, ".slide{color:red}");

    expect(html).not.toContain('rel="stylesheet"');
  });

  test("leaves a page without a head alone", () => {
    expect(inlineStyles("<p>hi</p>", "a{}")).toBe("<p>hi</p>");
  });
});
