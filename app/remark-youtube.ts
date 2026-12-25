import type { Root } from "mdast";
import type {
  MdxJsxAttribute,
  MdxJsxAttributeValueExpression,
  MdxJsxExpressionAttribute,
  MdxJsxFlowElement,
  MdxJsxTextElement,
} from "mdast-util-mdx-jsx";
import type { Plugin } from "unified";

import { SLIDE_COMPONENT } from "./remark-slides.ts";

const YOUTUBE_HOST = /(?:^|\.)youtube(?:-nocookie)?\.com$/;
const EMBED_PATH_PREFIX = "/embed/";
export const YOUTUBE_EMBED_ATTRIBUTE = "data-youtube-embed";

export function isYouTubeEmbedUrl(value: string): boolean {
  const candidate = value.startsWith("//") ? `https:${value}` : value;
  let url: URL;
  try {
    url = new URL(candidate);
  } catch {
    return false;
  }

  return (
    (url.protocol === "http:" || url.protocol === "https:") &&
    YOUTUBE_HOST.test(url.hostname) &&
    url.pathname.startsWith(EMBED_PATH_PREFIX) &&
    url.pathname.length > EMBED_PATH_PREFIX.length
  );
}

type ExpressionNode = {
  type?: string;
  value?: unknown;
  expressions?: unknown[];
  quasis?: { value?: { cooked?: unknown } }[];
};

const staticString = (value: MdxJsxAttributeValueExpression): string | undefined => {
  const statement = value.data?.estree?.body[0];
  if (statement?.type !== "ExpressionStatement") {
    return undefined;
  }

  const expression = statement.expression as ExpressionNode;
  if (expression.type === "Literal" && typeof expression.value === "string") {
    return expression.value;
  }
  if (
    expression.type === "TemplateLiteral" &&
    Array.isArray(expression.expressions) &&
    expression.expressions.length === 0 &&
    expression.quasis?.length === 1
  ) {
    const cooked = expression.quasis[0]?.value?.cooked;
    return typeof cooked === "string" ? cooked : undefined;
  }
  return undefined;
};

const attributeValue = (
  attributes: (MdxJsxAttribute | MdxJsxExpressionAttribute)[],
  name: string,
): string | undefined => {
  for (let index = attributes.length - 1; index >= 0; index -= 1) {
    const attribute = attributes[index];
    if (attribute === undefined || attribute.type !== "mdxJsxAttribute") {
      return undefined;
    }
    if (attribute.name !== name) {
      continue;
    }
    if (typeof attribute.value === "string") {
      return attribute.value;
    }
    if (attribute.value?.type === "mdxJsxAttributeValueExpression") {
      return staticString(attribute.value);
    }
    return undefined;
  }
  return undefined;
};

type TreeNode = {
  type?: string;
  name?: string | null;
  children?: unknown;
};

const updateYouTubeEmbed = (element: MdxJsxFlowElement | MdxJsxTextElement): void => {
  const src = attributeValue(element.attributes, "src");
  const withoutMarker = element.attributes.filter(
    (attribute) =>
      attribute.type !== "mdxJsxAttribute" || attribute.name !== YOUTUBE_EMBED_ATTRIBUTE,
  );

  if (src === undefined || !isYouTubeEmbedUrl(src)) {
    if (withoutMarker.length !== element.attributes.length) {
      element.attributes = withoutMarker;
    }
    return;
  }

  element.attributes = [
    ...withoutMarker.filter(
      (attribute) =>
        attribute.type !== "mdxJsxAttribute" ||
        !["width", "height", "loading"].includes(attribute.name),
    ),
    { type: "mdxJsxAttribute", name: "loading", value: "lazy" },
    { type: "mdxJsxAttribute", name: YOUTUBE_EMBED_ATTRIBUTE, value: "true" },
  ];
};

export const remarkYouTube: Plugin<[], Root> = () => (tree) => {
  const walk = (node: TreeNode, inSlide: boolean): void => {
    const nextInSlide =
      inSlide || (node.type === "mdxJsxFlowElement" && node.name === SLIDE_COMPONENT);

    if (
      nextInSlide &&
      (node.type === "mdxJsxFlowElement" || node.type === "mdxJsxTextElement") &&
      node.name === "iframe"
    ) {
      updateYouTubeEmbed(node as MdxJsxFlowElement | MdxJsxTextElement);
    }

    if (!Array.isArray(node.children)) {
      return;
    }
    for (const child of node.children) {
      if (typeof child === "object" && child !== null) {
        walk(child as TreeNode, nextInSlide);
      }
    }
  };

  walk(tree as TreeNode, false);
};
