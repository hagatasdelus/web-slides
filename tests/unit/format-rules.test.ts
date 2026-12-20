import type { Root } from "mdast";
import remarkParse from "remark-parse";
import { unified } from "unified";
import { expect, test } from "vitest";

import { remarkFormat } from "../../app/remark-format.ts";

const format = (source: string): Root =>
  unified().use(remarkParse).use(remarkFormat).runSync(unified().use(remarkParse).parse(source));

const html = (source: string) => JSON.stringify(format(source));

test("turns a line that starts with -# into an annotation", () => {
  const tree = format("-# 補足です");
  const node = tree.children[0];

  expect(node?.type).toBe("mdxJsxFlowElement");
  expect(html("-# 補足です")).toContain('"value":"補足です"');
});

test("keeps -# in the middle of a line as text", () => {
  const tree = format("この行は -# 注釈ではない");

  expect(tree.children[0]?.type).toBe("paragraph");
  expect(html("この行は -# 注釈ではない")).toContain("この行は -# 注釈ではない");
});

test("does not touch -# inside a code fence", () => {
  const tree = format("```\n-# 補足です\n```");

  expect(tree.children[0]?.type).toBe("code");
  expect(html("```\n-# 補足です\n```")).toContain("-# 補足です");
});

test("wraps an arrow in a span", () => {
  const tree = format("前 → 後");
  const paragraph = tree.children[0];

  expect(JSON.stringify(paragraph)).toContain('"name":"span"');
  expect(JSON.stringify(paragraph)).toContain('"value":"arrow"');
});

test("leaves an arrow inside code alone", () => {
  const tree = format("`A → B`");

  expect(tree.children[0]?.type).toBe("paragraph");
  expect(JSON.stringify(tree.children[0])).toContain('"type":"inlineCode"');
  expect(html("`A → B`")).not.toContain('"value":"arrow"');
});
