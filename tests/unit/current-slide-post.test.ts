import { Hono } from "hono";
import { beforeEach, describe, expect, test } from "vitest";

import {
  BODY_LIMIT_BYTES,
  currentSlideGet,
  currentSlidePost,
} from "../../app/http/current-slide.ts";
import { clearCurrentSlide, currentSlideState } from "../../app/lib/presentation-state.ts";

const pages = new Map([
  ["demo", 7],
  ["short", 2],
]);

const app = new Hono();

app.get("/__current-slide", currentSlideGet);
app.post("/__current-slide", (c) => currentSlidePost(c, (deck) => pages.get(deck)));

const post = (body: unknown) =>
  app.request("/__current-slide", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });

beforeEach(() => {
  clearCurrentSlide();
});

describe("current slide post", () => {
  test("stores the page of a deck", async () => {
    const response = await post({ deck: "demo", page: 3, selection: "", pointer: null });

    expect(response.status).toBe(204);
    expect(await response.text()).toBe("");
    expect(currentSlideState()).toMatchObject({
      deck: "demo",
      page: 3,
      selection: "",
      pointer: null,
    });
  });

  test("stamps the update time on the server", async () => {
    const response = await post({ deck: "demo", page: 1, updatedAt: "1999-01-01T00:00:00.000Z" });

    expect(response.status).toBe(204);
    expect(currentSlideState().updatedAt).not.toBe("1999-01-01T00:00:00.000Z");
    expect(Date.parse(currentSlideState().updatedAt ?? "")).toBeGreaterThan(Date.now() - 60_000);
  });

  test("keeps the selection and the pointer that were not sent", async () => {
    await post({ deck: "demo", page: 1, selection: "  引用  ", pointer: { x: 0.5, y: 0.25 } });
    await post({ deck: "demo", page: 2 });

    expect(currentSlideState()).toMatchObject({
      page: 2,
      selection: "引用",
      pointer: { x: 0.5, y: 0.25 },
    });
  });

  test("accepts a pointer outside of the stage", async () => {
    await post({ deck: "demo", page: 1, pointer: { x: -1, y: 4 } });

    expect(currentSlideState().pointer).toEqual({ x: 0, y: 1 });
  });

  test("rejects a page past the end of the deck", async () => {
    const response = await post({ deck: "short", page: 3 });

    expect(response.status).toBe(400);
    expect(await response.text()).toContain("short");
  });

  test("rejects an unknown deck", async () => {
    const response = await post({ deck: "nope", page: 1 });

    expect(response.status).toBe(400);
  });

  test("rejects a page that is not a positive integer", async () => {
    for (const page of [0, 1.5, -1, "2", null]) {
      const response = await post({ deck: "demo", page });

      expect(response.status, String(page)).toBe(400);
    }
  });

  test("rejects an unknown key", async () => {
    const response = await post({ deck: "demo", page: 1, colour: "red" });

    expect(response.status).toBe(400);
    expect(await response.text()).toContain("colour");
  });

  test("rejects a body that is not json", async () => {
    expect((await post("not json")).status).toBe(400);
  });

  test("rejects a body that is too large", async () => {
    const response = await post({ deck: "demo", page: 1, selection: "a".repeat(BODY_LIMIT_BYTES) });

    expect(response.status).toBe(400);
    expect(await response.text()).toContain("large");
  });

  test("rejects an oversized body that arrives in chunks without a length", async () => {
    const chunk = new TextEncoder().encode("a".repeat(BODY_LIMIT_BYTES));
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(chunk);
        controller.enqueue(chunk);
        controller.close();
      },
    });
    const response = await app.request("/__current-slide", {
      method: "POST",
      body,
      duplex: "half",
      headers: { "content-type": "application/json" },
    } as RequestInit);

    expect(response.status).toBe(400);
    expect(await response.text()).toContain("large");
  });

  test("reads a body that arrives in chunks", async () => {
    const chunks = ['{"deck":"demo",', '"page":3}'].map((part) => new TextEncoder().encode(part));
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        for (const chunk of chunks) {
          controller.enqueue(chunk);
        }
        controller.close();
      },
    });
    const response = await app.request("/__current-slide", {
      method: "POST",
      body,
      duplex: "half",
      headers: { "content-type": "application/json" },
    } as RequestInit);

    expect(response.status).toBe(204);
  });

  test("reports the stored slide as text and as json", async () => {
    await post({ deck: "demo", page: 4, selection: "引用" });

    const text = await app.request("/__current-slide");
    expect(text.headers.get("content-type")).toContain("text/plain");
    expect(await text.text()).toBe("/demo #4 選択中: 引用");

    const json = await (await app.request("/__current-slide?format=json")).json();
    expect(json).toMatchObject({ deck: "demo", page: 4, selection: "引用" });
  });

  test("reports nothing before the first update", async () => {
    const response = await app.request("/__current-slide");

    expect(await response.text()).toBe("(no current slide)");
  });
});
