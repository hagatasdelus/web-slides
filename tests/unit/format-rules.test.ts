import type { Root } from "mdast";
import remarkMath from "remark-math";
import remarkParse from "remark-parse";
import { unified } from "unified";
import { expect, test } from "vitest";

import { remarkFormat } from "../../app/remark-format.ts";

const format = (source: string): Root =>
  unified()
    .use(remarkParse)
    .use(remarkMath)
    .use(remarkFormat)
    .runSync(unified().use(remarkParse).use(remarkMath).parse(source));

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

test("turns an arrow into an Arrow component", () => {
  const tree = format("前 → 後");
  const serialized = JSON.stringify(tree.children[0]);

  expect(serialized).toContain('"type":"mdxJsxTextElement"');
  expect(serialized).toContain('"name":"Arrow"');
  expect(serialized).not.toContain('"name":"span"');
});

test("turns multiple arrows in one text node into separate Arrow components", () => {
  const tree = format("入力 → 変換 → 出力");
  const serialized = JSON.stringify(tree.children[0]);

  expect(serialized.match(/"name":"Arrow"/g)).toHaveLength(2);
  expect(serialized).toContain('"value":"入力 "');
  expect(serialized).toContain('"value":" 変換 "');
  expect(serialized).toContain('"value":" 出力"');
});

test("leaves an arrow inside inline code alone", () => {
  const tree = format("`A → B`");
  const paragraph = tree.children[0];

  expect(paragraph?.type).toBe("paragraph");
  if (paragraph?.type !== "paragraph") {
    throw new Error("expected a paragraph");
  }
  const code = paragraph.children[0];
  expect(code?.type).toBe("inlineCode");
  if (code?.type !== "inlineCode") {
    throw new Error("expected inline code");
  }
  expect(code.value).toBe("A → B");
  expect(html("`A → B`")).not.toContain('"name":"Arrow"');
});

test("leaves an arrow inside a code fence alone", () => {
  const tree = format("```\nA → B\n```");
  const code = tree.children[0];

  expect(code?.type).toBe("code");
  if (code?.type !== "code") {
    throw new Error("expected a code fence");
  }
  expect(code.value).toBe("A → B");
  expect(html("```\nA → B\n```")).not.toContain('"name":"Arrow"');
});

test("leaves an arrow inside math alone", () => {
  const inlineTree = format("$A → B$");
  const inlineParagraph = inlineTree.children[0];
  expect(inlineParagraph?.type).toBe("paragraph");
  if (inlineParagraph?.type !== "paragraph") {
    throw new Error("expected a paragraph");
  }
  const inlineMath = inlineParagraph.children[0];
  expect(inlineMath?.type).toBe("inlineMath");
  if (inlineMath?.type !== "inlineMath") {
    throw new Error("expected inline math");
  }
  expect(inlineMath.value).toBe("A → B");

  const displayTree = format("$$\nA → B\n$$");
  const displayMath = displayTree.children[0];
  expect(displayMath?.type).toBe("math");
  if (displayMath?.type !== "math") {
    throw new Error("expected display math");
  }
  expect(displayMath.value).toBe("A → B");

  expect(JSON.stringify(inlineTree)).not.toContain('"name":"Arrow"');
  expect(JSON.stringify(displayTree)).not.toContain('"name":"Arrow"');
});
