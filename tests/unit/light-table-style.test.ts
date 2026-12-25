import { readFileSync } from "node:fs";

import { describe, expect, test } from "vitest";

const css = readFileSync(new URL("../../app/slide.css", import.meta.url), "utf8");

const normalize = (selector: string) => selector.replace(/\s+/g, " ").trim();

const bodyFor = (selector: string) =>
  [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .filter(([, selectors]) => normalize(selectors ?? "") === normalize(selector))
    .map(([, , body]) => body ?? "")
    .join("\n");

describe("light table backdrop", () => {
  const body = bodyFor(".light-table");

  test("keeps the overlay translucent enough to see the current slide", () => {
    const match = /color-mix\(in srgb,\s*var\(--bg\)\s+(\d+)%,\s*transparent\)/.exec(body);
    expect(match).not.toBeNull();

    const alpha = Number(match?.[1]);
    expect(alpha).toBeGreaterThan(0);
    expect(alpha).toBeLessThanOrEqual(75);
  });

  test("avoids backdrop blur so moving slides keep their frame rate", () => {
    expect(body).not.toContain("backdrop-filter");
  });
});
