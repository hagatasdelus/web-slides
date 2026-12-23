import rehypeKatex from "rehype-katex";
import rehypeStringify from "rehype-stringify";
import remarkMath from "remark-math";
import remarkParse from "remark-parse";
import remarkRehype from "remark-rehype";
import { unified } from "unified";

const ALLOWED_SCHEMES = new Set(["http", "https", "mailto", "tel"]);

const isSafeUrl = (value: string): boolean => {
  let start = 0;
  while (start < value.length && (value.charCodeAt(start) ?? 0) <= 0x20) {
    start += 1;
  }
  const cleaned = value.slice(start).replaceAll("\t", "").replaceAll("\n", "").replaceAll("\r", "");
  const scheme = /^([a-zA-Z][a-zA-Z0-9+.-]*):/.exec(cleaned)?.[1];
  return scheme === undefined || ALLOWED_SCHEMES.has(scheme.toLowerCase());
};

type HastNode = {
  type: string;
  tagName?: string;
  properties?: Record<string, unknown>;
  children?: HastNode[];
};

const sanitizeUrls = () => (tree: HastNode) => {
  const walk = (node: HastNode): void => {
    if (node.type === "element" && node.properties !== undefined) {
      for (const key of ["href", "src"]) {
        const value = node.properties[key];
        if (typeof value === "string" && !isSafeUrl(value)) {
          delete node.properties[key];
        }
      }
    }
    for (const child of node.children ?? []) {
      walk(child);
    }
  };
  walk(tree);
};

const MATH_FENCE_CLASS = "language-math-fence";

const renameMathFenceClass = (from: string, to: string) => () => (tree: HastNode) => {
  const walk = (node: HastNode): void => {
    if (node.type === "element" && node.tagName === "code" && node.properties !== undefined) {
      const classes = node.properties.className;
      if (
        Array.isArray(classes) &&
        classes.includes(from) &&
        !classes.includes("math-display") &&
        !classes.includes("math-inline")
      ) {
        node.properties.className = classes.map((name) => (name === from ? to : name));
      }
    }
    for (const child of node.children ?? []) {
      walk(child);
    }
  };
  walk(tree);
};

const processor = unified()
  .use(remarkParse)
  .use(remarkMath)
  .use(remarkRehype)
  .use(renameMathFenceClass("language-math", MATH_FENCE_CLASS))
  .use(rehypeKatex, { output: "htmlAndMathml", trust: false })
  .use(renameMathFenceClass(MATH_FENCE_CLASS, "language-math"))
  .use(sanitizeUrls)
  .use(rehypeStringify);

export function renderNotes(markdown: string): string {
  if (markdown.trim() === "") {
    return "";
  }
  return String(processor.processSync(markdown));
}
