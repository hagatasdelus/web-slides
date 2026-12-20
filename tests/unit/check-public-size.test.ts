import { mkdtemp, mkdir, rm, truncate, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, expect, test } from "vitest";

import {
  MAX_PUBLIC_FILE_BYTES,
  findOversizedPublicFiles,
} from "../../scripts/check-public-size.ts";

const roots: string[] = [];

async function tempRoot(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "check-public-size-"));
  roots.push(root);
  return root;
}

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

describe("findOversizedPublicFiles", () => {
  test("reports files larger than 25 MiB under public", async () => {
    const root = await tempRoot();
    await mkdir(join(root, "public", "audio"), { recursive: true });
    const oversized = join(root, "public", "audio", "large.mp3");
    await writeFile(oversized, "");
    await truncate(oversized, MAX_PUBLIC_FILE_BYTES + 1);

    const result = await findOversizedPublicFiles(root);

    expect(result).toEqual([{ path: "public/audio/large.mp3", bytes: MAX_PUBLIC_FILE_BYTES + 1 }]);
  });

  test("allows a file exactly at 25 MiB and ignores other directories", async () => {
    const root = await tempRoot();
    await mkdir(join(root, "public"), { recursive: true });
    const boundary = join(root, "public", "boundary.bin");
    await writeFile(boundary, "");
    await truncate(boundary, MAX_PUBLIC_FILE_BYTES);
    await mkdir(join(root, "dist"), { recursive: true });
    const outside = join(root, "dist", "large.bin");
    await writeFile(outside, "");
    await truncate(outside, MAX_PUBLIC_FILE_BYTES + 1);

    const result = await findOversizedPublicFiles(root);

    expect(result).toEqual([]);
  });

  test("returns empty when public does not exist", async () => {
    const root = await tempRoot();

    await expect(findOversizedPublicFiles(root)).resolves.toEqual([]);
  });
});
