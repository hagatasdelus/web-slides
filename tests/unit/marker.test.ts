import { describe, expect, test } from "vitest";

import { parseMarkerLines } from "../../app/lib/marker.ts";

describe("style markers", () => {
  test("reads colours and a size from one marker", () => {
    expect(parseMarkerLines(["::bg=#111 fg=white size=1.5::"])).toEqual({
      ok: true,
      marker: { layout: "default", style: { bg: "#111", fg: "white", size: 1.5 } },
    });
  });

  test("takes the last value when the same attribute appears twice", () => {
    const parsed = parseMarkerLines(["::bg=#000 bg=#222::"]);

    expect(parsed).toMatchObject({ ok: true, marker: { style: { bg: "#222" } } });
  });

  test("rejects an out of range size", () => {
    for (const value of ["0.4", "3.1", "abc"]) {
      expect(parseMarkerLines([`::size=${value}::`]), value).toMatchObject({
        ok: false,
        error: expect.stringContaining("size must be a number between 0.5 and 3.0"),
      });
    }
  });

  test("rejects a colour that is neither a named colour nor a hex value", () => {
    for (const value of ["#12", "rgb(0,0,0)", "red;"]) {
      expect(parseMarkerLines([`::fg=${value}::`]), value).toMatchObject({
        ok: false,
        error: expect.stringContaining("must be a CSS named color"),
      });
    }
  });

  test("accepts the three hex lengths and named colours", () => {
    for (const value of ["#abc", "#aabbcc", "#aabbccdd", "rebeccapurple"]) {
      expect(parseMarkerLines([`::bg=${value}::`]), value).toMatchObject({ ok: true });
    }
  });

  test("rejects an unknown attribute and a marker without a value", () => {
    expect(parseMarkerLines(["::glow=1::"])).toMatchObject({
      ok: false,
      error: expect.stringContaining('unknown marker attribute "glow"'),
    });
    expect(parseMarkerLines(["::bg::"])).toMatchObject({
      ok: false,
      error: expect.stringContaining("unknown marker"),
    });
  });
});

describe("layout markers", () => {
  test("keeps one layout and one style marker together", () => {
    expect(parseMarkerLines(["::right::", "::bg=#0b0b0b::"])).toEqual({
      ok: true,
      marker: { layout: "right", style: { bg: "#0b0b0b" } },
    });
  });

  test("reads a layout and style attributes from one marker", () => {
    expect(parseMarkerLines(["::center size=0.8::"])).toEqual({
      ok: true,
      marker: { layout: "center", style: { size: 0.8 } },
    });
    expect(parseMarkerLines(["::right bg=#111::"])).toEqual({
      ok: true,
      marker: { layout: "right", style: { bg: "#111" } },
    });
  });

  test("counts a combined marker as the page's one style marker", () => {
    expect(parseMarkerLines(["::center size=0.8::", "::bg=#111::"])).toMatchObject({
      ok: false,
      error: expect.stringContaining("only one style marker is allowed per page"),
    });
    expect(parseMarkerLines(["::bg=#111::", "::center size=0.8::"])).toMatchObject({
      ok: false,
      error: expect.stringContaining("only one style marker is allowed per page"),
    });
  });

  test("rejects two layouts on one marker line", () => {
    expect(parseMarkerLines(["::center right::"])).toMatchObject({
      ok: false,
      error: expect.stringContaining("cannot be combined"),
    });
    expect(parseMarkerLines(["::center size=0.8::", "::title::"])).toMatchObject({
      ok: false,
      error: expect.stringContaining("cannot be combined"),
    });
  });

  test("rejects two layout markers and names both lines", () => {
    expect(parseMarkerLines(["::center::", "::title::"])).toMatchObject({
      ok: false,
      error: "::center:: cannot be combined with ::title::",
    });
  });

  test("accepts a wide layout marker", () => {
    expect(parseMarkerLines(["::wide::"])).toEqual({
      ok: true,
      marker: { layout: "wide", style: {} },
    });
  });

  test("accepts a left layout marker", () => {
    expect(parseMarkerLines(["::left::"])).toEqual({
      ok: true,
      marker: { layout: "left", style: {} },
    });
    expect(parseMarkerLines(["::left bg=#111::"])).toEqual({
      ok: true,
      marker: { layout: "left", style: { bg: "#111" } },
    });
  });

  test("rejects left combined with another layout", () => {
    expect(parseMarkerLines(["::left::", "::center::"])).toMatchObject({
      ok: false,
      error: "::left:: cannot be combined with ::center::",
    });
    expect(parseMarkerLines(["::center::", "::left::"])).toMatchObject({
      ok: false,
      error: "::center:: cannot be combined with ::left::",
    });
    expect(parseMarkerLines(["::left center::"])).toMatchObject({
      ok: false,
      error: expect.stringContaining("cannot be combined"),
    });
  });

  test("reads a wide layout with style attributes", () => {
    expect(parseMarkerLines(["::wide bg=#111::"])).toEqual({
      ok: true,
      marker: { layout: "wide", style: { bg: "#111" } },
    });
    expect(parseMarkerLines(["::wide::", "::size=0.8::"])).toEqual({
      ok: true,
      marker: { layout: "wide", style: { size: 0.8 } },
    });
  });

  test("rejects wide combined with another layout", () => {
    expect(parseMarkerLines(["::wide::", "::center::"])).toMatchObject({
      ok: false,
      error: "::wide:: cannot be combined with ::center::",
    });
    expect(parseMarkerLines(["::center::", "::wide::"])).toMatchObject({
      ok: false,
      error: "::center:: cannot be combined with ::wide::",
    });
    expect(parseMarkerLines(["::wide center::"])).toMatchObject({
      ok: false,
      error: expect.stringContaining("cannot be combined"),
    });
  });

  test("rejects a second style marker on the same page", () => {
    expect(parseMarkerLines(["::bg=#111::", "::fg=#eee::"])).toMatchObject({
      ok: false,
      error: expect.stringContaining("only one style marker is allowed per page"),
    });
  });
});

describe("colour names", () => {
  test("rejects a misspelled named colour", () => {
    expect(parseMarkerLines(["::bg=bleu::"])).toMatchObject({ ok: false });
  });

  test("rejects inherited object property names as named colours", () => {
    for (const value of ["constructor", "__proto__"]) {
      expect(parseMarkerLines([`::bg=${value}::`]), value).toMatchObject({
        ok: false,
        error: expect.stringContaining("must be a CSS named color"),
      });
    }
  });

  test("accepts a named colour in any case", () => {
    expect(parseMarkerLines(["::bg=Orange::"])).toMatchObject({ ok: true });
  });
});
