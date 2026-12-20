import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, test } from "vitest";

const ROOT = join(import.meta.dirname, "..", "..");
const RECORD = join(ROOT, "docs", "acceptance", "p1.md");

const rows = (markdown: string) =>
  markdown
    .split("\n")
    .filter((line) => line.startsWith("| FR-"))
    .map((line) =>
      line
        .split("|")
        .slice(1, -1)
        .map((cell) => cell.trim()),
    );

(existsSync(RECORD) ? describe : describe.skip)("P1 の受け入れ記録", () => {
  test("records every P1 item with a verdict and evidence", () => {
    const record = readFileSync(RECORD, "utf8");
    const table = rows(record);

    expect(table.map((row) => row[0])).toEqual([
      "FR-050",
      "FR-051",
      "FR-052",
      "FR-053a",
      "FR-053b",
      "FR-053c",
      "FR-054",
      "FR-055",
      "FR-056",
    ]);

    for (const [id, , verdict, evidence] of table) {
      expect(verdict, id).toMatch(/合格|保留|未実装/);
      expect(evidence, id).toContain("web/tests/");
    }
  });

  test("keeps a verdict that needs a manual check out of 合格", () => {
    const record = readFileSync(RECORD, "utf8");
    const row = rows(record).find((cells) => cells[0] === "FR-053b");

    expect(row?.[2]).toBe("保留");
    expect(row?.[3]).toContain("AT-024");
    expect(record).toContain("AT-024");
  });

  test("points every recorded test at a file that exists", () => {
    const record = readFileSync(RECORD, "utf8");

    for (const row of rows(record)) {
      const evidence = row[3] ?? "";
      for (const match of evidence.matchAll(/`(web\/[^`]+)`/g)) {
        const file = match[1] ?? "";
        const relative = file.replace(/^web\//, "");
        expect(() => readFileSync(join(ROOT, relative)), file).not.toThrow();
      }
    }
  });
});
