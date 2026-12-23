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

const createMathFenceProtection = () => {
  const saved = new WeakMap<HastNode, unknown[]>();
  const visitCode = (tree: HastNode, action: (node: HastNode) => void): void => {
    const walk = (node: HastNode): void => {
      if (node.type === "element" && node.tagName === "code" && node.properties !== undefined) {
        action(node);
      }
      for (const child of node.children ?? []) {
        walk(child);
      }
    };
    walk(tree);
  };

  return {
    protect: () => (tree: HastNode) => {
      visitCode(tree, (node) => {
        const classes = node.properties?.className;
        if (
          Array.isArray(classes) &&
          classes.includes("language-math") &&
          !classes.includes("math-display") &&
          !classes.includes("math-inline")
        ) {
          saved.set(node, classes);
          node.properties = {
            ...node.properties,
            className: classes.filter((name) => name !== "language-math"),
          };
        }
      });
    },
    restore: () => (tree: HastNode) => {
      visitCode(tree, (node) => {
        const classes = saved.get(node);
        if (classes !== undefined) {
          node.properties = { ...node.properties, className: classes };
          saved.delete(node);
        }
      });
    },
  };
};

const mathFences = createMathFenceProtection();

const processor = unified()
  .use(remarkParse)
  .use(remarkMath)
  .use(remarkRehype)
  .use(mathFences.protect)
  .use(rehypeKatex, { output: "htmlAndMathml", trust: false })
  .use(mathFences.restore)
  .use(sanitizeUrls)
  .use(rehypeStringify);

export function renderNotes(markdown: string): string {
  if (markdown.trim() === "") {
    return "";
  }
  return String(processor.processSync(markdown));
}
