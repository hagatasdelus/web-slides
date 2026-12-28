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
import { splitPages, type RawPage } from "./split-pages.ts";
import { xPostSourceWithLineMap, xPostStatusId, X_POST_COMPONENT } from "./x-post.ts";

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
  const { source, lineMap } = xPostSourceWithLineMap(rawSource);

  return { source, lineMap, tree: processor.parse(source) };
};

const frontmatterOfTree = (tree: ReturnType<typeof parseTree>["tree"]): unknown => {
  const frontmatterNode = tree.children.find((node) => node.type === "yaml");

  return frontmatterNode === undefined
    ? undefined
    : parseYaml(frontmatterNode.value.replace(/\r\n?/g, "\n"));
};

export function frontmatterOf(rawSource: string): unknown {
  return frontmatterOfTree(parseTree(rawSource).tree);
}

const isSlideDeck = (frontmatter: unknown): boolean =>
  typeof frontmatter === "object" &&
  frontmatter !== null &&
  (frontmatter as { slide?: unknown }).slide === true;

const splitLines = (text: string): string[] => text.split(/\r\n|\r|\n/);
const SLIDE_BOUNDARY = /^\s*(?:(?:\*\s*){3,}|(?:-\s*){3,}|(?:_\s*){3,})$/;
const isNotesDirectiveLine = (line: string): boolean =>
  line.replace(/^ {0,3}/, "").startsWith(SPEAKER_NOTES_DIRECTIVE);
const isClosedDisplayMath = (sourceSlice: string): boolean => {
  const lines = splitLines(sourceSlice);
  return lines.length >= 2 && lines[lines.length - 1]?.trim() === "$$";
};

function collectMathNodes(nodes: unknown[], sink: Set<object>): void {
  for (const value of nodes) {
    if (typeof value !== "object" || value === null) {
      continue;
    }
    const node = value as { type?: string; children?: unknown };
    if (node.type === "math" || node.type === "inlineMath") {
      sink.add(value);
    }
    if (Array.isArray(node.children)) {
      collectMathNodes(node.children, sink);
    }
  }
}

function assertMathDoesNotCrossBoundaries(
  tree: ReturnType<typeof parseTree>["tree"],
  source: string,
  lineMap: number[],
  pages: RawPage[],
): void {
  const audienceMath = new Set<object>();
  for (const page of pages) {
    collectMathNodes(page.content, audienceMath);
  }

  visit(tree, (node) => {
    if (node.type !== "math" && node.type !== "inlineMath") {
      return;
    }
    const start = node.position?.start.offset;
    const end = node.position?.end.offset;
    if (start === undefined || end === undefined) {
      return;
    }
    const slice = source.slice(start, end);
    const lines = splitLines(slice);
    const transformedLine = splitLines(source.slice(0, start)).length;
    const line = lineMap[transformedLine - 1] ?? transformedLine;

    if (audienceMath.has(node) && lines.some(isNotesDirectiveLine)) {
      throw new DeckParseError(
        `line ${line}: close the math block before ${SPEAKER_NOTES_DIRECTIVE}`,
      );
    }
    if (
      node.type === "math" &&
      !isClosedDisplayMath(slice) &&
      lines.some((candidate) => SLIDE_BOUNDARY.test(candidate))
    ) {
      throw new DeckParseError(`line ${line}: close the math block before a slide boundary`);
    }
  });
}

export function parseDeck(rawSource: string): ParsedDeck {
  const { source, lineMap, tree } = parseTree(rawSource);
  const frontmatter = frontmatterOfTree(tree);
  const body = tree.children.filter((node) => node.type !== "yaml");
  const rawPages = splitPages(body, source);

  if (isSlideDeck(frontmatter)) {
    assertMathDoesNotCrossBoundaries(tree, source, lineMap, rawPages);
  }

  const pages = rawPages.map((raw) => {
    const parsed = parseMarkerLines(raw.markerLines);
    if (!parsed.ok) {
      throw new DeckParseError(`page ${raw.page}: ${parsed.error}`);
    }
    const layout = parsed.marker.layout;
    if ((layout === "left" || layout === "right") && !raw.content.some(isAsideNode)) {
      const iframeNote = layout === "right" ? " (or an iframe)" : "";
      throw new DeckParseError(
        `page ${raw.page}: ::${layout}:: requires an image or an embedded post${iframeNote} on the page`,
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

  return { frontmatter, pages };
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
