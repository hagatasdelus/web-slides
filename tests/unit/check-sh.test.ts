import { readFileSync } from "node:fs";

import { describe, expect, test } from "vitest";

const script = readFileSync(new URL("../../scripts/hooks/check.sh", import.meta.url), "utf8");

describe("the format gate in check.sh", () => {
  test("excludes slide decks by their frontmatter, not every route page", () => {
    expect(script).not.toMatch(/app\/routes\/\*\.mdx\)\s*\n\s*continue/);
    expect(script).toMatch(/frontmatter|---/);
    expect(script).toMatch(/slide:\s*\[.*true|slide: true/);
  });
});
