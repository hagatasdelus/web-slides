export const X_POST_COMPONENT = "XPost";

const EMBED_BLOCK =
  /<blockquote\b[^>]*class="[^"]*twitter-tweet[^"]*"[^>]*>[\s\S]*?<\/blockquote>(?:\s*<script\b[^>]*widgets\.js[^>]*>\s*<\/script>)?/g;

const STATUS_LINK = /(?:x|twitter)\.com\/([^/\s"'<]+)\/status\/(\d+)(?![0-9A-Za-z_])/;

const STATUS_URL =
  /^(?:https?:\/\/)?(?:www\.|mobile\.)?(?:x|twitter)\.com\/[^/\s"'<]+\/status\/(\d+)(?![0-9A-Za-z_])/;

export type XPostSourceWithLineMap = {
  source: string;
  lineMap: number[];
};

export function xPostSourceWithLineMap(source: string): XPostSourceWithLineMap {
  const { text, lineMap } = rewriteOutsideFences(source);
  return { source: text, lineMap };
}

export function xPostSource(source: string): string {
  return xPostSourceWithLineMap(source).source;
}

const rewriteEmbed = (block: string): string => {
  const [, user, id] = STATUS_LINK.exec(block) ?? [];
  if (id === undefined) {
    return block;
  }

  return `<${X_POST_COMPONENT} url="https://x.com/${user ?? "i"}/status/${id}" />`;
};

type LineMappedText = {
  text: string;
  lineMap: number[];
};

const LINE_BREAK = /\r\n|\r|\n/;

const countLineBreaks = (text: string): number => {
  let count = 0;
  for (let index = 0; index < text.length; index += 1) {
    if (text[index] === "\r") {
      count += 1;
      if (text[index + 1] === "\n") {
        index += 1;
      }
    } else if (text[index] === "\n") {
      count += 1;
    }
  }
  return count;
};

function rewriteEmbedsWithLineMap(text: string, startLine: number): LineMappedText {
  if (text === "") {
    return { text: "", lineMap: [startLine] };
  }

  const lines: string[] = [];
  const lineMap: number[] = [];
  const append = (piece: string, pieceStartLine: number): void => {
    if (piece === "") {
      return;
    }
    const parts = piece.split(LINE_BREAK);
    parts.forEach((part, index) => {
      const line = pieceStartLine + index;
      if (lines.length === 0) {
        lines.push(part);
        lineMap.push(line);
      } else if (index === 0) {
        lines[lines.length - 1] = (lines[lines.length - 1] ?? "") + part;
      } else {
        lines.push(part);
        lineMap.push(line);
      }
    });
  };

  let cursor = 0;
  for (const match of text.matchAll(new RegExp(EMBED_BLOCK.source, EMBED_BLOCK.flags))) {
    const index = match.index ?? 0;
    const block = match[0];
    append(text.slice(cursor, index), startLine + countLineBreaks(text.slice(0, cursor)));
    append(rewriteEmbed(block), startLine + countLineBreaks(text.slice(0, index)));
    cursor = index + block.length;
  }
  append(text.slice(cursor), startLine + countLineBreaks(text.slice(0, cursor)));

  return { text: lines.join("\n"), lineMap };
}

const FENCE_OPEN = /^\s{0,3}(`{3,}|~{3,})/;

function rewriteOutsideFences(source: string): LineMappedText {
  const lines = source.split(LINE_BREAK);
  const outLines: string[] = [];
  const lineMap: number[] = [];
  let buffer: string[] = [];
  let bufferStart = 0;
  let fenceChar: string | undefined;
  let fenceLength = 0;

  const flush = () => {
    if (buffer.length === 0) {
      return;
    }
    const mapped = rewriteEmbedsWithLineMap(buffer.join("\n"), bufferStart + 1);
    outLines.push(...mapped.text.split("\n"));
    lineMap.push(...mapped.lineMap);
    buffer = [];
  };

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index] ?? "";
    const fence = FENCE_OPEN.exec(line)?.[1];

    if (fenceChar === undefined) {
      if (fence !== undefined) {
        flush();
        fenceChar = fence[0];
        fenceLength = fence.length;
        outLines.push(line);
        lineMap.push(index + 1);
      } else {
        if (buffer.length === 0) {
          bufferStart = index;
        }
        buffer.push(line);
      }
      continue;
    }

    outLines.push(line);
    lineMap.push(index + 1);
    const closing = /^\s{0,3}(`{3,}|~{3,})\s*$/.exec(line)?.[1];
    if (closing !== undefined && closing[0] === fenceChar && closing.length >= fenceLength) {
      fenceChar = undefined;
      fenceLength = 0;
    }
  }

  flush();
  return { text: outLines.join("\n"), lineMap };
}

export function xPostStatusId(url: string): string | undefined {
  return STATUS_URL.exec(url)?.[1];
}

export function xPostEmbedUrl(statusId: string): string {
  return `https://platform.x.com/embed/Tweet.html?id=${statusId}&dnt=true&conversation=none`;
}

export const EMBED_ORIGINS = ["https://platform.x.com", "https://platform.twitter.com"];

export const EMBED_DEFAULT_SIZE: EmbedSize = { width: 550, height: 617 };

export type EmbedSize = { width: number; height: number };

export type EmbedReport = EmbedSize & { statusId: string };

const RESIZE_METHOD = "twttr.private.resize";

const usable = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value) && value > 0;

export function readEmbedSize(message: unknown): EmbedReport | undefined {
  const envelope = (message as Record<string, unknown> | null)?.["twttr.embed"] as
    | Record<string, unknown>
    | undefined;

  if (envelope === null || typeof envelope !== "object" || envelope.method !== RESIZE_METHOD) {
    return undefined;
  }

  const params = Array.isArray(envelope.params) ? envelope.params[0] : undefined;
  const size = params as
    | { width?: unknown; height?: unknown; data?: { tweet_id?: unknown } }
    | undefined;
  const statusId = size?.data?.tweet_id;

  if (!usable(size?.width) || !usable(size?.height) || typeof statusId !== "string") {
    return undefined;
  }

  return { statusId, width: size.width, height: size.height };
}

export function fitEmbed({
  natural,
  available,
}: {
  natural: EmbedSize;
  available: EmbedSize;
}): EmbedSize & { scale: number } {
  const room = Math.min(available.width / natural.width, available.height / natural.height);

  if (!Number.isFinite(room) || room <= 0) {
    return { ...natural, scale: 1 };
  }

  const scale = Math.min(1, room);

  return { width: natural.width * scale, height: natural.height * scale, scale };
}

export const EARLY_REPORTS_KEY = "__xPostReports";

export type EmbedMessage = { origin: string; data: unknown };

export const EARLY_REPORT_SCRIPT = `window.${EARLY_REPORTS_KEY}=[];addEventListener("message",function(event){if(window.${EARLY_REPORTS_KEY}){window.${EARLY_REPORTS_KEY}.push({origin:event.origin,data:event.data})}})`;

export function takeEarlyReports(target: unknown): EmbedMessage[] {
  const store = target as Record<string, unknown> | null;
  const messages = store?.[EARLY_REPORTS_KEY];

  if (store !== null && typeof store === "object") {
    store[EARLY_REPORTS_KEY] = null;
  }

  return Array.isArray(messages) ? (messages as EmbedMessage[]) : [];
}
