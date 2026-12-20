import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, test } from "vitest";

const webRoot = join(import.meta.dirname, "..", "..");
const docPath = join(webRoot, "docs", "architecture.md");
const doc = existsSync(docPath) ? readFileSync(docPath, "utf8") : "";

const treeBlock = /```text\n(web\/[\s\S]*?)```/.exec(doc)?.[1] ?? "";
const entries = treeBlock
  .split("\n")
  .map((line) => /^[├└]── (\S+)/.exec(line)?.[1])
  .filter((name) => name !== undefined);
const listed = entries.map((name) => name.replace(/\/$/, ""));
const nested = [...treeBlock.matchAll(/[│├└]── (\S+)/g)].map((match) =>
  match[1]?.replace(/\/$/, ""),
);

(existsSync(docPath) ? describe : describe.skip)("the layout in docs/architecture.md", () => {
  test("lists entries that exist", () => {
    for (const name of listed) {
      expect(readdirSync(webRoot), name).toContain(name);
    }
  });

  test("lists every source directory of the app", () => {
    const app = readdirSync(join(webRoot, "app"), { withFileTypes: true });
    const directories = app.filter((entry) => entry.isDirectory()).map((entry) => entry.name);

    for (const directory of directories) {
      expect(nested, directory).toContain(directory);
    }
  });
});
