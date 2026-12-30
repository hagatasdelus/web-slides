import { describe, expect, test } from "vitest";

import { validateRouteSources } from "../../app/lib/validate-routes.ts";

const deck = (title: string) => `---\ntitle: ${title}\nslide: true\n---\n\n# ${title}\n`;
const page = (title: string) => `---\ntitle: ${title}\n---\n\n# ${title}\n`;

describe("validateRouteSources", () => {
  test("accepts decks and pages together", () => {
    expect(() =>
      validateRouteSources({
        "app/routes/index.mdx": page("トップ"),
        "app/routes/demo.mdx": deck("デモ"),
      }),
    ).not.toThrow();
  });

  test("names the file, the key and the expected type", () => {
    const invalid = "---\ntitle: 123\nslide: true\n---\n\n# bad\n";

    expect(() => validateRouteSources({ "app/routes/bad.mdx": invalid })).toThrow(
      /app\/routes\/bad\.mdx: title: .*expected string, received number/,
    );
  });

  test("rejects a reserved deck slug", () => {
    expect(() => validateRouteSources({ "app/routes/notes.mdx": deck("ノート") })).toThrow(
      /slug "notes" is reserved/,
    );
  });

  test("rejects a deck that uses the index slug", () => {
    expect(() => validateRouteSources({ "app/routes/index.mdx": deck("トップ") })).toThrow(
      /slug "index" is reserved/,
    );
  });

  test("rejects deck slugs that differ only in case", () => {
    expect(() =>
      validateRouteSources({
        "app/routes/demo.mdx": deck("デモ"),
        "app/routes/Demo.mdx": deck("デモ2"),
      }),
    ).toThrow(/duplicate deck slug "demo" in app\/routes\/demo\.mdx, app\/routes\/Demo\.mdx/);
  });

  test("rejects a page whose marker is out of range", () => {
    const broken = "---\ntitle: デモ\nslide: true\n---\n\n::size=5::\n\n# 大きすぎる\n";

    expect(() => validateRouteSources({ "app/routes/broken.mdx": broken })).toThrow(
      /size must be a number between 0.5 and 3.0/,
    );
  });

  test("rejects a page-slide marker mistake", () => {
    const broken = "---\ntitle: デモ\nslide: true\n---\n\n::right::\n\n# 画像なし\n";

    expect(() => validateRouteSources({ "app/routes/broken.mdx": broken })).toThrow(
      /::right:: requires an image or an embedded post \(or an iframe\)/,
    );
  });

  test("accepts an embedded post as the right column", () => {
    const source =
      '---\ntitle: デモ\nslide: true\n---\n\n::right::\n\n# 左に文章\n\n<XPost url="https://x.com/user/status/1234567890" />\n';

    expect(() => validateRouteSources({ "app/routes/demo.mdx": source })).not.toThrow();
  });

  test("accepts a YouTube iframe embed as the right column", () => {
    const source =
      '---\ntitle: デモ\nslide: true\n---\n\n::right::\n\n# 左に文章\n\n<iframe\n  width="560"\n  height="315"\n  src="https://www.youtube.com/embed/0WMQPU_L5C8"\n  title="YouTube video player"\n  allowfullscreen\n></iframe>\n';

    expect(() => validateRouteSources({ "app/routes/demo.mdx": source })).not.toThrow();
  });

  test("rejects a left marker without media", () => {
    const broken = "---\ntitle: デモ\nslide: true\n---\n\n::left::\n\n# 画像なし\n";

    expect(() => validateRouteSources({ "app/routes/broken.mdx": broken })).toThrow(
      /::left:: requires an image or an embedded post \(or an iframe\) on the page/,
    );
  });

  test("rejects left combined with another layout", () => {
    const broken = "---\ntitle: デモ\nslide: true\n---\n\n::left::\n\n::center::\n\n# 両方\n";

    expect(() => validateRouteSources({ "app/routes/broken.mdx": broken })).toThrow(
      /::left:: cannot be combined with ::center::/,
    );
  });

  test.each([
    ["an image", "![図](/images/sample.svg)"],
    ["an embedded post", '<XPost url="https://x.com/user/status/1234567890" />'],
    [
      "a YouTube iframe embed",
      '<iframe\n  width="560"\n  height="315"\n  src="https://www.youtube.com/embed/0WMQPU_L5C8"\n  title="YouTube video player"\n  allowfullscreen\n></iframe>',
    ],
  ])("accepts %s as the left column", (_label, media) => {
    const source = `---\ntitle: デモ\nslide: true\n---\n\n::left::\n\n# 右に文章\n\n${media}\n`;

    expect(() => validateRouteSources({ "app/routes/demo.mdx": source })).not.toThrow();
  });
});

describe("routes that are not slide decks", () => {
  test("accepts a page whose body starts with a slide marker", () => {
    const article = "---\ntitle: 記事\n---\n\n::right::\n\n# 画像なし\n";

    expect(() => validateRouteSources({ "app/routes/article.mdx": article })).not.toThrow();
  });

  test("rejects a page that shadows a reserved path", () => {
    expect(() => validateRouteSources({ "app/routes/__current-slide.mdx": page("予約") })).toThrow(
      /slug "__current-slide" is reserved/,
    );
  });

  test("rejects a page whose slug is not lowercase", () => {
    expect(() => validateRouteSources({ "app/routes/About.mdx": page("自己紹介") })).toThrow(
      /slug "About" must match/,
    );
  });
});
