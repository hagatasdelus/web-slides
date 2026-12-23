import { readFileSync } from "node:fs";

import { describe, expect, test } from "vitest";

const css = readFileSync(new URL("../../app/slide.css", import.meta.url), "utf8");

const normalize = (selector: string) => selector.replace(/\s+/g, " ").trim();

const bodyFor = (selector: string) =>
  [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .filter(([, selectors]) => normalize(selectors ?? "") === normalize(selector))
    .map(([, , body]) => body ?? "")
    .join("\n");

const IMAGE_ONLY =
  ".slide.wide:not(:has(h1, h2, h3, h4, h5, h6, p, ul, ol, blockquote, pre, table)):has(img)";

describe("wide layout", () => {
  test("narrows the side padding of a wide slide", () => {
    expect(bodyFor(".slide.wide")).toContain("padding-inline: 3vw;");
  });

  test("lets an image in a wide slide grow taller", () => {
    expect(bodyFor(".slide.wide img")).toContain("max-height: 60cqh;");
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

  test("keeps the light table padding", () => {
    expect(bodyFor(".light-table-frame .slide.wide")).toContain("padding: 0.55rem;");
  });
});
