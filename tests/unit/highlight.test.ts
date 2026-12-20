import { describe, expect, test } from "vitest";

import { highlightCode } from "../../app/lib/highlight.ts";

describe("highlightCode", () => {
  test("colours a known language with both themes", () => {
    const html = highlightCode("const total = 1;\n", "ts");

    expect(html).toContain('class="shiki');
    expect(html).toContain("--shiki-light");
    expect(html).toContain("--shiki-dark");
  });

  test("keeps the source text so the copy button stays exact", () => {
    const source = "const total = 1;\n";
    const html = highlightCode(source, "ts");

    expect(html?.replaceAll(/<[^>]+>/g, "")).toContain(source.trim());
  });

  test("leaves an unknown or empty language plain", () => {
    expect(highlightCode("const total = 1;\n", "nosuchlang")).toBeUndefined();
    expect(highlightCode("const total = 1;\n", "")).toBeUndefined();
  });
});

describe("javascript fences", () => {
  test("colours js and javascript as known languages", () => {
    expect(highlightCode("const total = 1;\n", "js")).toContain('class="shiki');
    expect(highlightCode("const total = 1;\n", "javascript")).toContain('class="shiki');
  });
});
