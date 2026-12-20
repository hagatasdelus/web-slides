import type { Context } from "hono";

import {
  currentSlideState,
  readCurrentSlide,
  writeCurrentSlide,
} from "../lib/presentation-state.ts";
import { formatCurrentSlideText, parsePatch } from "../lib/slide-state.ts";

export const BODY_LIMIT_BYTES = 8192;

export function currentSlideGet(c: Context) {
  const state = currentSlideState();

  if (c.req.query("format") === "json") {
    return c.json(
      {
        deck: state.deck,
        page: state.page,
        selection: state.selection,
        pointer: state.pointer,
        updatedAt: state.updatedAt,
      },
      200,
      { "cache-control": "no-store" },
    );
  }

  return c.body(formatCurrentSlideText(state), 200, {
    "content-type": "text/plain; charset=utf-8",
    "cache-control": "no-store",
  });
}

export async function currentSlidePost(c: Context, maxPage: (deck: string) => number | undefined) {
  const text = await readLimitedBody(c);

  if (text === undefined) {
    return c.json({ error: "body: too large" }, 400);
  }

  const parsed = parsePatch(readJson(text), readCurrentSlide());

  if (!parsed.ok) {
    return c.json({ error: parsed.error }, 400);
  }

  const total = maxPage(parsed.value.deck);
  if (total === undefined || parsed.value.page > total) {
    return c.json({ error: `page: out of range for deck ${parsed.value.deck}` }, 400);
  }

  writeCurrentSlide(parsed.value);

  return c.body(null, 204);
}

async function readLimitedBody(c: Context): Promise<string | undefined> {
  const declared = Number(c.req.header("content-length") ?? "0");
  if (declared > BODY_LIMIT_BYTES) {
    return undefined;
  }

  const body = c.req.raw.body;
  if (body === null) {
    return "";
  }

  const reader = body.getReader();
  const decoder = new TextDecoder();
  let text = "";
  let size = 0;

  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) {
        return text + decoder.decode();
      }

      size += value.byteLength;
      if (size > BODY_LIMIT_BYTES) {
        await reader.cancel();
        return undefined;
      }
      text += decoder.decode(value, { stream: true });
    }
  } catch {
    return undefined;
  }
}

const readJson = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
};
