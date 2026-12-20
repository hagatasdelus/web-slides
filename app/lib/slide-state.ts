import { z } from "zod";

export const SELECTION_LIMIT = 2000;

const pointerSchema = z.object({ x: z.number().finite(), y: z.number().finite() });

export type Pointer = z.output<typeof pointerSchema>;

export type CurrentSlide = {
  deck: string;
  page: number;
  selection: string;
  pointer: Pointer | null;
  updatedAt: string;
};

export type SlideState = {
  deck: string | null;
  page: number | null;
  selection: string;
  pointer: Pointer | null;
  updatedAt: string | null;
};

export const emptySlideState = (): SlideState => ({
  deck: null,
  page: null,
  selection: "",
  pointer: null,
  updatedAt: null,
});

export type ParseResult<T> = { ok: true; value: T } | { ok: false; error: string };

const PATCH_KEYS = new Set(["deck", "page", "selection", "pointer", "updatedAt"]);

export function parsePatch(input: unknown, previous?: CurrentSlide): ParseResult<CurrentSlide> {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    return { ok: false, error: "body: expected a json object" };
  }

  const body = input as Record<string, unknown>;
  const unknown = Object.keys(body).filter((key) => !PATCH_KEYS.has(key));

  if (unknown.length > 0) {
    return { ok: false, error: `body: unknown key ${unknown.join(", ")}` };
  }

  const deck = body.deck;
  if (typeof deck !== "string" || deck === "") {
    return { ok: false, error: `deck: expected a non empty string, received ${describe(deck)}` };
  }

  const page = body.page;
  if (typeof page !== "number" || !Number.isInteger(page) || page < 1) {
    return {
      ok: false,
      error: `page: expected an integer of 1 or more, received ${describe(page)}`,
    };
  }

  const selection: ParseResult<string> =
    "selection" in body
      ? parseSelection(body.selection)
      : { ok: true, value: previous?.selection ?? "" };
  if (!selection.ok) {
    return selection;
  }

  const pointer: ParseResult<Pointer | null> =
    "pointer" in body ? parsePointer(body.pointer) : { ok: true, value: previous?.pointer ?? null };
  if (!pointer.ok) {
    return pointer;
  }

  return {
    ok: true,
    value: {
      deck,
      page,
      selection: selection.value,
      pointer: pointer.value,
      updatedAt: previous?.updatedAt ?? new Date().toISOString(),
    },
  };
}

function parseSelection(input: unknown): ParseResult<string> {
  if (typeof input !== "string") {
    return { ok: false, error: `selection: expected a string, received ${describe(input)}` };
  }

  return { ok: true, value: normalizeSelection(input) };
}

const parsePointer = (input: unknown): ParseResult<Pointer | null> => {
  if (input === null) {
    return { ok: true, value: null };
  }

  const parsed = pointerSchema.safeParse(input);

  if (!parsed.success) {
    return {
      ok: false,
      error: `pointer: expected { x, y } with finite numbers, received ${describe(input)}`,
    };
  }

  return { ok: true, value: clampPointer(parsed.data) };
};

export const clampPointer = (pointer: Pointer): Pointer => ({
  x: Math.min(1, Math.max(0, pointer.x)),
  y: Math.min(1, Math.max(0, pointer.y)),
});

const CONTROL_CHARACTER = /[\p{Cc}\s]+/gu;

export const normalizeSelection = (text: string): string =>
  [...text.replace(CONTROL_CHARACTER, " ").trim()].slice(0, SELECTION_LIMIT).join("");

export const formatCurrentSlideText = (state: SlideState): string => {
  if (state.deck === null || state.page === null) {
    return "(no current slide)";
  }

  const head = `/${state.deck} #${state.page}`;

  return state.selection === "" ? head : `${head} 選択中: ${state.selection}`;
};

const stateSchema = z.object({
  deck: z.string().nullable(),
  page: z.number().int().nullable(),
  selection: z.string(),
  pointer: pointerSchema.nullable(),
  updatedAt: z.iso.datetime().nullable(),
});

export const parseSlideState = (input: unknown): SlideState | undefined => {
  const parsed = stateSchema.safeParse(input);

  return parsed.success ? parsed.data : undefined;
};

const describe = (value: unknown): string =>
  value === undefined ? "nothing" : JSON.stringify(value);
