import remarkFrontmatter from "remark-frontmatter";
import remarkMath from "remark-math";
import remarkMdx from "remark-mdx";
import remarkParse from "remark-parse";
import { unified } from "unified";
import { visit } from "unist-util-visit";
import { parse as parseYaml } from "yaml";

import { isAsideNode } from "./figure.ts";
import { parseMarkerLines, SPEAKER_NOTES_DIRECTIVE, type SlideMarker } from "./marker.ts";
import type { SlideMeta } from "./slide-meta.ts";
import { splitPages } from "./split-pages.ts";
import { xPostSource, xPostStatusId, X_POST_COMPONENT } from "./x-post.ts";

export type DeckPage = {
  page: number;
  marker: SlideMarker;
  content: ReturnType<typeof splitPages>[number]["content"];
  notes: string;
};

export type ParsedDeck = {
  frontmatter: unknown;
  pages: DeckPage[];
};

export class DeckParseError extends Error {}

const processor = unified()
  .use(remarkParse)
  .use(remarkMath)
  .use(remarkFrontmatter, ["yaml"])
  .use(remarkMdx);

const parseTree = (rawSource: string) => {
  const source = xPostSource(rawSource);

  return { source, tree: processor.parse(source) };
};

export function frontmatterOf(rawSource: string): unknown {
  const { tree } = parseTree(rawSource);
  const frontmatterNode = tree.children.find((node) => node.type === "yaml");

  return frontmatterNode === undefined ? undefined : parseYaml(frontmatterNode.value);
}

const SLIDE_BOUNDARY = /^\s*(?:(?:\*\s*){3,}|(?:-\s*){3,}|(?:_\s*){3,})$/;

function assertMathDoesNotCrossBoundaries(
  tree: ReturnType<typeof parseTree>["tree"],
  source: string,
): void {
  visit(tree, (node) => {
    if (node.type !== "math" && node.type !== "inlineMath") {
      return;
    }
    const start = node.position?.start.offset;
    const end = node.position?.end.offset;
    if (start === undefined || end === undefined) {
      return;
    }
    const lines = source.slice(start, end).split(/\r?\n/);
    const crosses = lines.some(
      (line) => SLIDE_BOUNDARY.test(line) || line.startsWith(SPEAKER_NOTES_DIRECTIVE),
    );
    if (!crosses) {
      return;
    }
    const line = source.slice(0, start).split(/\r?\n/).length;
    throw new DeckParseError(
      `line ${line}: close the math block before a slide boundary or ${SPEAKER_NOTES_DIRECTIVE}`,
    );
  });
}

export function parseDeck(rawSource: string): ParsedDeck {
  const { source, tree } = parseTree(rawSource);
  assertMathDoesNotCrossBoundaries(tree, source);
  const body = tree.children.filter((node) => node.type !== "yaml");

  const pages = splitPages(body, source).map((raw) => {
    const parsed = parseMarkerLines(raw.markerLines);
    if (!parsed.ok) {
      throw new DeckParseError(`page ${raw.page}: ${parsed.error}`);
    }
    if (parsed.marker.layout === "right" && !raw.content.some(isAsideNode)) {
      throw new DeckParseError(
        `page ${raw.page}: ::right:: requires an image or an embedded post on the page`,
      );
    }
    for (const post of collectPosts(raw.content)) {
      const attributes = (post as { attributes?: { name?: string; value?: unknown }[] }).attributes;
      const url = attributes?.find((attribute) => attribute.name === "url")?.value;
      if (typeof url === "string" && xPostStatusId(url) !== undefined) {
        continue;
      }

      throw new DeckParseError(
        `page ${raw.page}: <${X_POST_COMPONENT}> needs a url with /status/<id>, found ${describeUrl(url)}`,
      );
    }
    return { page: raw.page, marker: parsed.marker, content: raw.content, notes: raw.notes };
  });

  return { frontmatter: frontmatterOf(rawSource), pages };
}

const describeUrl = (url: unknown): string => (url === undefined ? "no url" : String(url));

type AnyNode = { type?: string; name?: string | null; children?: unknown };

const collectPosts = (nodes: unknown[]): AnyNode[] => {
  const found: AnyNode[] = [];
  const walk = (node: AnyNode): void => {
    if (
      (node.type === "mdxJsxFlowElement" || node.type === "mdxJsxTextElement") &&
      node.name === X_POST_COMPONENT
    ) {
      found.push(node);
    }
    if (Array.isArray(node.children)) {
      for (const child of node.children as AnyNode[]) {
        walk(child);
      }
    }
  };
  for (const node of nodes) {
    walk(node as AnyNode);
  }
  return found;
};

export const slideMetaOf = (pages: DeckPage[]): SlideMeta[] =>
  pages.map(({ page, marker, notes }) => ({ page, layout: marker.layout, ...marker.style, notes }));
