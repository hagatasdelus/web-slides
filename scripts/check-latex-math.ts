import { existsSync, readFileSync } from "node:fs";
import { dirname, extname, join, normalize, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export type LatexMathCheckOptions = {
  root: string;
  dist?: boolean;
};

export type LatexMathReport = {
  errors: string[];
};

const REQUIRED_DEPENDENCIES = ["remark-math", "rehype-katex", "katex"];
const EXACT_VERSION = /^\d+\.\d+\.\d+$/;
const EXTERNAL_CDN = /(?:cdn\.jsdelivr|cdnjs|unpkg\.com|cdn\.bootcdn)/i;
const EXTERNAL_CSS_IMPORT = /@import\s+(?:url\(\s*)?["']?(?:https?:)?\/\//i;
const EXTERNAL_CSS_URL = /url\(\s*["']?(?:https?:)?\/\//i;
type SourceToken = {
  type: "identifier" | "string" | "punctuation" | "literal";
  value: string;
};

const REGEX_PREFIX_KEYWORDS = new Set([
  "await",
  "case",
  "delete",
  "do",
  "else",
  "if",
  "in",
  "instanceof",
  "new",
  "of",
  "return",
  "throw",
  "typeof",
  "void",
  "while",
  "with",
  "yield",
]);

function readTemplate(
  source: string,
  startIndex: number,
): { tokens: SourceToken[]; index: number } {
  const tokens: SourceToken[] = [];
  let index = startIndex + 1;
  let literal = "";
  let hasInterpolation = false;

  while (index < source.length) {
    const char = source[index] ?? "";
    if (char === "\\") {
      literal += source[index + 1] ?? "";
      index += 2;
      continue;
    }
    if (char === "`") {
      index += 1;
      if (!hasInterpolation) {
        return { tokens: [{ type: "string", value: literal }], index };
      }
      tokens.push({ type: "punctuation", value: "`" });
      return { tokens, index };
    }
    if (char === "$" && source[index + 1] === "{") {
      if (!hasInterpolation) {
        hasInterpolation = true;
        tokens.push({ type: "punctuation", value: "`" });
      }
      const expression = readTokens(source, index + 2, true);
      tokens.push(...expression.tokens);
      index = expression.index;
      continue;
    }
    literal += char;
    index += 1;
  }

  if (!hasInterpolation) {
    tokens.push({ type: "string", value: literal });
  } else {
    tokens.push({ type: "punctuation", value: "`" });
  }
  return { tokens, index };
}

function readTokens(
  source: string,
  startIndex: number,
  stopAtBrace: boolean,
): { tokens: SourceToken[]; index: number } {
  const tokens: SourceToken[] = [];
  let index = startIndex;
  let braceDepth = stopAtBrace ? 1 : 0;

  const canStartRegex = (): boolean => {
    const previous = tokens[tokens.length - 1];
    if (previous === undefined) {
      return true;
    }
    if (previous.type === "identifier") {
      return REGEX_PREFIX_KEYWORDS.has(previous.value);
    }
    if (previous.type === "punctuation") {
      return previous.value !== ")" && previous.value !== "]" && previous.value !== "}";
    }
    return false;
  };

  while (index < source.length) {
    const char = source[index] ?? "";

    if (stopAtBrace) {
      if (char === "{") {
        braceDepth += 1;
        tokens.push({ type: "punctuation", value: char });
        index += 1;
        continue;
      }
      if (char === "}") {
        braceDepth -= 1;
        index += 1;
        if (braceDepth === 0) {
          return { tokens, index };
        }
        tokens.push({ type: "punctuation", value: char });
        continue;
      }
    }
    if (/\s/.test(char)) {
      index += 1;
      continue;
    }
    if (char === "/" && source[index + 1] === "/") {
      index += 2;
      while (index < source.length && source[index] !== "\n" && source[index] !== "\r") {
        index += 1;
      }
      continue;
    }
    if (char === "/" && source[index + 1] === "*") {
      index += 2;
      while (index < source.length && !(source[index] === "*" && source[index + 1] === "/")) {
        index += 1;
      }
      index += 2;
      continue;
    }
    if (char === "/" && canStartRegex()) {
      const start = index;
      index += 1;
      let inClass = false;
      while (index < source.length) {
        const current = source[index] ?? "";
        if (current === "\\") {
          index += 2;
          continue;
        }
        if (current === "[") {
          inClass = true;
        } else if (current === "]") {
          inClass = false;
        } else if (current === "/" && !inClass) {
          index += 1;
          break;
        } else if (current === "\n" || current === "\r") {
          break;
        }
        index += 1;
      }
      while (index < source.length && /[a-z]/i.test(source[index] ?? "")) {
        index += 1;
      }
      tokens.push({ type: "literal", value: source.slice(start, index) });
      continue;
    }
    if (char === '"' || char === "'") {
      const quote = char;
      index += 1;
      let value = "";
      while (index < source.length) {
        const current = source[index] ?? "";
        if (current === "\\") {
          value += source[index + 1] ?? "";
          index += 2;
          continue;
        }
        if (current === quote) {
          index += 1;
          break;
        }
        value += current;
        index += 1;
      }
      tokens.push({ type: "string", value });
      continue;
    }
    if (char === "`") {
      const template = readTemplate(source, index);
      tokens.push(...template.tokens);
      index = template.index;
      continue;
    }
    if (/[A-Za-z_$]/.test(char)) {
      let end = index + 1;
      while (end < source.length && /[A-Za-z0-9_$]/.test(source[end] ?? "")) {
        end += 1;
      }
      tokens.push({ type: "identifier", value: source.slice(index, end) });
      index = end;
      continue;
    }
    tokens.push({ type: "punctuation", value: char });
    index += 1;
  }

  return { tokens, index };
}

function tokenizeSource(source: string): SourceToken[] {
  return readTokens(source, 0, false).tokens;
}

export function importSpecifiers(source: string): string[] {
  const tokens = tokenizeSource(source);
  const specifiers: string[] = [];

  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index];
    if (token?.type !== "identifier") {
      continue;
    }
    if (token.value === "require") {
      if (tokens[index + 1]?.value === "(" && tokens[index + 2]?.type === "string") {
        specifiers.push(tokens[index + 2]?.value ?? "");
      }
      continue;
    }
    if (token.value === "import") {
      const next = tokens[index + 1];
      if (next?.type === "string") {
        specifiers.push(next.value);
        index += 1;
        continue;
      }
      if (next?.value === "(" && tokens[index + 2]?.type === "string") {
        specifiers.push(tokens[index + 2]?.value ?? "");
        index += 2;
        continue;
      }
      for (let cursor = index + 1; cursor < tokens.length; cursor += 1) {
        const candidate = tokens[cursor];
        if (
          candidate?.type === "identifier" &&
          candidate.value === "from" &&
          tokens[cursor + 1]?.type === "string"
        ) {
          specifiers.push(tokens[cursor + 1]?.value ?? "");
          index = cursor + 1;
          break;
        }
        if (candidate?.type === "punctuation" && candidate.value === ";") {
          break;
        }
      }
      continue;
    }
    if (token.value === "export") {
      for (let cursor = index + 1; cursor < tokens.length; cursor += 1) {
        const candidate = tokens[cursor];
        if (
          candidate?.type === "identifier" &&
          candidate.value === "from" &&
          tokens[cursor + 1]?.type === "string"
        ) {
          specifiers.push(tokens[cursor + 1]?.value ?? "");
          index = cursor + 1;
          break;
        }
        if (
          candidate?.type === "punctuation" &&
          (candidate.value === ";" || candidate.value === "=")
        ) {
          break;
        }
      }
    }
  }

  return specifiers;
}

function importsKatexCss(source: string): boolean {
  return importSpecifiers(source).some((specifier) => specifier === "katex/dist/katex.min.css");
}

function importsMathRuntime(source: string): boolean {
  for (const specifier of importSpecifiers(source)) {
    const path = specifier.split("?")[0] ?? specifier;
    const packageName = path.split("/")[0];
    if (packageName !== "katex" && packageName !== "rehype-katex") {
      continue;
    }
    if (path.endsWith(".css")) {
      continue;
    }
    return true;
  }
  return false;
}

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
    for (const specifier of importSpecifiers(source)) {
      if (!specifier.startsWith("./") && !specifier.startsWith("../")) {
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

function checkDist(root: string, errors: string[]): void {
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
}

export function checkLatexMath(options: LatexMathCheckOptions): LatexMathReport {
  const { root, dist = false } = options;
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

  const katexVersion = pkg.dependencies?.katex;
  if (katexVersion !== undefined) {
    for (const path of [
      "node_modules/katex/package.json",
      "node_modules/rehype-katex/node_modules/katex/package.json",
    ]) {
      if (!existsSync(join(root, path))) {
        continue;
      }
      const installed = JSON.parse(read(path)) as { version?: string };
      if (installed.version !== katexVersion) {
        errors.push(`${path} resolves katex ${installed.version}, expected ${katexVersion}`);
      }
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
    importsKatexCss(client) ||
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
  if (!/\.katex-display\s*\{[^}]*flex:\s*none/s.test(css)) {
    errors.push("app/slide.css does not stop .katex-display from shrinking in the flex column");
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
    if (importsMathRuntime(source)) {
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

  if (dist) {
    checkDist(root, errors);
  }

  return { errors };
}

function main(): void {
  const root = fileURLToPath(new URL("..", import.meta.url));
  const dist = process.argv.includes("--dist");
  const report = checkLatexMath({ root, dist });

  if (report.errors.length > 0) {
    for (const error of report.errors) {
      console.error(`error: ${error}`);
    }
    process.exit(1);
  }

  console.log(`check-latex-math ok${dist ? " (dist)" : ""}`);
}

const entryPoint = process.argv[1] ? resolve(process.argv[1]) : "";
if (entryPoint === fileURLToPath(import.meta.url)) {
  main();
}
