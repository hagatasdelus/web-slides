import { readFileSync } from "node:fs";

import { describe, expect, test } from "vitest";

const css = readFileSync(new URL("../../app/slide.css", import.meta.url), "utf8");

const normalize = (selector: string) => selector.replace(/\s+/g, " ").trim();

const bodyFor = (selector: string) =>
  [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .filter(([, selectors]) => normalize(selectors ?? "") === normalize(selector))
    .map(([, , body]) => body ?? "")
    .join("\n");

describe("responsive slide iframes", () => {
  test("sizes a slide iframe to the available width at a 16:9 ratio", () => {
    const body = bodyFor(".slide-body iframe");

    expect(body).toContain("width: 100%;");
    expect(body).toContain("height: auto;");
    expect(body).toContain("aspect-ratio: 16 / 9;");
    expect(body).toContain("border: 0;");
  });

  test("does not override the fitted size of an X post embed", () => {
    expect(css.indexOf(".slide-body iframe")).toBeLessThan(css.indexOf(".embed-x iframe"));
  });
});
