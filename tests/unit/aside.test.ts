import { unified } from "unified";
import remarkFrontmatter from "remark-frontmatter";
import remarkMdx from "remark-mdx";
import remarkParse from "remark-parse";
import { VFile } from "vfile";
import { describe, expect, test } from "vitest";

import { remarkFigure } from "../../app/lib/figure.ts";
import { MAIN_CLASS, ASIDE_CLASS, remarkSlides } from "../../app/remark-slides.ts";

type Node = {
  type: string;
  name?: string;
  value?: string;
  attributes?: { name?: string; value?: unknown }[];
  children?: Node[];
};

const processor = unified()
  .use(remarkParse)
  .use(remarkFrontmatter, ["yaml"])
  .use(remarkMdx)
  .use(remarkFigure)
  .use(remarkSlides);

const treeOf = (body: string): Node => {
  const source = `---\ntitle: test\nslide: true\n---\n\n${body}`;

  return processor.runSync(processor.parse(source), new VFile({ value: source })) as Node;
};

const find = (node: Node, match: (node: Node) => boolean): Node | undefined => {
  if (match(node)) {
    return node;
  }

  for (const child of node.children ?? []) {
    const found = find(child, match);
    if (found !== undefined) {
      return found;
    }
  }

  return undefined;
};

const byClass = (name: string) => (node: Node) =>
  node.name === "div" &&
  (node.attributes ?? []).some(
    (attribute) => attribute.name === "class" && attribute.value === name,
  );

const names = (node: Node): string[] => [
  ...(node.name === undefined ? [] : [node.name]),
  ...(node.children ?? []).flatMap(names),
];

describe("right layout", () => {
  test("puts an embedded post in the aside", () => {
    const tree = treeOf(
      '::right::\n\n# 左に文章\n\n<XPost url="https://x.com/user/status/1234567890" />\n',
    );
    const aside = find(tree, byClass(ASIDE_CLASS));
    const main = find(tree, byClass(MAIN_CLASS));

    expect(aside).toBeDefined();
    expect(names(aside as Node)).toContain("XPost");
    expect(names(main as Node)).not.toContain("XPost");
  });

  test("puts a raw iframe embed in the aside", () => {
    const tree = treeOf(
      '::right::\n\n# 左に文章\n\n<iframe\n  width="560"\n  height="315"\n  src="https://www.youtube.com/embed/0WMQPU_L5C8"\n  title="YouTube video player"\n  allowfullscreen\n></iframe>\n',
    );
    const aside = find(tree, byClass(ASIDE_CLASS));
    const main = find(tree, byClass(MAIN_CLASS));

    expect(aside).toBeDefined();
    expect(names(aside as Node)).toContain("iframe");
    expect(names(main as Node)).not.toContain("iframe");
  });

  test("still puts the first image in the aside", () => {
    const tree = treeOf("::right::\n\n# 左に文章\n\n![図](/images/sample.svg)\n");
    const aside = find(tree, byClass(ASIDE_CLASS));

    expect(names(aside as Node)).toContain("Figure");
  });

  test.each([
    [
      "iframe first",
      '<iframe src="https://www.youtube.com/embed/0WMQPU_L5C8" title="YouTube video player"></iframe>\n\n![図](/images/sample.svg)\n',
      "iframe",
      "Figure",
    ],
    [
      "image first",
      '![図](/images/sample.svg)\n\n<iframe src="https://www.youtube.com/embed/0WMQPU_L5C8" title="YouTube video player"></iframe>\n',
      "Figure",
      "iframe",
    ],
  ])("uses the first embed or image in document order (%s)", (_case, body, asideName, mainName) => {
    const tree = treeOf(`::right::\n\n# 左に文章\n\n${body}`);
    const aside = find(tree, byClass(ASIDE_CLASS));
    const main = find(tree, byClass(MAIN_CLASS));

    expect(names(aside as Node)).toContain(asideName);
    expect(names(aside as Node)).not.toContain(mainName);
    expect(names(main as Node)).toContain(mainName);
    expect(names(main as Node)).not.toContain(asideName);
  });

  test("keeps a page without an image or an embedded post in one column", () => {
    const tree = treeOf("::right::\n\n# 左に文章\n");

    expect(find(tree, byClass(ASIDE_CLASS))).toBeUndefined();
    expect(find(tree, byClass(MAIN_CLASS))).toBeUndefined();
  });
});

describe("left layout", () => {
  const columnOrder = (tree: Node): string[] => {
    const slide = find(tree, (node) => node.name === "Slide");

    return (slide?.children ?? [])
      .filter((node) => byClass(MAIN_CLASS)(node) || byClass(ASIDE_CLASS)(node))
      .map((node) => (byClass(ASIDE_CLASS)(node) ? ASIDE_CLASS : MAIN_CLASS));
  };

  test("puts an image in the aside before the main column", () => {
    const tree = treeOf("::left::\n\n# 右に文章\n\n![図](/images/sample.svg)\n");
    const aside = find(tree, byClass(ASIDE_CLASS));
    const main = find(tree, byClass(MAIN_CLASS));

    expect(names(aside as Node)).toContain("Figure");
    expect((main?.children ?? []).some((node) => node.type === "heading")).toBe(true);
    expect(columnOrder(tree)).toEqual([ASIDE_CLASS, MAIN_CLASS]);
  });

  test("puts an embedded post in the aside before the main column", () => {
    const tree = treeOf(
      '::left::\n\n# 右に文章\n\n<XPost url="https://x.com/user/status/1234567890" />\n',
    );
    const aside = find(tree, byClass(ASIDE_CLASS));
    const main = find(tree, byClass(MAIN_CLASS));

    expect(names(aside as Node)).toContain("XPost");
    expect(names(main as Node)).not.toContain("XPost");
    expect(columnOrder(tree)).toEqual([ASIDE_CLASS, MAIN_CLASS]);
  });

  test("puts a raw iframe embed in the aside before the main column", () => {
    const tree = treeOf(
      '::left::\n\n# 右に文章\n\n<iframe\n  width="560"\n  height="315"\n  src="https://www.youtube.com/embed/0WMQPU_L5C8"\n  title="YouTube video player"\n  allowfullscreen\n></iframe>\n',
    );
    const aside = find(tree, byClass(ASIDE_CLASS));
    const main = find(tree, byClass(MAIN_CLASS));

    expect(names(aside as Node)).toContain("iframe");
    expect(names(main as Node)).not.toContain("iframe");
    expect(columnOrder(tree)).toEqual([ASIDE_CLASS, MAIN_CLASS]);
  });

  test("keeps a page without an image or an embedded post in one column", () => {
    const tree = treeOf("::left::\n\n# 右に文章\n");

    expect(find(tree, byClass(ASIDE_CLASS))).toBeUndefined();
    expect(find(tree, byClass(MAIN_CLASS))).toBeUndefined();
  });
});
