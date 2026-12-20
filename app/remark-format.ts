import type { Root } from "mdast";
import type {} from "mdast-util-mdx-jsx";
import type { Plugin } from "unified";
import { SKIP, visit } from "unist-util-visit";

export const ARROW = "→";
export const ARROW_CLASS = "arrow";
export const NOTE_PREFIX = "-# ";
export const NOTE_COMPONENT = "Note";

export const remarkFormat: Plugin<[], Root> = () => (tree) => {
  visit(tree, "paragraph", (node) => {
    const first = node.children[0];
    if (first?.type !== "text" || !first.value.startsWith(NOTE_PREFIX)) {
      return;
    }
    first.value = first.value.slice(NOTE_PREFIX.length);
    Object.assign(node, {
      type: "mdxJsxFlowElement",
      name: NOTE_COMPONENT,
      attributes: [],
      position: node.position,
    });
  });

  visit(tree, "text", (node, index, parent) => {
    if (index === undefined || parent === undefined || !node.value.includes(ARROW)) {
      return;
    }

    const replacement = node.value.split(ARROW).flatMap((part, partIndex) => {
      const nodes: (typeof node)[] = [];
      if (partIndex > 0) {
        nodes.push({
          type: "mdxJsxTextElement" as never,
          name: "span",
          attributes: [{ type: "mdxJsxAttribute" as never, name: "class", value: ARROW_CLASS }],
          children: [{ type: "text", value: ARROW }],
        } as never);
      }
      if (part !== "") {
        nodes.push({ type: "text", value: part });
      }
      return nodes;
    });

    (parent.children as unknown[]).splice(index, 1, ...replacement);
    return [SKIP, index + replacement.length];
  });
};
