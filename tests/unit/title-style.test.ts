import { readFileSync } from "node:fs";

import { describe, expect, test } from "vitest";

const css = readFileSync(new URL("../../app/slide.css", import.meta.url), "utf8").replace(
  /\/\*[\s\S]*?\*\//g,
  "",
);

const bodiesFor = (selector: string) =>
  [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .filter(([, selectors]) =>
      (selectors ?? "").split(",").some((part) => part.trim().endsWith(selector)),
    )
    .map(([, , body]) => body ?? "");

const bodyFor = (selector: string) => bodiesFor(selector).join("\n");

describe("title slide typography", () => {
  test("loads the Noto Sans JP faces used by the slides", () => {
    expect(css).toContain(
      'src: url("/fonts/noto-sans/NotoSansJP-SemiBold.woff2") format("woff2");',
    );
    expect(css).toContain(
      'src: url("/fonts/noto-sans/NotoSansJP-ExtraBold.woff2") format("woff2");',
    );
    expect(css).toContain("font-weight: 600;");
    expect(css).toContain("font-weight: 800;");
    expect(css.match(/font-family: "Noto Sans JP";/g)?.length).toBe(3);
  });

  test("defines the Apple body stack and the Toppan display stack", () => {
    expect(css).toContain(
      '--font-sans: -apple-system, "Hiragino Sans", "Noto Sans JP", system-ui, sans-serif;',
    );
    expect(css).toContain(
      '--font-display: "Toppan Bunkyu Midashi Gothic", "凸版文久見出しゴシック", var(--font-sans);',
    );
  });

  test("applies the title weights to the four text elements", () => {
    expect(bodyFor(".slide.title .title-heading")).toContain("font-family: var(--font-display);");
    expect(bodyFor(".slide.title .title-heading")).toContain("font-weight: 800;");
    expect(bodyFor(".slide.title .title-description")).toContain("font-weight: 600;");
    expect(bodyFor(".slide.title .title-author")).toContain("font-weight: 600;");
    expect(bodyFor(".slide.title .title-meta")).toContain("font-weight: 600;");
  });

  test("defines rounded fluid type-scale tokens in cqi", () => {
    expect(css).toContain("--slide-body-fluid: 2.6cqi;");
    expect(css).toContain("--title-heading-fluid: 7.91cqi;");
    expect(css).toContain("--title-description-fluid: 2.89cqi;");
    expect(css).toContain("--title-meta-fluid: 1.98cqi;");
    expect(css).not.toContain("cqw");
  });

  test("sizes slide body text with a clamp formula", () => {
    expect(bodyFor(".slide-body")).toContain(
      "font-size: calc(clamp(1.1rem, var(--slide-body-fluid), 2.6rem) * var(--slide-size, 1));",
    );
  });

  test("sizes title text with clamp formulas", () => {
    expect(bodyFor(".slide.title .title-heading")).toContain(
      "font-size: calc(clamp(2.6rem, var(--title-heading-fluid), 5.2rem) * var(--slide-size, 1));",
    );
    expect(bodyFor(".slide.title .title-description")).toContain(
      "font-size: calc(clamp(1.3rem, var(--title-description-fluid), 1.9rem) * var(--slide-size, 1));",
    );
    expect(bodyFor(".slide.title .title-author")).toContain(
      "font-size: calc(clamp(1.3rem, var(--title-description-fluid), 1.9rem) * var(--slide-size, 1));",
    );
    expect(bodyFor(".slide.title .title-meta")).toContain(
      "font-size: calc(clamp(1rem, var(--title-meta-fluid), 1.3rem) * var(--slide-size, 1));",
    );
  });

  test("centers the title block with auto margins", () => {
    expect(bodyFor(".slide.title .title-heading")).toContain("margin-top: auto;");
    expect(bodyFor(".slide.title .title-meta")).toContain("margin: auto 0 0;");
  });

  test("clamps title text in the notes preview with cqi overrides", () => {
    expect(bodyFor(".notes-preview .slide.title .title-heading")).toContain(
      "font-size: calc(clamp(0.75rem, var(--title-heading-fluid), 1.87rem) * var(--slide-size, 1));",
    );
    expect(bodyFor(".notes-preview .slide.title .title-description")).toContain(
      "font-size: calc(clamp(0.38rem, var(--title-description-fluid), 0.94rem) * var(--slide-size, 1));",
    );
    expect(bodyFor(".notes-preview .slide.title .title-author")).toContain(
      "font-size: calc(clamp(0.38rem, var(--title-description-fluid), 0.94rem) * var(--slide-size, 1));",
    );
    expect(bodyFor(".notes-preview .slide.title .title-meta")).toContain(
      "font-size: calc(clamp(0.25rem, var(--title-meta-fluid), 0.62rem) * var(--slide-size, 1));",
    );
    expect(bodyFor(".notes-preview .slide-body")).toContain(
      "font-size: calc(clamp(0.25rem, var(--slide-body-fluid), 0.62rem) * var(--slide-size, 1));",
    );
  });

  test("clamps light table text with thumbnail-sized minimums", () => {
    expect(bodyFor(".light-table-frame .slide.title .title-heading")).toContain(
      "font-size: calc(clamp(0.5rem, var(--title-heading-fluid), 1.87rem) * var(--slide-size, 1));",
    );
    expect(bodyFor(".light-table-frame .slide.title .title-description")).toContain(
      "font-size: calc(clamp(0.25rem, var(--title-description-fluid), 0.94rem) * var(--slide-size, 1));",
    );
    expect(bodyFor(".light-table-frame .slide.title .title-author")).toContain(
      "font-size: calc(clamp(0.25rem, var(--title-description-fluid), 0.94rem) * var(--slide-size, 1));",
    );
    expect(bodyFor(".light-table-frame .slide.title .title-meta")).toContain(
      "font-size: calc(clamp(0.15rem, var(--title-meta-fluid), 0.62rem) * var(--slide-size, 1));",
    );
    expect(bodyFor(".light-table-frame .slide-body")).toContain(
      "font-size: calc(clamp(0.18rem, var(--slide-body-fluid), 0.62rem) * var(--slide-size, 1));",
    );
  });

  test("matches the light table thumbnail padding and alignment to the notes preview", () => {
    expect(bodyFor(".light-table-frame .slide")).toContain("text-align: start;");
    expect(bodyFor(".light-table-frame .slide")).toContain("padding: 6cqh 8cqi 6cqh;");
    expect(bodyFor(".light-table-frame .slide.title")).toContain("padding-inline: 8.9cqi;");
    expect(bodyFor(".light-table-frame .slide.title")).toContain("padding-bottom: 9cqh;");
    expect(bodyFor(".slide.center .slide-body")).toContain("text-align: center;");
  });

  test("scopes portrait slide rules to the main presentation", () => {
    expect(bodyFor('html[data-vertical="true"] .deck .slide')).toContain("min-height: 56.25vw;");
    expect(bodyFor('html[data-vertical="true"] .slide')).toBe("");
    expect(bodyFor('html[data-vertical="true"] .light-table-frame .slide')).toBe("");
  });

  test("uses the display font for slide headings", () => {
    for (const selector of [".slide-body h1", ".slide-body h2"]) {
      expect(bodyFor(selector)).toContain("font-family: var(--font-display);");
      expect(bodyFor(selector)).toContain("font-weight: 800;");
    }
  });

  test("breaks slide headings at phrase boundaries", () => {
    for (const selector of [".slide-body h1", ".slide-body h2", ".slide-body h3"]) {
      expect(bodyFor(selector)).toContain("word-break: auto-phrase;");
      expect(bodyFor(selector)).toContain("line-break: strict;");
      expect(bodyFor(selector)).toContain("overflow-wrap: anywhere;");
    }
  });

  test("uses the wider title padding", () => {
    expect(bodyFor(".slide.title")).toContain("padding-inline: 8.9vw;");
    expect(bodyFor(".slide.title")).toContain("padding-bottom: max(9vh, calc(2.7rem + 0.25rem));");
    expect(bodyFor(".slide.title .title-image")).toContain("/ 0.822");
    expect(bodyFor(".notes-preview .slide.title")).toContain("padding-inline: 8.9cqi;");
  });

  test("does not tighten the title letter spacing to force one line", () => {
    expect(bodyFor(".slide.title .title-heading")).not.toContain("letter-spacing");
  });

  test("balances the title lines when it wraps", () => {
    expect(bodyFor(".slide.title .title-heading")).toContain("text-wrap: balance;");
    expect(bodyFor(".slide.title .title-heading")).toContain("word-break: auto-phrase;");
    expect(bodyFor(".slide.title .title-heading")).toContain("line-break: strict;");
    expect(bodyFor(".slide.title .title-heading")).toContain("overflow-wrap: anywhere;");
  });

  test("puts a lone author in the description position", () => {
    expect(bodyFor(".slide.title .title-description")).toContain("margin-top: calc(0.73em + 6px);");
    expect(bodyFor(".slide.title .title-author")).toContain("margin-top: calc(0.73em + 6px);");
    expect(bodyFor(".slide.title .title-description + .title-author")).toContain(
      "margin-top: 0.38em;",
    );
  });
});
