import { describe, expect, test } from "vitest";

import { applyReadings } from "../../app/lib/readings.ts";

describe("pronunciation dictionary", () => {
  test("replaces longer keys first", () => {
    expect(applyReadings("Hono と HonoX", { Hono: "ほのお", HonoX: "ほのおえっくす" })).toBe(
      "ほのお と ほのおえっくす",
    );
  });

  test("keeps the case", () => {
    expect(applyReadings("hono", { Hono: "ほのお" })).toBe("hono");
  });

  test("leaves unknown words untouched", () => {
    expect(applyReadings("MDX と Typst")).toBe("エムディーエックス と Typst");
  });

  test("does not replace keys inside longer ASCII words", () => {
    expect(applyReadings("CLIENT を開く")).toBe("CLIENT を開く");
    expect(applyReadings("CLICK する")).toBe("CLICK する");
    expect(applyReadings("MAIL を送る")).toBe("MAIL を送る");
    expect(applyReadings("Bunch")).toBe("Bunch");
    expect(applyReadings("foo_AI")).toBe("foo_AI");
  });

  test("replaces keys next to Japanese text", () => {
    expect(applyReadings("AIの活用")).toBe("エーアイの活用");
    expect(applyReadings("CLIツール")).toBe("しーえるあいツール");
  });

  test("replaces existing dictionary keys", () => {
    expect(applyReadings("Hono と MDX")).toBe("ほのお と エムディーエックス");
  });

  test("does not replace text introduced by a replacement", () => {
    expect(applyReadings("A", { A: "B", B: "C" })).toBe("B");
  });

  test("matches keys containing regex metacharacters literally", () => {
    expect(applyReadings("C++ を使う", { "C++": "しーぷらぷら" })).toBe("しーぷらぷら を使う");
    expect(applyReadings("axb", { "a.b": "X" })).toBe("axb");
  });

  test("leaves the text untouched for an empty dictionary", () => {
    expect(applyReadings("CLIENT", {})).toBe("CLIENT");
  });
});
