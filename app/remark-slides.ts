import type { Root, RootContent } from "mdast";
import type { MdxJsxFlowElement } from "mdast-util-mdx-jsx";
import { parse as parseEstree } from "acorn";
import type { Plugin } from "unified";
import { parse as parseYaml } from "yaml";

import { takeAside } from "./lib/figure.ts";
import { parseMarkerLines } from "./lib/marker.ts";
import { splitPages } from "./lib/split-pages.ts";

export const SLIDE_COMPONENT = "Slide";
export const ASIDE_CLASS = "slide-aside";
export const MAIN_CLASS = "slide-main";
export const SOURCE_EXPORT = "__slideSource";

export const remarkSlides: Plugin<[], Root> = () => (tree, file) => {
  const source = String(file.value ?? "");
  const frontmatter = tree.children.find((node) => node.type === "yaml");
  const body = tree.children.filter((node) => node.type !== "yaml");

  const hoisted: RootContent[] = [];

  const pages =
    frontmatter !== undefined && isSlideDeck(frontmatter.value)
      ? splitPages(body, source).map((page): RootContent => {
          const marker = parseMarkerLines(page.markerLines);
          const cleaned = extractEsm(page.content, hoisted);
          const layout = marker.ok ? marker.marker.layout : undefined;
          const content =
            layout === "left" || layout === "right"
              ? withAside(cleaned, layout === "left")
              : cleaned;

          return jsxFlowElement(SLIDE_COMPONENT, [attribute("page", String(page.page))], content);
        })
      : extractEsm(body, hoisted);

  tree.children = [
    exportNode(`${SOURCE_EXPORT} = ${JSON.stringify(source)}`),
    ...hoisted,
    ...pages,
  ];
};

function extractEsm(nodes: RootContent[], sink: RootContent[]): RootContent[] {
  const kept: RootContent[] = [];

  for (const node of nodes) {
    if (node.type === "mdxjsEsm") {
      sink.push(node);
      continue;
    }

    const holder = node as { children?: unknown };
    if (Array.isArray(holder.children)) {
      holder.children = extractEsm(holder.children as RootContent[], sink);
    }
    kept.push(node);
  }

  return kept;
}

function isSlideDeck(frontmatter: string): boolean {
  const data: unknown = parseYaml(frontmatter);
  return typeof data === "object" && data !== null && (data as { slide?: unknown }).slide === true;
}

type MdxJsxChildren = MdxJsxFlowElement["children"];
type MdxJsxAttributeNode = NonNullable<MdxJsxFlowElement["attributes"]>[number];

const attribute = (name: string, value: string): MdxJsxAttributeNode => ({
  type: "mdxJsxAttribute",
  name,
  value,
});

const jsxFlowElement = (
  name: string,
  attributes: MdxJsxAttributeNode[],
  children: RootContent[],
): MdxJsxFlowElement => ({
  type: "mdxJsxFlowElement",
  name,
  attributes,
  children: children as MdxJsxChildren,
});

function exportNode(statement: string): RootContent {
  const value = `export const ${statement};`;

  return {
    type: "mdxjsEsm",
    value,
    data: { estree: parseEstree(value, { ecmaVersion: "latest", sourceType: "module" }) },
  } as RootContent;
}

function withAside(content: RootContent[], asideFirst: boolean): RootContent[] {
  const { content: rest, aside } = takeAside(content);

  if (aside === undefined) {
    return content;
  }

  const main = jsxFlowElement("div", [attribute("class", MAIN_CLASS)], rest);
  const asideColumn = jsxFlowElement("div", [attribute("class", ASIDE_CLASS)], [aside]);

  return asideFirst ? [asideColumn, main] : [main, asideColumn];
}
