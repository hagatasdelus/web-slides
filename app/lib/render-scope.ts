import type { Frontmatter } from "./schema.ts";
import type { SlideMeta } from "./slide-meta.ts";

export type SlideRenderMode = "audience" | "preview";

export type RenderScope = {
  mode: SlideRenderMode;
  current: number;
  slides: readonly SlideMeta[];
  frontmatter: Frontmatter;
  only?: readonly number[];
};

let scope: RenderScope | undefined;

export function runInRenderScope<T>(next: RenderScope, render: () => T): T {
  const previous = scope;
  scope = next;
  try {
    return render();
  } finally {
    scope = previous;
  }
}

export function renderScopeOrUndefined(): RenderScope | undefined {
  return scope;
}

export function renderScope(): RenderScope {
  if (scope === undefined) {
    throw new Error("a slide was rendered outside of runInRenderScope");
  }
  return scope;
}
