import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

import type { Plugin } from "vite";

import { validateRouteSources } from "./validate-routes.ts";

const ROUTES = "app/routes";

export function validateDecksPlugin(): Plugin {
  return {
    apply: "build",
    name: "validate-decks",
    async buildStart() {
      const names = (await readdir(ROUTES)).filter((name) => name.endsWith(".mdx"));
      const entries = await Promise.all(
        names.map(
          async (name) =>
            [`${ROUTES}/${name}`, await readFile(join(ROUTES, name), "utf8")] as const,
        ),
      );

      try {
        validateRouteSources(Object.fromEntries(entries));
      } catch (error) {
        this.error(error instanceof Error ? error.message : String(error));
      }
    },
  };
}
