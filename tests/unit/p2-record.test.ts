import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, test } from "vitest";

const RECORD = join(import.meta.dirname, "..", "..", "docs", "p2-decisions.md");

const headings = ["ホスティング", "キャッシュ", "認証", "失敗時"] as const;

(existsSync(RECORD) ? describe : describe.skip)("P2 の判断材料", () => {
  const record = existsSync(RECORD) ? readFileSync(RECORD, "utf8") : "";

  test("covers every P2 requirement", () => {
    for (const id of ["FR-060", "FR-061", "FR-062", "FR-063", "FR-064", "FR-065"]) {
      expect(record, id).toContain(id);
    }
  });

  test("decides each axis the requirement names", () => {
    for (const heading of headings) {
      const mentions = [...record.matchAll(new RegExp(`\\\\*\\\\*${heading}\\\\*\\\\*`, "g"))];
      expect(mentions.length, heading).toBeGreaterThanOrEqual(2);
    }
  });

  test("keeps P2 unimplemented", () => {
    expect(record).toContain("実装せず");
  });
});
