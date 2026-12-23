import { describe, expect, test } from "vitest";

import { parseDeck, DeckParseError } from "../../app/lib/parse-deck.ts";
import {
  EARLY_REPORT_SCRIPT,
  fitEmbed,
  readEmbedSize,
  takeEarlyReports,
  xPostEmbedUrl,
  xPostSource,
  xPostSourceWithLineMap,
  xPostStatusId,
} from "../../app/lib/x-post.ts";

const pasted = `<blockquote class="twitter-tweet"><p lang="ja" dir="ltr">これはテスト用の投稿です。

サンプル本文</p>&mdash; Example (@example) <a href="https://x.com/example/status/1234567890123456789?ref_src=twsrc%5Etfw">November 13, 2026</a></blockquote>
<script async src="https://platform.x.com/widgets.js" charset="utf-8"></script>`;

const POST_ID = "1234567890123456789";

const deck = (body: string) => `---\ntitle: t\nslide: true\n---\n\n${body}\n`;

describe("a pasted X embed", () => {
  test("becomes an XPost element that names the post", () => {
    expect(xPostSource(pasted)).toBe(
      '<XPost url="https://x.com/example/status/1234567890123456789" />',
    );
  });

  test("keeps the text around it", () => {
    const source = `## やってたこと\n\n${pasted}\n\n-# 補足`;

    expect(xPostSource(source)).toBe(
      '## やってたこと\n\n<XPost url="https://x.com/example/status/1234567890123456789" />\n\n-# 補足',
    );
  });

  test("becomes the element on every page that has one", () => {
    const source = deck(`${pasted}\n\n---\n\n${pasted.replace("example", "someone")}`);

    expect(xPostSource(source).match(/<XPost /g)).toHaveLength(2);
  });

  test("leaves a quote that names no post alone", () => {
    const source = '<blockquote class="twitter-tweet">no link here</blockquote>';

    expect(xPostSource(source)).toBe(source);
  });

  test("does not rewrite an embed example inside a fenced code block", () => {
    const fenced = "```html\n" + pasted + "\n```";

    expect(xPostSource(fenced)).toBe(fenced);
  });

  test("rewrites embeds outside a fence but not the ones inside it", () => {
    const source = pasted + "\n\n```\n" + pasted + "\n```\n\n" + pasted;

    expect(xPostSource(source).match(/<XPost /g)).toHaveLength(2);
  });

  test("maps rewritten lines back to CR and CRLF source lines", () => {
    for (const ending of ["\r", "\r\n"]) {
      const source = ["a", pasted, "b"].join(ending);
      const mapped = xPostSourceWithLineMap(source);

      expect(mapped.source).toBe(`a\n<XPost url="https://x.com/example/status/${POST_ID}" />\nb`);
      expect(mapped.lineMap).toEqual([1, 2, 6]);
    }
  });
});

describe("an X post url", () => {
  test("carries the status id", () => {
    for (const url of [
      "https://x.com/example/status/1234567890123456789",
      "https://twitter.com/example/status/1234567890123456789?s=20",
      "https://mobile.x.com/example/status/1234567890123456789",
    ]) {
      expect(xPostStatusId(url)).toBe("1234567890123456789");
    }
  });

  test("rejects a url without a status", () => {
    for (const url of ["https://x.com/example", "", "https://example.com/status/1"]) {
      expect(xPostStatusId(url)).toBeUndefined();
    }
  });

  test("maps to the embed frame X serves", () => {
    expect(xPostEmbedUrl("1234567890123456789")).toBe(
      "https://platform.x.com/embed/Tweet.html?id=1234567890123456789&dnt=true&conversation=none",
    );
  });
});

describe("a deck that opens with an X post", () => {
  test("is parsed without asking the author to rewrite it", () => {
    const parsed = parseDeck(deck(pasted));

    expect(parsed.pages).toHaveLength(1);
    expect(parsed.pages[0]?.content).toHaveLength(1);
  });

  test("keeps an unwritable url as an author error", () => {
    expect(() => parseDeck(deck('<XPost url="https://x.com/example" />'))).toThrow(DeckParseError);
    expect(() => parseDeck(deck('<XPost url="https://x.com/example" />'))).toThrow(
      /\/status\/<id>/,
    );
  });
});

const resize = (width: unknown, height: unknown, data: unknown = { tweet_id: POST_ID }) => ({
  "twttr.embed": {
    jsonrpc: "2.0",
    method: "twttr.private.resize",
    id: "embed-0",
    params: [{ width, height, data }],
  },
});

describe("the size an embed reports", () => {
  test("reads the size the embed page sends", () => {
    expect(readEmbedSize(resize(550, 617))).toEqual({ statusId: POST_ID, width: 550, height: 617 });
  });

  test("ignores the other messages of the embed protocol", () => {
    for (const method of [
      "twttr.private.initialized",
      "twttr.private.results",
      "twttr.private.rendered",
    ]) {
      expect(
        readEmbedSize({ "twttr.embed": { method, params: [{ width: 550, height: 617 }] } }),
      ).toBeUndefined();
    }
  });

  test("ignores a report that does not give a usable size", () => {
    for (const message of [
      resize(undefined, 617),
      resize(550, undefined),
      resize(0, 617),
      resize(550, -1),
      resize("550", "617"),
      resize(Number.NaN, 617),
      { "twttr.embed": { method: "twttr.private.resize", params: [] } },
      { "twttr.embed": { method: "twttr.private.resize", params: [{}] } },
      {},
      null,
      undefined,
      "twttr.private.resize",
    ]) {
      expect(readEmbedSize(message)).toBeUndefined();
    }
  });

  test("ignores a report that names no post", () => {
    expect(readEmbedSize(resize(550, 617, {}))).toBeUndefined();
  });
});

describe("fitting an embed into the slide", () => {
  const natural = { width: 550, height: 617 };

  test("keeps the post at its own size when it fits", () => {
    expect(fitEmbed({ natural, available: { width: 1075, height: 640 } })).toEqual({
      width: 550,
      height: 617,
      scale: 1,
    });
  });

  test("shrinks to the height that is left", () => {
    const fitted = fitEmbed({ natural, available: { width: 1075, height: 308.5 } });

    expect(fitted.height).toBeCloseTo(308.5, 5);
    expect(fitted.width).toBeCloseTo(275, 5);
    expect(fitted.scale).toBeCloseTo(0.5, 5);
  });

  test("shrinks to the width that is left", () => {
    const fitted = fitEmbed({ natural, available: { width: 330, height: 640 } });

    expect(fitted.width).toBeCloseTo(330, 5);
    expect(fitted.scale).toBeCloseTo(0.6, 5);
  });

  test("never enlarges the post past its own size", () => {
    expect(fitEmbed({ natural, available: { width: 5000, height: 5000 } }).scale).toBe(1);
  });

  test("keeps the shape of the post when it shrinks", () => {
    for (const available of [
      { width: 330, height: 640 },
      { width: 200, height: 120 },
      { width: 60, height: 900 },
    ]) {
      const fitted = fitEmbed({ natural, available });

      expect(fitted.width / fitted.height).toBeCloseTo(natural.width / natural.height, 5);
    }
  });

  test("leaves the post alone when there is no room to measure", () => {
    for (const available of [
      { width: 0, height: 0 },
      { width: 1075, height: 0 },
    ]) {
      expect(fitEmbed({ natural, available })).toEqual({ width: 550, height: 617, scale: 1 });
    }
  });
});

describe("the reports a page catches before the client starts", () => {
  const harness = () => {
    const window = {} as Record<string, unknown>;
    const handlers: ((event: { origin: string; data: unknown }) => void)[] = [];
    const addEventListener = (
      _: string,
      handler: (event: { origin: string; data: unknown }) => void,
    ) => {
      handlers.push(handler);
    };

    new Function("window", "addEventListener", EARLY_REPORT_SCRIPT)(window, addEventListener);

    const arrive = (origin: string, data: unknown) => {
      for (const handler of handlers) {
        handler({ origin, data });
      }
    };

    return { window, arrive };
  };

  test("keeps what arrives while the client is still loading", () => {
    const { window, arrive } = harness();

    arrive("https://platform.x.com", { "twttr.embed": {} });

    expect(takeEarlyReports(window)).toEqual([
      { origin: "https://platform.x.com", data: { "twttr.embed": {} } },
    ]);
  });

  test("stops recording once the client has taken them", () => {
    const { window, arrive } = harness();

    arrive("https://platform.x.com", { first: true });
    expect(takeEarlyReports(window)).toHaveLength(1);

    arrive("https://platform.x.com", { second: true });

    expect(takeEarlyReports(window), "a taken buffer does not start recording again").toEqual([]);
  });
});

describe("post urls", () => {
  test("rejects a status id followed by more word characters", () => {
    expect(xPostStatusId("https://x.com/someone/status/123abc")).toBeUndefined();
    expect(xPostStatusId("https://x.com/someone/status/123abc?s=20")).toBeUndefined();
  });

  test("accepts a status id followed by a path or a query", () => {
    expect(xPostStatusId("https://x.com/someone/status/123?s=20")).toBe("123");
    expect(xPostStatusId("https://x.com/someone/status/123/photo/1")).toBe("123");
  });
});

describe("deck validation of an embedded post", () => {
  const deckWith = (element: string) =>
    `---\ntitle: Deck\nslide: true\n---\n\n# One\n\n${element}\n`;

  test("rejects a post without a url", () => {
    expect(() => parseDeck(deckWith("<XPost />"))).toThrow(DeckParseError);
  });

  test("rejects a post whose status id runs into word characters", () => {
    expect(() =>
      parseDeck(deckWith('<XPost url="https://x.com/someone/status/123abc" />')),
    ).toThrow(DeckParseError);
  });

  test("accepts a post with a status url", () => {
    expect(() =>
      parseDeck(deckWith('<XPost url="https://x.com/someone/status/123" />')),
    ).not.toThrow();
  });

  test("rejects a bad post nested in a list item", () => {
    expect(() => parseDeck(deckWith('- <XPost url="https://example.com/1" />'))).toThrow(
      DeckParseError,
    );
  });

  test("rejects a bad post nested in a wrapper element", () => {
    expect(() =>
      parseDeck(deckWith('<div>\n\n<XPost url="https://example.com/1" />\n\n</div>')),
    ).toThrow(DeckParseError);
  });

  test("accepts a good post nested in a wrapper element", () => {
    expect(() =>
      parseDeck(deckWith('<div>\n\n<XPost url="https://x.com/someone/status/123" />\n\n</div>')),
    ).not.toThrow();
  });
});
