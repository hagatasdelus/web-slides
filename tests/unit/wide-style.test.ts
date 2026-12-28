import { readFileSync } from "node:fs";

import { describe, expect, test } from "vitest";

const css = readFileSync(new URL("../../app/slide.css", import.meta.url), "utf8").replace(
  /\/\*[\s\S]*?\*\//g,
  "",
);

const normalize = (selector: string) => selector.replace(/\s+/g, " ").trim();

const splitSelectors = (selectors: string) => {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let index = 0; index < selectors.length; index += 1) {
    const char = selectors[index];
    if (char === "(") depth += 1;
    if (char === ")") depth -= 1;
    if (char === "," && depth === 0) {
      parts.push(selectors.slice(start, index));
      start = index + 1;
    }
  }
  parts.push(selectors.slice(start));
  return parts;
};

const bodyFor = (selector: string) =>
  [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .filter(([, selectors]) =>
      splitSelectors(selectors ?? "").some((part) => normalize(part) === normalize(selector)),
    )
    .map(([, , body]) => body ?? "")
    .join("\n");

const IMAGE_ONLY =
  ".slide.wide:not(:has(h1, h2, h3, h4, h5, h6, p, ul, ol, blockquote, pre, table)):has(img)";
const TEXT_SLIDE = ".slide.wide:has(h1, h2, h3, h4, h5, h6, p, ul, ol, blockquote, pre, table)";
const WIDE_SVG = '.slide.wide img:where(:is([src*=".svg" i], [src^="data:image/svg" i]))';
const TEXT_SLIDE_IMG = `${TEXT_SLIDE} .slide-body img`;
const TEXT_SLIDE_IMAGE_WRAPPER = `${TEXT_SLIDE} .slide-body :is(figure, blockquote, p:has(> img:only-child)):has(img)`;

describe("wide layout", () => {
  test("narrows the side padding of a wide slide", () => {
    expect(bodyFor(".slide.wide")).toContain("padding-inline: 3vw;");
  });

  test("lets an image in a wide slide grow taller", () => {
    expect(bodyFor(".slide.wide img")).toContain("max-height: 60cqh;");
  });

  test("sizes an SVG in a wide slide by its ratio instead of a fixed height", () => {
    expect(bodyFor(WIDE_SVG)).toContain("height: auto;");
    expect(bodyFor(WIDE_SVG)).toContain("max-height: 60cqh;");
    expect(bodyFor(WIDE_SVG)).not.toMatch(/(?:^|\n)\s*height:\s*60cqh;/);
  });

  test("lets an image shrink to fit the remaining space beside text", () => {
    expect(bodyFor(TEXT_SLIDE_IMG)).toContain("flex: 0 1 auto;");
    expect(bodyFor(TEXT_SLIDE_IMG)).toContain("min-height: 0;");
  });

  test("lets image wrappers shrink to fit the remaining space beside text", () => {
    expect(bodyFor(TEXT_SLIDE_IMAGE_WRAPPER)).toContain("display: flex;");
    expect(bodyFor(TEXT_SLIDE_IMAGE_WRAPPER)).toContain("flex-direction: column;");
    expect(bodyFor(TEXT_SLIDE_IMAGE_WRAPPER)).toContain("flex: 0 1 auto;");
    expect(bodyFor(TEXT_SLIDE_IMAGE_WRAPPER)).toContain("min-height: 0;");
  });

  test("gives an image-only wide slide slimmer padding", () => {
    expect(bodyFor(IMAGE_ONLY)).toContain("padding: 4vh 3vw;");
  });

  test("maximizes the image within the available box without changing its ratio", () => {
    expect(bodyFor(`${IMAGE_ONLY} .slide-body`)).toMatch(/(?:^|\n)\s*height: 100%;/);
    expect(bodyFor(`${IMAGE_ONLY} img`)).toContain("flex: none;");
    expect(bodyFor(`${IMAGE_ONLY} img`)).toContain("width: 100cqi;");
    expect(bodyFor(`${IMAGE_ONLY} img`)).toContain("height: auto;");
    expect(bodyFor(`${IMAGE_ONLY} img`)).toContain("max-height: calc(100cqh - 2.4em);");
    expect(bodyFor(`${IMAGE_ONLY} img`)).toContain("min-height: 0;");
    expect(bodyFor(`${IMAGE_ONLY} img`)).toContain("object-fit: contain;");
  });

  test("centers the image and its caption horizontally", () => {
    expect(bodyFor(`${IMAGE_ONLY} img`)).toContain("margin: 0 auto;");
    expect(bodyFor(".slide-body figure")).toContain("align-items: center;");
    expect(bodyFor(`${IMAGE_ONLY} figure`)).toContain("flex: none;");
  });

  test("keeps the notes preview padding proportional to its frame", () => {
    expect(bodyFor(".notes-preview .slide.wide")).toContain("padding-inline: 3cqi;");
    expect(bodyFor(`.notes-preview ${IMAGE_ONLY}`)).toContain("padding: 4cqh 3cqi;");
  });

  test("keeps the notes preview and light table padding proportional to their frame", () => {
    expect(bodyFor(".notes-preview .slide.wide")).toContain("padding-inline: 3cqi;");
    expect(bodyFor(".light-table-frame .slide.wide")).toContain("padding-inline: 3cqi;");
    expect(bodyFor(`.notes-preview ${IMAGE_ONLY}`)).toContain("padding: 4cqh 3cqi;");
    expect(bodyFor(`.light-table-frame ${IMAGE_ONLY}`)).toContain("padding: 4cqh 3cqi;");
  });
});
