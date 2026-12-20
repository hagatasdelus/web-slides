export const X_POST_COMPONENT = "XPost";

const EMBED_BLOCK =
  /<blockquote\b[^>]*class="[^"]*twitter-tweet[^"]*"[^>]*>[\s\S]*?<\/blockquote>(?:\s*<script\b[^>]*widgets\.js[^>]*>\s*<\/script>)?/g;

const STATUS_LINK = /(?:x|twitter)\.com\/([^/\s"'<]+)\/status\/(\d+)(?![0-9A-Za-z_])/;

const STATUS_URL =
  /^(?:https?:\/\/)?(?:www\.|mobile\.)?(?:x|twitter)\.com\/[^/\s"'<]+\/status\/(\d+)(?![0-9A-Za-z_])/;

export function xPostSource(source: string): string {
  return rewriteOutsideFences(source);
}

const rewriteEmbeds = (text: string): string =>
  text.replace(EMBED_BLOCK, (block) => {
    const [, user, id] = STATUS_LINK.exec(block) ?? [];
    if (id === undefined) {
      return block;
    }

    return `<${X_POST_COMPONENT} url="https://x.com/${user ?? "i"}/status/${id}" />`;
  });

const FENCE_OPEN = /^\s{0,3}(`{3,}|~{3,})/;

function rewriteOutsideFences(source: string): string {
  const lines = source.split("\n");
  const out: string[] = [];
  let buffer: string[] = [];
  let fenceChar: string | undefined;
  let fenceLength = 0;

  const flush = () => {
    if (buffer.length > 0) {
      out.push(rewriteEmbeds(buffer.join("\n")));
      buffer = [];
    }
  };

  for (const line of lines) {
    const fence = FENCE_OPEN.exec(line)?.[1];

    if (fenceChar === undefined) {
      if (fence !== undefined) {
        flush();
        fenceChar = fence[0];
        fenceLength = fence.length;
        out.push(line);
      } else {
        buffer.push(line);
      }
      continue;
    }

    out.push(line);
    const closing = /^\s{0,3}(`{3,}|~{3,})\s*$/.exec(line)?.[1];
    if (closing !== undefined && closing[0] === fenceChar && closing.length >= fenceLength) {
      fenceChar = undefined;
      fenceLength = 0;
    }
  }

  flush();
  return out.join("\n");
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
