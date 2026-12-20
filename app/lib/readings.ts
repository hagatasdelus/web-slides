export const READINGS: Record<string, string> = {
  Hono: "ほのお",
  Vite: "ヴィート",
  MDX: "エムディーエックス",
  Bun: "バン",
  Playwright: "プレイライト",
  Zod: "ゾッド",
  AI: "エーアイ",
  CLI: "しーえるあい",
};

const ASCII_WORD_CHAR = /^[A-Za-z0-9_]$/;

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function applyReadings(text: string, dictionary: Record<string, string> = READINGS): string {
  const keys = Object.keys(dictionary).sort((left, right) => right.length - left.length);

  if (keys.length === 0) {
    return text;
  }

  const pattern = keys
    .map((key) => {
      // \b breaks keys containing symbols like C++, so guard only ASCII word characters.
      const before = ASCII_WORD_CHAR.test(key[0] ?? "") ? "(?<![A-Za-z0-9_])" : "";
      const after = ASCII_WORD_CHAR.test(key.at(-1) ?? "") ? "(?![A-Za-z0-9_])" : "";
      return `${before}${escapeRegExp(key)}${after}`;
    })
    .join("|");

  return text.replace(new RegExp(pattern, "g"), (match) => dictionary[match] ?? match);
}
