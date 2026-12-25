import type { Root, RootContent } from "mdast";
import type { MdxJsxFlowElement } from "mdast-util-mdx-jsx";
import type { Plugin } from "unified";

import { X_POST_COMPONENT } from "./x-post.ts";

export const FIGURE_COMPONENT = "Figure";

export const isFigureNode = (node: RootContent): boolean =>
  (node.type === "paragraph" && node.children.length === 1 && node.children[0]?.type === "image") ||
  (node.type === "mdxJsxFlowElement" && node.name === FIGURE_COMPONENT);

export const isEmbedNode = (node: RootContent): boolean =>
  node.type === "mdxJsxFlowElement" && (node.name === X_POST_COMPONENT || node.name === "iframe");

export const isAsideNode = (node: RootContent): boolean => isFigureNode(node) || isEmbedNode(node);

export const takeAside = (
  nodes: RootContent[],
): { content: RootContent[]; aside?: RootContent } => {
  const index = nodes.findIndex(isAsideNode);

  if (index === -1) {
    return { content: nodes };
  }

  return {
    content: [...nodes.slice(0, index), ...nodes.slice(index + 1)],
    aside: nodes[index],
  };
};

export const remarkFigure: Plugin<[], Root> = () => (tree) => {
  tree.children = tree.children.map(toFigure);
};

function toFigure(node: RootContent): RootContent {
  if (node.type !== "paragraph" || node.children.length !== 1) {
    return node;
  }

  const image = node.children[0];
  if (image?.type !== "image") {
    return node;
  }

  const attributes = [
    attribute("src", image.url),
    attribute("alt", image.alt ?? ""),
    ...(image.title === null || image.title === undefined
      ? []
      : [attribute("caption", image.title)]),
  ];

  return {
    type: "mdxJsxFlowElement",
    name: FIGURE_COMPONENT,
    attributes,
    children: [],
    position: node.position,
  } as MdxJsxFlowElement;
}

const attribute = (name: string, value: string) => ({
  type: "mdxJsxAttribute" as const,
  name,
  value,
});
