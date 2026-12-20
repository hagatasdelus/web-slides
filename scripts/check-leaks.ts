import { execFileSync } from "node:child_process";
import { existsSync, lstatSync, readFileSync } from "node:fs";
import { isAbsolute, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export type LeakGuardOptions = {
  root: string;
  patternsFile?: string;
};

export type LeakGuardReport = {
  checkedFiles: number;
  patternCount: number;
  errors: string[];
};

function git(root: string, args: string[]): string {
  return execFileSync("git", ["-C", root, ...args], {
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
}

export function loadPatterns(path: string): string[] {
  if (!existsSync(path)) {
    return [];
  }

  const patterns = readFileSync(path, "utf8")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line !== "" && !line.startsWith("#"));

  return [...new Set(patterns)];
}

export function checkLeaks(options: LeakGuardOptions): LeakGuardReport {
  const { root } = options;
  const errors = new Set<string>();

  const indexEntries = git(root, ["ls-files", "-s", "-z"]).split("\0").filter(Boolean);
  for (const entry of indexEntries) {
    const tab = entry.indexOf("\t");
    if (tab === -1) {
      continue;
    }
    const mode = entry.slice(0, tab).split(" ")[0];
    const path = entry.slice(tab + 1);
    if (mode === "120000") {
      errors.add(`tracked symlink (mode 120000): ${path}`);
    }
  }

  const envPatterns = process.env.LEAK_GUARD_PATTERNS_FILE;
  const patternsPath =
    options.patternsFile ??
    (envPatterns
      ? isAbsolute(envPatterns)
        ? envPatterns
        : resolve(envPatterns)
      : join(root, ".leak-guard-patterns"));
  const patterns = loadPatterns(patternsPath).map((pattern) => ({
    source: pattern.toLowerCase(),
  }));

  const candidates = [
    ...new Set(
      git(root, ["ls-files", "-z", "--cached", "--others", "--exclude-standard"])
        .split("\0")
        .filter(Boolean),
    ),
  ];

  let checkedFiles = 0;
  for (const path of candidates) {
    const absolute = join(root, path);
    let stats;
    try {
      stats = lstatSync(absolute);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") {
        continue;
      }
      throw error;
    }

    if (stats.isSymbolicLink()) {
      errors.add(`symlink: ${path}`);
      continue;
    }
    if (!stats.isFile()) {
      continue;
    }

    checkedFiles += 1;
    if (patterns.length === 0) {
      continue;
    }

    const buffer = readFileSync(absolute);
    if (buffer.includes(0)) {
      continue;
    }

    const text = buffer.toString("utf8");
    const lower = text.toLowerCase();
    for (const [index, pattern] of patterns.entries()) {
      if (lower.includes(pattern.source)) {
        const line = lower.slice(0, lower.indexOf(pattern.source)).split(/\r?\n/).length;
        errors.add(`forbidden term #${index + 1} in ${path}:${line}`);
      }
    }
  }

  return {
    checkedFiles,
    patternCount: patterns.length,
    errors: [...errors].sort(),
  };
}

function main(): void {
  const root = fileURLToPath(new URL("..", import.meta.url));
  const report = checkLeaks({ root });

  if (report.errors.length > 0) {
    for (const error of report.errors) {
      console.error(`error: ${error}`);
    }
    process.exit(1);
  }

  const suffix = report.patternCount === 0 ? " (no local pattern file; symlink check only)" : "";
  console.log(
    `check-leaks ok: ${report.checkedFiles} file(s), ${report.patternCount} forbidden pattern(s)${suffix}`,
  );
}

const entryPoint = process.argv[1] ? resolve(process.argv[1]) : "";
if (entryPoint === fileURLToPath(import.meta.url)) {
  main();
}
