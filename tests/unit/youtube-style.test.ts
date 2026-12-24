import { readFileSync } from "node:fs";

import { describe, expect, test } from "vitest";

const css = readFileSync(new URL("../../app/slide.css", import.meta.url), "utf8");

const normalize = (selector: string) => selector.replace(/\s+/g, " ").trim();

const bodyFor = (selector: string) =>
  [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .filter(([, selectors]) => normalize(selectors ?? "") === normalize(selector))
    .map(([, , body]) => body ?? "")
    .join("\n");

const YOUTUBE_IFRAME =
  '.slide-body iframe[src*="youtube.com/embed/"], .slide-body iframe[src*="youtube-nocookie.com/embed/"]';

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
    const embedX = css.indexOf(".embed-x iframe");

    expect(css.lastIndexOf('.slide-body iframe[src*="youtube.com/embed/"]')).toBeLessThan(embedX);
    expect(css.lastIndexOf('.slide-body iframe[src*="youtube-nocookie.com/embed/"]')).toBeLessThan(
      embedX,
    );
  });
});
