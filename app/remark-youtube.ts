import type { Root } from "mdast";
import type {
  MdxJsxAttribute,
  MdxJsxAttributeValueExpression,
  MdxJsxExpressionAttribute,
  MdxJsxFlowElement,
  MdxJsxTextElement,
} from "mdast-util-mdx-jsx";
import type { Plugin } from "unified";
import { visit } from "unist-util-visit";

const YOUTUBE_HOST = /(?:^|\.)youtube(?:-nocookie)?\.com$/;
const EMBED_PATH_PREFIX = "/embed/";

export function isYouTubeEmbedUrl(value: string): boolean {
  const candidate = value.startsWith("//") ? `https:${value}` : value;
  let url: URL;
  try {
    url = new URL(candidate);
  } catch {
    return false;
  }

  return (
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
