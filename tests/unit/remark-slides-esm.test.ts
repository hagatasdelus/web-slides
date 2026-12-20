import remarkFrontmatter from "remark-frontmatter";
import remarkMdx from "remark-mdx";
import remarkParse from "remark-parse";
import { unified } from "unified";
import { VFile } from "vfile";
import { describe, expect, test } from "vitest";

import { remarkSlides, SLIDE_COMPONENT, SOURCE_EXPORT } from "../../app/remark-slides.ts";

type Node = {
  type: string;
  name?: string;
  value?: string;
  children?: Node[];
};

const processor = unified()
  .use(remarkParse)
  .use(remarkFrontmatter, ["yaml"])
  .use(remarkMdx)
  .use(remarkSlides);

const treeOf = (body: string): Node => {
  const source = `---\ntitle: test\nslide: true\n---\n\n${body}`;

  return processor.runSync(processor.parse(source), new VFile({ value: source })) as Node;
};

const slides = (tree: Node): Node[] =>
  (tree.children ?? []).filter((node) => node.type === "mdxJsxFlowElement");

const esmAtModuleScope = (tree: Node): Node[] =>
  (tree.children ?? []).filter(
    (node) =>
      node.type === "mdxjsEsm" && !(node.value ?? "").startsWith(`export const ${SOURCE_EXPORT}`),
  );

describe("decks that use esm", () => {
  test("keeps import statements at module scope", () => {
    const tree = treeOf(`import { Score } from "../components/score.tsx";

# One

<Score />`);

    expect(esmAtModuleScope(tree)).toHaveLength(1);
    expect(esmAtModuleScope(tree)[0]?.value).toContain("import { Score }");
  });

  test("leaves no esm inside a slide", () => {
    const tree = treeOf(`import { Score } from "../components/score.tsx";

# One

<Score />

---

# Two

export const answer = 42`);
    const nested = slides(tree).flatMap((slide) =>
      (slide.children ?? []).filter((child) => child.type === "mdxjsEsm"),
    );

    expect(slides(tree)).toHaveLength(2);
    expect(slides(tree)[0]?.name).toBe(SLIDE_COMPONENT);
    expect(nested).toEqual([]);
    expect(esmAtModuleScope(tree)).toHaveLength(2);
  });

  test("keeps imports at module scope on a right layout page", () => {
    const tree = treeOf(`::right::

import { Score } from "../components/score.tsx";

# One

![alt](/image.png)

<Score />`);

    const collectEsm = (node: Node): Node[] => [
      ...(node.type === "mdxjsEsm" ? [node] : []),
      ...(node.children ?? []).flatMap(collectEsm),
    ];
    const nested = slides(tree).flatMap((slide) => (slide.children ?? []).flatMap(collectEsm));

    expect(nested).toEqual([]);
    expect(esmAtModuleScope(tree)).toHaveLength(1);
    expect(esmAtModuleScope(tree)[0]?.value).toContain("import { Score }");
  });

  test("does not take the name source from the author", () => {
    const tree = treeOf(`export const source = "mine";

# One`);

    const values = (tree.children ?? [])
      .filter((node) => node.type === "mdxjsEsm")
      .map((node) => node.value ?? "");

    expect(values.some((value) => value.startsWith("export const source ="))).toBe(true);
    expect(values.some((value) => value.startsWith(`export const ${SOURCE_EXPORT} =`))).toBe(true);
    expect(values.filter((value) => value.startsWith("export const source ="))).toHaveLength(1);
  });

  test("keeps the slide content that follows an import", () => {
    const tree = treeOf(`import { Score } from "../components/score.tsx";

# One

<Score />`);

    expect(JSON.stringify(slides(tree))).toContain("Score");
  });
});
