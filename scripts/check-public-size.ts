import { readdir, stat } from "node:fs/promises";
import { join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const MAX_PUBLIC_FILE_BYTES = 25 * 1024 * 1024;

export type OversizedFile = {
  path: string;
  bytes: number;
};

export async function findOversizedPublicFiles(
  root: string,
  maxBytes = MAX_PUBLIC_FILE_BYTES,
): Promise<OversizedFile[]> {
  const oversized: OversizedFile[] = [];

  async function walk(directory: string): Promise<void> {
    let entries;
    try {
      entries = await readdir(directory, { withFileTypes: true });
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") {
        return;
      }
      throw error;
    }

    for (const entry of entries) {
      const path = join(directory, entry.name);
      if (entry.isDirectory()) {
        await walk(path);
        continue;
      }

      let stats;
      try {
        stats = await stat(path);
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === "ENOENT") {
          continue;
        }
        throw error;
      }
      if (!stats.isFile()) {
        continue;
      }
      if (stats.size > maxBytes) {
        oversized.push({ path: relative(root, path), bytes: stats.size });
      }
    }
  }

  await walk(join(root, "public"));
  return oversized.sort((a, b) => a.path.localeCompare(b.path));
}

async function main(): Promise<void> {
  const root = fileURLToPath(new URL("..", import.meta.url));
  const oversized = await findOversizedPublicFiles(root);

  if (oversized.length > 0) {
    for (const file of oversized) {
      const mib = (file.bytes / (1024 * 1024)).toFixed(2);
      console.error(`error: ${file.path} is ${mib} MiB (limit: 25 MiB)`);
    }
    process.exit(1);
  }

  console.log("check-public-size ok: no file under public/ exceeds 25 MiB");
}

const entryPoint = process.argv[1] ? resolve(process.argv[1]) : "";
if (entryPoint === fileURLToPath(import.meta.url)) {
  await main();
}
