import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { validateRouteSources } from "../app/lib/validate-routes.ts";

const routesDir = fileURLToPath(new URL("../app/routes", import.meta.url));
const names = (await readdir(routesDir)).filter((name) => name.endsWith(".mdx")).sort();

const sources: Record<string, string> = {};
for (const name of names) {
  const file = `app/routes/${name}`;
  sources[file] = await readFile(join(routesDir, name), "utf8");
}

try {
  validateRouteSources(sources);
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
}

console.log(`check-content ok: ${Object.keys(sources).length} route(s)`);
