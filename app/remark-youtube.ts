import type { Root } from "mdast";
import type { MdxJsxAttribute, MdxJsxFlowElement, MdxJsxTextElement } from "mdast-util-mdx-jsx";
import type { Plugin } from "unified";
import { visit } from "unist-util-visit";

const YOUTUBE_HOST = /(?:^|\.)youtube(?:-nocookie)?\.com$/;
const EMBED_PATH_PREFIX = "/embed/";

export function isYouTubeEmbedUrl(value: string): boolean {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }

  return (
    YOUTUBE_HOST.test(url.hostname) &&
    url.pathname.startsWith(EMBED_PATH_PREFIX) &&
    url.pathname.length > EMBED_PATH_PREFIX.length
  );
}

const attributeValue = (
  attributes: (MdxJsxAttribute | { type: string })[],
  name: string,
): string | undefined => {
  for (const attribute of attributes) {
    if (attribute.type === "mdxJsxAttribute" && "name" in attribute && attribute.name === name) {
      return typeof attribute.value === "string" ? attribute.value : undefined;
    }
  }
  return undefined;
};

export const remarkYouTube: Plugin<[], Root> = () => (tree) => {
  visit(tree, (node) => {
    if (node.type !== "mdxJsxFlowElement" && node.type !== "mdxJsxTextElement") {
      return;
    }

    const element = node as MdxJsxFlowElement | MdxJsxTextElement;
    if (element.name !== "iframe") {
      return;
    }

    const src = attributeValue(element.attributes, "src");
    if (src === undefined || !isYouTubeEmbedUrl(src)) {
      return;
    }

    element.attributes = [
      ...element.attributes.filter(
        (attribute) =>
          attribute.type !== "mdxJsxAttribute" ||
          !["width", "height", "loading"].includes(attribute.name),
      ),
      { type: "mdxJsxAttribute", name: "loading", value: "lazy" },
    ];
  });
};
