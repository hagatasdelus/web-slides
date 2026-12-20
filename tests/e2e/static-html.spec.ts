import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

import { expect, test } from "./fixtures.ts";

const DIST = join(import.meta.dirname, "..", "..", "dist");

const htmlFiles = async (directory: string): Promise<string[]> => {
  const entries = await readdir(directory, { withFileTypes: true });
  const found = await Promise.all(
    entries.map(async (entry) => {
      const path = join(directory, entry.name);
      if (entry.isDirectory()) {
        return htmlFiles(path);
      }
      return entry.name.endsWith(".html") ? [path] : [];
    }),
  );
  return found.flat();
};

const attribute = (html: string, pattern: RegExp) => html.match(pattern)?.[1] ?? "";

test("gives every page a title and a description", async () => {
  const pages = await htmlFiles(DIST);
  expect(pages.length).toBeGreaterThan(0);

  for (const path of pages) {
    const html = await readFile(path, "utf8");
    expect(attribute(html, /<title>([^<]*)<\/title>/), path).not.toBe("");
    expect(attribute(html, /<meta name="description" content="([^"]*)"/), path).not.toBe("");
  }
});

test("links inside the deck with absolute paths and a trailing slash", async () => {
  const pages = (await htmlFiles(DIST)).filter((path) => !path.endsWith("404.html"));
  const hrefs = await Promise.all(
    pages.map(async (path) => {
      const html = await readFile(path, "utf8");
      return [...html.matchAll(/href="([^"]*)"/g)].map((match) => match[1] ?? "");
    }),
  );
  const links = [...new Set(hrefs.flat())];
  const internal = links.filter((link) => link.startsWith("/"));
  const external = links.filter((link) => !link.startsWith("/"));

  expect(internal.length).toBeGreaterThan(0);
  for (const link of internal) {
    expect(link, "internal links end with a slash").toMatch(/\/$/);
    expect(link).not.toContain("__current-slide");
    expect(link).not.toContain("/notes");
  }
  for (const link of external) {
    expect(link, "external links are absolute urls").toMatch(/^(https?:|mailto:|#)/);
  }
});
