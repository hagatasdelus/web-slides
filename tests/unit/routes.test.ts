import { describe, expect, test } from "vitest";

import { renderDeckPage } from "../../app/http/deck-page.tsx";
import { renderArticlePage } from "../../app/http/article-page.tsx";
import { renderNotFoundPage } from "../../app/http/not-found.tsx";
import { renderNotesPage } from "../../app/http/notes-page.tsx";
import { loadDecks, type RouteModule } from "../../app/lib/decks.ts";
import { notesUrl, pageUrl, parsePageParam, validateSlug } from "../../app/lib/paths.ts";

const modules = import.meta.glob("/app/routes/demo.mdx", { eager: true }) as Record<
  string,
  RouteModule
>;
const registry = loadDecks({
  ...modules,
  "/app/routes/index.mdx": {
    default: ({ components }) => {
      const DeckList = components?.DeckList as (() => unknown) | undefined;
      return DeckList?.();
    },
    __slideSource: "---\ntitle: Slides\n---\n\n<DeckList />\n",
  },
});
const deck = registry.decks.find((entry) => entry.slug === "demo");

if (deck === undefined) {
  throw new Error("the demo deck is missing from app/routes");
}

describe("page parameters", () => {
  test("accepts positive integers", () => {
    expect(parsePageParam("1")).toBe(1);
    expect(parsePageParam("42")).toBe(42);
  });

  test("rejects anything that is not a positive integer", () => {
    for (const value of ["0", "-1", "1.5", "abc", "", "01", "1e3"]) {
      expect(parsePageParam(value)).toBeUndefined();
    }
  });
});

describe("slug rules", () => {
  test("accepts lowercase words joined by hyphens", () => {
    expect(validateSlug("rails-on-bun")).toBeUndefined();
  });

  test("accepts underscores in a slug", () => {
    expect(validateSlug("machine_learning")).toBeUndefined();
  });

  test("rejects reserved slugs", () => {
    for (const slug of ["__current-slide", "notes", "static", "index"]) {
      expect(validateSlug(slug)).toContain("reserved");
    }
  });

  test("rejects uppercase and leading hyphens", () => {
    expect(validateSlug("Rails")).toBeDefined();
    expect(validateSlug("-rails")).toBeDefined();
  });
});

describe("urls", () => {
  test("always carries a trailing slash", () => {
    expect(pageUrl("demo", 2)).toBe("/demo/2/");
    expect(notesUrl("demo", 2)).toBe("/demo/notes/2/");
  });
});

describe("deck page", () => {
  test("sets title, page counter and current page", () => {
    const html = renderDeckPage(deck, 3);

    expect(html.startsWith("<!DOCTYPE html>")).toBe(true);
    expect(html).toContain("<title>Web Slide でつくる発表資料 | 3 / 8</title>");
    expect(html).toContain('data-total="8"');
    expect(html).toContain('data-page="3" data-total="8" data-mode="audience"');
  });

  test("renders the counter and the progress bar for the current page", () => {
    const html = renderDeckPage(deck, 3);

    expect(html).not.toContain('data-counter="true">3 / 8');
    expect(html).toContain('class="hud-current" data-counter-current="true">3</span>');
    expect(html).toContain('<span class="page-counter-sr">ページ目、全</span>');
    expect(html).toContain('class="hud-total" data-counter-total="true">8</span>');
    expect(html).toContain('<span class="page-counter-sr">ページ</span>');
    expect(html).toContain('data-progress="true"');
    expect(html).toContain("transform: scaleX(0.3750)");
  });

  test("does not leak speaker notes", () => {
    expect(renderDeckPage(deck, 7)).not.toContain("このページのノートはここに書く");
  });
});

describe("notes page", () => {
  test("puts the notes, Current and Next in labelled panels", () => {
    const html = renderNotesPage(deck, 6);
    const shown = visibleGroup(html, 6);

    expect(shown).toContain("コピーボタンはホバーで出る");
    expect(html).toContain('data-page="6"');
    expect(html).toContain('data-has-next="true"');
    expect(shown.match(/<section class="notes-panel/g)).toHaveLength(3);
    expect(shown).toContain(">ノート</h2>");
    expect(shown).toContain(">Current</h2>");
    expect(shown).toContain(">Next</h2>");
    expect(shown).toContain("notes-preview-next");
    expect(html).not.toContain('data-counter="true">6 / 8');
    expect(html).toContain('class="notes-page-current" data-counter-current="true">6</span>');
    expect(html).toContain('class="notes-page-total" data-counter-total="true">8</span>');
  });

  test("renders every page so the screen can page without a reload", () => {
    const html = renderNotesPage(deck, 6);
    const groups = [...html.matchAll(/<div class="notes-group" data-notes-page="(\d+)"/g)];

    expect(groups.map((match) => Number(match[1]))).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(html.match(/class="notes-group"[^>]*hidden/g)).toHaveLength(7);
  });

  test("drops the Next panel on the last page", () => {
    const html = renderNotesPage(deck, 8);
    const shown = visibleGroup(html, 8);

    expect(html).toContain('data-has-next="false"');
    expect(shown.match(/<section class="notes-panel/g)).toHaveLength(2);
    expect(shown).not.toContain("notes-preview-next");
    expect(shown).not.toContain(">Next</h2>");
  });

  test("puts the four touch controls in the notes footer with icons and semantic groups", () => {
    const footer = footerOf(renderNotesPage(deck, 6));

    expect(footer).toContain('role="group"');
    expect(footer).toContain('aria-label="ノート操作"');
    expect(actionOrderIn(footer)).toEqual(["telop", "speech", "previous", "next"]);
    expect(actionIn(footer, "telop")).toMatchObject({
      label: "テロップの表示切替",
      text: "",
      pressed: "true",
      hasDecorativeIcon: true,
      group: "broadcast",
      emphasis: "",
    });
    expect(actionIn(footer, "speech")).toMatchObject({
      label: "読み上げの開始と停止",
      text: "",
      pressed: "false",
      hasDecorativeIcon: true,
      group: "broadcast",
      emphasis: "",
    });
    expect(actionIn(footer, "previous")).toMatchObject({
      label: "前のページ",
      text: "",
      pressed: "",
      hasDecorativeIcon: true,
      group: "navigation",
      emphasis: "",
    });
    expect(actionIn(footer, "next")).toMatchObject({
      label: "次のページ",
      text: "",
      pressed: "",
      hasDecorativeIcon: true,
      group: "navigation",
      emphasis: "primary",
    });
  });

  test("hides the telop control when the deck disables telop", () => {
    const entry = { ...deck, frontmatter: { ...deck.frontmatter, telop: false } };
    const footer = footerOf(renderNotesPage(entry, 6));

    expect(actionOrderIn(footer)).toEqual(["speech", "previous", "next"]);
    expect(actionIn(footer, "speech")).toMatchObject({
      label: "読み上げの開始と停止",
      pressed: "false",
    });
  });

  test("disables the previous control on the first page and the next control on the last", () => {
    expect(actionIn(footerOf(renderNotesPage(deck, 1)), "previous").disabled).toBe(true);
    expect(actionIn(footerOf(renderNotesPage(deck, 1)), "next").disabled).toBe(false);
    expect(actionIn(footerOf(renderNotesPage(deck, 6)), "previous").disabled).toBe(false);
    expect(actionIn(footerOf(renderNotesPage(deck, 6)), "next").disabled).toBe(false);
    expect(actionIn(footerOf(renderNotesPage(deck, 8)), "previous").disabled).toBe(false);
    expect(actionIn(footerOf(renderNotesPage(deck, 8)), "next").disabled).toBe(true);
  });

  test("covers the Next preview with an invisible tap target and no visible control", () => {
    const shown = visibleGroup(renderNotesPage(deck, 6), 6);
    const nextPanel = shown.slice(shown.indexOf('<section class="notes-panel notes-next">'));

    expect(nextPanel).toContain("notes-panel notes-next");
    expect(nextPanel.match(/<button[^>]*data-notes-next-preview/g)).toHaveLength(1);
    const overlay = nextPanel.match(
      /<button(?=[^>]*class="notes-next-tap")(?=[^>]*data-notes-next-preview)(?=[^>]*aria-label="次のスライドへ")[^>]*>([\s\S]*?)<\/button>/,
    );
    expect(overlay?.[1]?.trim()).toBe("");
    expect(nextPanel).not.toContain("notes-next-cue");
    expect(nextPanel.indexOf("data-notes-next-preview")).toBeGreaterThan(
      nextPanel.indexOf("notes-preview-next"),
    );
    expect(shown.match(/data-notes-next-preview/g)).toHaveLength(1);
    expect(visibleGroup(renderNotesPage(deck, 8), 8)).not.toContain("data-notes-next-preview");
  });
});

describe("top page and not found", () => {
  test("lists the decks", () => {
    const index = registry.pages.find((page) => page.slug === "index");
    const html = renderArticlePage(index!, registry);

    expect(html).toContain('href="/demo/"');
    expect(html).toContain("Web Slide でつくる発表資料");
    expect(html).toContain("8 枚");
  });

  test("offers a way back to the top page", () => {
    expect(renderNotFoundPage(registry)).toContain('href="/"');
  });
});

function footerOf(html: string): string {
  const footer = html.match(/<footer class="notes-footer">[\s\S]*?<\/footer>/)?.[0];
  if (footer === undefined) {
    throw new Error("the notes footer is missing");
  }
  return footer;
}

function actionOrderIn(footer: string): string[] {
  return [...footer.matchAll(/data-notes-action="([^"]+)"/g)].map((match) => match[1] ?? "");
}

function actionIn(
  footer: string,
  action: string,
): {
  label: string;
  text: string;
  pressed: string;
  disabled: boolean;
  hasDecorativeIcon: boolean;
  group: string;
  emphasis: string;
} {
  const match = footer.match(
    new RegExp(`(<button([^>]*)data-notes-action="${action}"([^>]*)>)([\\s\\S]*?)</button>`),
  );
  if (match === null) {
    throw new Error(`the ${action} control is missing`);
  }
  const attributes = `${match[2]}${match[3]}`;
  const body = match[4] ?? "";
  return {
    label: /aria-label="([^"]*)"/.exec(attributes)?.[1] ?? "",
    text: body.replace(/<[^>]+>/g, "").trim(),
    pressed: /aria-pressed="([^"]*)"/.exec(attributes)?.[1] ?? "",
    disabled: /\sdisabled(?![\w-])/.test(attributes),
    hasDecorativeIcon: /<svg[^>]*aria-hidden="true"/.test(body),
    group: /data-notes-group="([^"]*)"/.exec(attributes)?.[1] ?? "",
    emphasis: /data-notes-emphasis="([^"]*)"/.exec(attributes)?.[1] ?? "",
  };
}

function visibleGroup(html: string, page: number): string {
  const start = html.indexOf(`data-notes-page="${page}"`);
  const rest = html.slice(start);
  const end = rest.indexOf('<div class="notes-group"');

  return end === -1 ? rest : rest.slice(0, end);
}
