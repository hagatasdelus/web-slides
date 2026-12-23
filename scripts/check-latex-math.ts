import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, extname, join, normalize, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export type LatexMathCheckOptions = {
  root: string;
  dist?: boolean;
  staticSite?: boolean;
};

export type LatexMathReport = {
  errors: string[];
};

const REQUIRED_DEPENDENCIES = ["remark-math", "rehype-katex", "katex"];
const EXACT_VERSION = /^\d+\.\d+\.\d+$/;
const EXTERNAL_CDN = /(?:cdn\.jsdelivr|cdnjs|unpkg\.com|cdn\.bootcdn)/i;
const EXTERNAL_CSS_IMPORT = /@import\s+(?:url\(\s*)?["']?(?:https?:)?\/\//i;
const EXTERNAL_CSS_URL = /url\(\s*["']?(?:https?:)?\/\//i;
const KATEX_IMPORT =
  /(?<![@\w])(?:from\s+|import\s*\(?\s*|require\s*\(\s*)["'](?:katex|rehype-katex)(?:\/[^"']*)?["']/;

function clientSourceFiles(root: string): string[] {
  const seen = new Set<string>();
  const queue = ["app/client.ts"];
  const extensions = [".mjs", ".js", ".mts", ".ts", ".jsx", ".tsx", ".json"];

  while (queue.length > 0) {
    const path = queue.pop();
    if (path === undefined || seen.has(path)) {
      continue;
    }
    const absolute = join(root, path);
    if (!existsSync(absolute)) {
      continue;
    }
    seen.add(path);
    if (!/\.(?:[cm]?[jt]sx?)$/.test(path)) {
      continue;
    }

    const source = readFileSync(absolute, "utf8");
    for (const match of source.matchAll(
      /(?:from\s+|import\s*\(?\s*|require\s*\(\s*)["'](\.\.?\/[^"']+)["']/g,
    )) {
      const specifier = match[1];
      if (specifier === undefined) {
        continue;
      }
      const base = normalize(join(dirname(path), specifier));
      const candidates = extname(base)
        ? [base]
        : extensions.flatMap((extension) => [
            `${base}${extension}`,
            join(base, `index${extension}`),
          ]);
      const resolved = candidates.find((candidate) => existsSync(join(root, candidate)));
      if (resolved !== undefined) {
        queue.push(resolved);
      }
    }
  }

  return [...seen];
}

function htmlFiles(directory: string): string[] {
  if (!existsSync(directory)) {
    return [];
  }

  return readdirSync(directory).flatMap((entry) => {
    const path = join(directory, entry);
    if (statSync(path).isDirectory()) {
      return htmlFiles(path);
    }
    return entry.endsWith(".html") ? [path] : [];
  });
}

function checkDist(root: string, errors: string[], staticSite: boolean): void {
  const cssPath = join(root, "dist", "static", "client.css");
  if (!existsSync(cssPath)) {
    errors.push("dist/static/client.css is missing");
  } else {
    const css = readFileSync(cssPath, "utf8");
    if (!css.includes("@font-face") || !css.includes("KaTeX_Main")) {
      errors.push("dist/static/client.css does not include the KaTeX font faces");
    }
    if (EXTERNAL_CSS_IMPORT.test(css) || EXTERNAL_CSS_URL.test(css)) {
      errors.push("dist/static/client.css loads assets from an external origin");
    }

    const urls = [...css.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)]
      .map((match) => match[1])
      .filter((url): url is string => url !== undefined && !url.startsWith("data:"));
    if (!urls.some((url) => /\.woff2($|\?)/.test(url))) {
      errors.push("dist/static/client.css does not reference any local woff2 font");
    }
    for (const url of urls) {
      if (/^https?:/i.test(url)) {
        continue;
      }
      const asset = url.startsWith("/")
        ? join(root, "dist", url.slice(1))
        : join(root, "dist", "static", url);
      if (!existsSync(asset)) {
        errors.push(`dist/static/client.css references a missing asset: ${url}`);
      }
    }
  }

  const jsPath = join(root, "dist", "static", "client.js");
  if (!existsSync(jsPath)) {
    errors.push("dist/static/client.js is missing");
  } else if (/\bkatex\b/i.test(readFileSync(jsPath, "utf8"))) {
    errors.push("dist/static/client.js includes KaTeX; math must render on the server");
  }

  if (staticSite) {
    const pages = htmlFiles(join(root, "dist")).map((path) => readFileSync(path, "utf8"));
    const katexCount = pages.reduce(
      (total, html) => total + (html.match(/class="katex"/g)?.length ?? 0),
      0,
    );
    const displayCount = pages.reduce(
      (total, html) => total + (html.match(/class="katex-display"/g)?.length ?? 0),
      0,
    );
    if (katexCount <= displayCount) {
      errors.push("static output has no rendered inline math");
    }
    if (displayCount === 0) {
      errors.push("static output has no rendered display math");
    }
  }
}

export function checkLatexMath(options: LatexMathCheckOptions): LatexMathReport {
  const { root, dist = false, staticSite = false } = options;
  const read = (path: string) => readFileSync(join(root, path), "utf8");
  const errors: string[] = [];

  const pkg = JSON.parse(read("package.json")) as {
    dependencies?: Record<string, string>;
  };
  for (const name of REQUIRED_DEPENDENCIES) {
    const version = pkg.dependencies?.[name];
    if (version === undefined) {
      errors.push(`${name} is not a dependency in package.json`);
    } else if (!EXACT_VERSION.test(version)) {
      errors.push(`${name} version is not exact (${version})`);
    }
  }

  const vite = read("vite.config.ts");
  if (!/from\s+"remark-math"/.test(vite) || !/remarkPlugins:\s*\[[^\]]*remarkMath/.test(vite)) {
    errors.push("vite.config.ts does not register remark-math in remarkPlugins");
  }
  if (!/from\s+"rehype-katex"/.test(vite) || !/rehypePlugins:\s*\[[^\]]*rehypeKatex/.test(vite)) {
    errors.push("vite.config.ts does not register rehype-katex in rehypePlugins");
  }

  const client = read("app/client.ts");
  const shell = read("app/components/shell.tsx");
  const css = read("app/slide.css");
  const katexCssLoaded =
    /@import\s+["']katex\/dist\/katex\.min\.css["']/.test(css) ||
    /from\s+["']katex\/dist\/katex\.min\.css["']/.test(client) ||
    /katex\/dist\/katex\.min\.css/.test(shell);
  if (!katexCssLoaded) {
    errors.push(
      "KaTeX CSS is not loaded from app/slide.css, app/client.ts, or app/components/shell.tsx",
    );
  }

  if (!/\.katex\s*\{[^}]*font-size:\s*[\d.]+em/s.test(css)) {
    errors.push("app/slide.css does not size .katex relative to the body font with em");
  }
  if (!/\.katex-display\s*\{[^}]*text-align:\s*center/s.test(css)) {
    errors.push("app/slide.css does not center .katex-display");
  }

  for (const [path, source] of [
    ["app/client.ts", client],
    ["app/components/shell.tsx", shell],
    ["app/slide.css", css],
    ["vite.config.ts", vite],
  ] as const) {
    if (
      EXTERNAL_CDN.test(source) ||
      EXTERNAL_CSS_IMPORT.test(source) ||
      EXTERNAL_CSS_URL.test(source)
    ) {
      errors.push(`${path} loads math assets from an external CDN`);
    }
  }

  for (const path of clientSourceFiles(root)) {
    const source = read(path);
    if (KATEX_IMPORT.test(source)) {
      errors.push(`${path} imports the math renderer into the client bundle`);
    }
  }

  const notes = read("app/lib/notes.ts");
  if (
    !/from\s+"remark-math"/.test(notes) ||
    !/from\s+"rehype-katex"/.test(notes) ||
    !/\.use\(remarkMath\)/.test(notes) ||
    !/\.use\(rehypeKatex/.test(notes)
  ) {
    errors.push("speaker notes pipeline does not render math");
  }

  const parseDeck = read("app/lib/parse-deck.ts");
  const mathBeforeMdx =
    parseDeck.indexOf(".use(remarkMath)") !== -1 &&
    parseDeck.indexOf(".use(remarkMath)") < parseDeck.indexOf(".use(remarkMdx)");
  if (!/from\s+"remark-math"/.test(parseDeck) || !mathBeforeMdx) {
    errors.push("app/lib/parse-deck.ts does not run remark-math before remark-mdx");
  }

  if (dist || staticSite) {
    checkDist(root, errors, staticSite);
  }

  return { errors };
}

function main(): void {
  const root = fileURLToPath(new URL("..", import.meta.url));
  const staticSite = process.argv.includes("--static");
  const dist = staticSite || process.argv.includes("--dist");
  const report = checkLatexMath({ root, dist, staticSite });

  if (report.errors.length > 0) {
    for (const error of report.errors) {
      console.error(`error: ${error}`);
    }
    process.exit(1);
  }

  console.log(`check-latex-math ok${staticSite ? " (static)" : dist ? " (dist)" : ""}`);
}

const entryPoint = process.argv[1] ? resolve(process.argv[1]) : "";
if (entryPoint === fileURLToPath(import.meta.url)) {
  main();
}
