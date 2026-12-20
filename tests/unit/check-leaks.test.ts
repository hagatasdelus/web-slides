import { execFileSync } from "node:child_process";
import { mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, expect, test } from "vitest";

import { checkLeaks } from "../../scripts/check-leaks.ts";

const roots: string[] = [];

async function tempRepo(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "check-leaks-"));
  roots.push(root);
  execFileSync("git", ["-C", root, "init", "-q"]);
  await writeFile(join(root, ".gitignore"), [".leak-guard-patterns", "ignored.txt", ""].join("\n"));
  await writeFile(join(root, ".leak-guard-patterns"), ["secret-deck", "private-person"].join("\n"));
  return root;
}

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

describe("checkLeaks", () => {
  test("detects tracked symlinks by git mode", async () => {
    const root = await tempRepo();
    await writeFile(join(root, "target.txt"), "safe");
    await symlink("target.txt", join(root, "link.txt"));
    execFileSync("git", ["-C", root, "add", ".gitignore", "target.txt", "link.txt"]);

    const report = checkLeaks({ root });

    expect(report.errors).toContain("tracked symlink (mode 120000): link.txt");
  });

  test("detects forbidden terms without printing them", async () => {
    const root = await tempRepo();
    await writeFile(join(root, "deck.mdx"), "author: private-person\n");

    const report = checkLeaks({ root });

    expect(report.errors).toHaveLength(1);
    expect(report.errors[0]).toContain("forbidden term #2 in deck.mdx:1");
    expect(report.errors[0]).not.toContain("private-person");
  });

  test("scans ignored files only for symlinks and scans untracked candidates for content", async () => {
    const root = await tempRepo();
    await writeFile(join(root, "ignored.txt"), "secret-deck");
    await writeFile(join(root, "untracked.txt"), "mentions secret-deck");

    const report = checkLeaks({ root });

    expect(report.errors).toEqual(["forbidden term #1 in untracked.txt:1"]);
  });

  test("uses a patterns file from outside the repository when given", async () => {
    const root = await tempRepo();
    const patterns = join(root, "ignored.txt");
    await writeFile(patterns, "external-only\n");
    await writeFile(join(root, "page.txt"), "has external-only here");

    const report = checkLeaks({ root, patternsFile: patterns });

    expect(report.errors).toEqual(["forbidden term #1 in page.txt:1"]);
  });
});
