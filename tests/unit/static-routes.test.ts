import { describe, expect, test } from "vitest";

import { MISSING_ROUTE, outputPath, staticRoutes } from "../../app/lib/static-routes.ts";

describe("static export", () => {
  test("lists the top page and every page of every deck", () => {
    expect(
      staticRoutes([
        { slug: "a", total: 2 },
        { slug: "b", total: 1 },
      ]),
    ).toEqual(["/", "/a/", "/a/1/", "/a/2/", "/b/", "/b/1/", MISSING_ROUTE]);
  });

  test("maps routes to files", () => {
    expect(outputPath("/")).toBe("index.html");
    expect(outputPath("/a/")).toBe("a/index.html");
    expect(outputPath("/a/3/")).toBe("a/3/index.html");
    expect(outputPath(MISSING_ROUTE)).toBe("404.html");
  });

  test("skips a deck without pages", () => {
    expect(staticRoutes([{ slug: "a", total: 0 }])).toEqual(["/", "/a/", MISSING_ROUTE]);
  });
});
