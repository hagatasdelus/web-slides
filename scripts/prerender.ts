import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";

import type { Hono } from "hono";

import { parseDeck } from "../app/lib/parse-deck.ts";
import { slugFromFile } from "../app/lib/paths.ts";
import { parseFrontmatter } from "../app/lib/schema.ts";
import {
  MISSING_ROUTE,
  outputPath,
  staticRoutes,
  type StaticDeck,
} from "../app/lib/static-routes.ts";

type App = Hono<Record<string, unknown>>;

export async function writeStaticSite(routesDir: string, outDir: string): Promise<number> {
  const app = await loadApp(outDir);
  const routes = staticRoutes(await readDecks(routesDir));
  const styles = await readFile(join(outDir, "static", "client.css"), "utf8");
  let written = 0;

  for (const route of routes) {
    const response = await app.request(route);
    const body = await response.text();
    const status = route === MISSING_ROUTE ? 404 : response.status;

    if (status !== 200 && status !== 404) {
      throw new Error(`prerender: ${route} responded with ${status}\n${body.slice(0, 500)}`);
    }

    const file = join(outDir, outputPath(route));
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, inlineStyles(body, styles));
    written += 1;
  }

  await rm(join(outDir, "index.js"), { force: true });

  return written;
}

export const inlineStyles = (html: string, styles: string): string =>
  html
    .replace(/<link[^>]*rel="stylesheet"[^>]*>/, "")
    .replace("</head>", `<style>${styles}</style></head>`);

async function loadApp(outDir: string): Promise<App> {
  const module = (await import(pathToFileURL(join(outDir, "index.js")).href)) as { default: App };

  return module.default;
}

async function readDecks(routesDir: string): Promise<StaticDeck[]> {
  const files = (await readdir(routesDir)).filter((file) => file.endsWith(".mdx")).sort();
  const decks: StaticDeck[] = [];

  for (const file of files) {
    const source = await readFile(join(routesDir, file), "utf8");
    const slug = slugFromFile(file);
    const parsed = parseDeck(source);
    const frontmatter = parseFrontmatter(parsed.frontmatter, slug);

    if (!frontmatter.ok) {
      throw new Error(`prerender: ${file}: ${frontmatter.error}`);
    }

    if (frontmatter.frontmatter.slide && slug !== "index") {
      decks.push({ slug, total: parsed.pages.length });
    }
  }

  return decks;
}

if (import.meta.main) {
  const written = await writeStaticSite("app/routes", "dist");
  console.log(`prerendered ${written} pages into dist/`);
}
