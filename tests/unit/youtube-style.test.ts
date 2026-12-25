import { readFileSync } from "node:fs";

import { describe, expect, test } from "vitest";

const css = readFileSync(new URL("../../app/slide.css", import.meta.url), "utf8");

const normalize = (selector: string) => selector.replace(/\s+/g, " ").trim();

const bodiesFor = (selector: string) =>
  [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .filter(([, selectors]) =>
      (selectors ?? "").split(",").some((part) => normalize(part) === normalize(selector)),
    )
    .map(([, , body]) => body ?? "");

const bodyFor = (selector: string) => bodiesFor(selector).join("\n");

const YOUTUBE_IFRAME = ".slide-body iframe[data-youtube-embed]";

describe("responsive slide iframes", () => {
  test("sizes YouTube iframes to the available width at a 16:9 ratio", () => {
    const body = bodyFor(YOUTUBE_IFRAME);

    expect(body).toContain("width: 100%;");
    expect(body).toContain("height: auto;");
    expect(body).toContain("aspect-ratio: 16 / 9;");
    expect(body).toContain("border: 0;");
  });

  test("does not resize iframes that are not YouTube embeds", () => {
    expect(bodyFor(".slide-body iframe")).toBe("");
  });

  test("does not override the fitted size of an X post embed", () => {
    expect(css.lastIndexOf(YOUTUBE_IFRAME)).toBeLessThan(css.indexOf(".embed-x iframe"));
  });
});
