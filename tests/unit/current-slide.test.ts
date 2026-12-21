import { beforeEach, describe, expect, test } from "vitest";

import app from "../../app/server.tsx";
import {
  clearCurrentSlide,
  readCurrentSlide,
  writeCurrentSlide,
} from "../../app/lib/presentation-state.ts";
import {
  formatCurrentSlideText,
  normalizeSelection,
  parsePatch,
  parseSlideState,
} from "../../app/lib/slide-state.ts";

const post = (body: unknown) =>
  app.request("/__current-slide", {
    method: "POST",
    body: typeof body === "string" ? body : JSON.stringify(body),
    headers: { "content-type": "application/json" },
  });

describe("slide state payload", () => {
  test("accepts a deck name and a page number", () => {
    const parsed = parsePatch({ deck: "demo", page: 2 });

    expect(parsed.ok && parsed.value.deck).toBe("demo");
    expect(parsed.ok && parsed.value.selection).toBe("");
    expect(parsed.ok && parsed.value.pointer).toBeNull();
  });

  test("rejects a page below one, fractions and strings", () => {
    expect(parsePatch({ deck: "demo", page: 0 }).ok).toBe(false);
    expect(parsePatch({ deck: "demo", page: 1.5 }).ok).toBe(false);
    expect(parsePatch({ deck: "demo", page: "2" }).ok).toBe(false);
  });

  test("rejects an empty deck name and unknown keys", () => {
    expect(parsePatch({ deck: "", page: 1 }).ok).toBe(false);
    expect(parsePatch({ deck: "demo", page: 1, selector: "x" }).ok).toBe(false);
  });

  test("keeps the previous selection and pointer when they are omitted", () => {
    const previous = {
      deck: "demo",
      page: 1,
      selection: "keep",
      pointer: { x: 0.5, y: 0.5 },
      updatedAt: "2026-01-01T00:00:00.000Z",
    };
    const parsed = parsePatch({ deck: "demo", page: 3 }, previous);

    expect(parsed.ok && parsed.value.selection).toBe("keep");
    expect(parsed.ok && parsed.value.pointer).toEqual({ x: 0.5, y: 0.5 });
  });

  test("clears the selection and pointer when they are sent empty", () => {
    const previous = {
      deck: "demo",
      page: 1,
      selection: "keep",
      pointer: { x: 0.5, y: 0.5 },
      updatedAt: "2026-01-01T00:00:00.000Z",
    };
    const parsed = parsePatch({ deck: "demo", page: 2, selection: "", pointer: null }, previous);

    expect(parsed.ok && parsed.value.selection).toBe("");
    expect(parsed.ok && parsed.value.pointer).toBeNull();
  });

  test("clamps pointer coordinates and rejects non finite ones", () => {
    const parsed = parsePatch({ deck: "demo", page: 1, pointer: { x: 1.4, y: -2 } });

    expect(parsed.ok && parsed.value.pointer).toEqual({ x: 1, y: 0 });
    expect(parsePatch({ deck: "demo", page: 1, pointer: { x: Number.NaN, y: 0 } }).ok).toBe(false);
  });
});

describe("selection normalisation", () => {
  test("collapses whitespace and trims", () => {
    expect(normalizeSelection("  ここ\n\t直して  ")).toBe("ここ 直して");
  });

  test("truncates to 2000 code points", () => {
    expect([...normalizeSelection("あ".repeat(2100))]).toHaveLength(2000);
  });
});

describe("text format", () => {
  test("describes the current slide", () => {
    expect(
      formatCurrentSlideText({
        deck: "my-slides-app",
        page: 8,
        selection: "ここ直して",
        pointer: null,
        updatedAt: null,
      }),
    ).toBe("/my-slides-app #8 選択中: ここ直して");
  });

  test("omits the selection when it is empty and reports an empty state", () => {
    expect(
      formatCurrentSlideText({
        deck: "demo",
        page: 2,
        selection: "",
        pointer: null,
        updatedAt: null,
      }),
    ).toBe("/demo #2");
    expect(
      formatCurrentSlideText({
        deck: null,
        page: null,
        selection: "",
        pointer: null,
        updatedAt: null,
      }),
    ).toBe("(no current slide)");
  });
});

describe("presentation state store", () => {
  beforeEach(() => {
    clearCurrentSlide();
  });

  test("starts empty and keeps the last write", () => {
    expect(readCurrentSlide()).toBeUndefined();

    writeCurrentSlide({ deck: "demo", page: 3, selection: "", pointer: null, updatedAt: "" });
    expect(readCurrentSlide()?.page).toBe(3);
  });
});

describe("current slide endpoint", () => {
  beforeEach(() => {
    clearCurrentSlide();
  });

  test("reports an empty state as text", async () => {
    const response = await app.request("/__current-slide");

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("text/plain");
    expect(await response.text()).toBe("(no current slide)");
  });

  test("reports an empty state as json", async () => {
    const response = await app.request("/__current-slide?format=json");

    expect(await response.json()).toEqual({
      deck: null,
      page: null,
      selection: "",
      pointer: null,
      updatedAt: null,
    });
  });

  test("stores a posted slide and answers with 204", async () => {
    const created = await post({ deck: "demo", page: 4 });

    expect(created.status).toBe(204);
    expect(await (await app.request("/__current-slide")).text()).toBe("/demo #4");
    expect(
      parseSlideState(await (await app.request("/__current-slide?format=json")).json())?.page,
    ).toBe(4);
  });

  test("keeps the selection and the pointer in the json view", async () => {
    await post({
      deck: "demo",
      page: 2,
      selection: "  ここ\n直して ",
      pointer: { x: 0.42, y: 0.63 },
    });

    const state = parseSlideState(await (await app.request("/__current-slide?format=json")).json());
    expect(state?.selection).toBe("ここ 直して");
    expect(state?.pointer).toEqual({ x: 0.42, y: 0.63 });
  });

  test("sets updatedAt on the server and ignores a posted one", async () => {
    await post({ deck: "demo", page: 2, updatedAt: "1999-01-01T00:00:00.000Z" });

    const state = parseSlideState(await (await app.request("/__current-slide?format=json")).json());
    expect(state?.updatedAt).not.toBe("1999-01-01T00:00:00.000Z");
    expect(Number.isNaN(Date.parse(state?.updatedAt ?? ""))).toBe(false);
  });

  test("rejects an invalid body, a page out of range and an oversized body", async () => {
    expect((await post({ deck: "demo", page: 0 })).status).toBe(400);
    expect((await post({ deck: "demo", page: 99 })).status).toBe(400);
    expect((await post({ deck: "unknown", page: 1 })).status).toBe(400);
    expect((await post("not json")).status).toBe(400);
    expect((await post({ deck: "demo", page: 1, selection: "x".repeat(9000) })).status).toBe(400);
  });
});

describe("deck routes", () => {
  test("serves the deck root as page one", async () => {
    const response = await app.request("/demo");

    expect(response.status).toBe(200);
    expect(await response.text()).toContain('data-page="1" data-total="8"');
  });

  test("serves a page with a trailing slash", async () => {
    expect((await app.request("/demo/2/")).status).toBe(200);
  });

  test("serves the notes screen", async () => {
    const response = await app.request("/demo/notes/2/");

    expect(response.status).toBe(200);
    expect(await response.text()).toContain('class="notes"');
  });

  test("returns 404 for an unknown deck and an out of range page", async () => {
    expect((await app.request("/unknown/1/")).status).toBe(404);
    expect((await app.request("/demo/99/")).status).toBe(404);
    expect((await app.request("/demo/abc/")).status).toBe(404);
  });
});
