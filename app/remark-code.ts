import type { Root } from "mdast";
import type {} from "mdast-util-mdx-jsx";
import type { Plugin } from "unified";
import { visit } from "unist-util-visit";

import { highlightCode } from "./lib/highlight.ts";

export const CODE_BLOCK_COMPONENT = "CodeBlock";

export const remarkCode: Plugin<[], Root> = () => (tree) => {
  visit(tree, "code", (node, index, parent) => {
    if (index === undefined || parent === undefined) {
      return;
    }

    const lang = node.lang ?? "";
    const html = highlightCode(node.value, lang);
    const attributes = [
      { type: "mdxJsxAttribute", name: "code", value: node.value },
      { type: "mdxJsxAttribute", name: "lang", value: lang },
    ];

    if (html !== undefined) {
      attributes.push({ type: "mdxJsxAttribute", name: "html", value: html });
    }

    (parent.children as unknown[])[index] = {
      type: "mdxJsxFlowElement",
      name: CODE_BLOCK_COMPONENT,
      attributes,
      children: [],
    };
  });
};
