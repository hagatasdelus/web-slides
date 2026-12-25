import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import type { Root } from "mdast";
import type { MdxJsxFlowElement } from "mdast-util-mdx-jsx";
import remarkMdx from "remark-mdx";
import remarkParse from "remark-parse";
import { unified } from "unified";
import { visit } from "unist-util-visit";

export type YouTubeEmbedCheckReport = {
  errors: string[];
};

const SAMPLE = `<iframe width="560" height="315" src="https://www.youtube.com/embed/0WMQPU_L5C8" title="YouTube video player"></iframe>`;
const RIGHT_DECK = `---\ntitle: test\nslide: true\n---\n\n::right::\n\n## 見出し\n\n${SAMPLE}\n`;

const normalize = (selector: string) => selector.replace(/\s+/g, " ").trim();
const stripCssComments = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, "");
const YOUTUBE_IFRAME_SELECTOR = ".slide-body iframe[data-youtube-embed]";

const activeArrayContent = (source: string, property: string): string | undefined => {
  const start = new RegExp(`\\b${property}\\s*:\\s*\\[`).exec(source);
  if (start === null) {
    return undefined;
  }

  let index = start.index + start[0].length;
  let depth = 1;
  let content = "";

  while (index < source.length && depth > 0) {
    const char = source[index] ?? "";
    const next = source[index + 1] ?? "";

    if (char === "/" && next === "/") {
      index += 2;
      while (index < source.length && source[index] !== "\n") {
        index += 1;
      }
      continue;
    }
    if (char === "/" && next === "*") {
      index += 2;
      while (index < source.length && !(source[index] === "*" && source[index + 1] === "/")) {
        index += 1;
      }
      index += 2;
      continue;
    }
    if (char === '"' || char === "'" || char === "`") {
      const quote = char;
      index += 1;
      while (index < source.length && source[index] !== quote) {
        if (source[index] === "\\") {
          index += 1;
        }
        index += 1;
      }
      index += 1;
      content += " ";
      continue;
    }
    if (char === "[") {
      depth += 1;
    }
    if (char === "]") {
      depth -= 1;
    }
    if (depth > 0) {
      content += char;
    }
    index += 1;
  }

  return depth === 0 ? content : undefined;
};

const cssBodyFor = (css: string, selector: string) =>
  [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .filter(([, selectors]) => normalize(selectors ?? "") === normalize(selector))
    .map(([, , body]) => body ?? "")
    .join("\n");

const findIframes = (tree: Root): MdxJsxFlowElement[] => {
  const found: MdxJsxFlowElement[] = [];
  visit(tree, "mdxJsxFlowElement", (node) => {
    if (node.name === "iframe") {
      found.push(node);
    }
  });
  return found;
};

export async function checkYouTubeEmbed(root: string): Promise<YouTubeEmbedCheckReport> {
  const errors: string[] = [];
  const css = stripCssComments(readFileSync(join(root, "app/slide.css"), "utf8"));
  const iframeCss = cssBodyFor(css, YOUTUBE_IFRAME_SELECTOR);

  for (const declaration of [
    "width: 100%;",
    "height: auto;",
    "aspect-ratio: 16 / 9;",
    "border: 0;",
  ]) {
    if (!iframeCss.includes(declaration)) {
      errors.push(`app/slide.css: ${YOUTUBE_IFRAME_SELECTOR} is missing ${declaration}`);
    }
  }

  const viteConfig = readFileSync(join(root, "vite.config.ts"), "utf8");
  const remarkPlugins = activeArrayContent(viteConfig, "remarkPlugins");
  if (remarkPlugins === undefined || !/\bremarkYouTube\b/.test(remarkPlugins)) {
    errors.push("vite.config.ts: the MDX pipeline does not register remarkYouTube");
  }

  const pluginPath = join(root, "app/remark-youtube.ts");
  if (!existsSync(pluginPath)) {
    errors.push("app/remark-youtube.ts: the YouTube embed transform is missing");
    return { errors };
  }

  const { remarkYouTube } = (await import(pathToFileURL(pluginPath).href)) as {
    remarkYouTube: unknown;
  };
  const slideSample = `<Slide page="1">\n\n${SAMPLE}\n\n</Slide>\n`;
  const processor = unified()
    .use(remarkParse)
    .use(remarkMdx)
    .use(remarkYouTube as never);
  const parsed = processor.runSync(processor.parse(slideSample)) as Root;
  const iframe = findIframes(parsed)[0];
  if (iframe === undefined) {
    errors.push("remarkYouTube: the sample iframe disappeared");
    return { errors };
  }

  const attributes = iframe.attributes;
  if (
    attributes.some(
      (attribute) =>
        "name" in attribute && (attribute.name === "width" || attribute.name === "height"),
    )
  ) {
    errors.push("remarkYouTube: the sample iframe still has fixed width or height");
  }
  const loading = attributes.find(
    (attribute) => "name" in attribute && attribute.name === "loading",
  )?.value;
  if (loading !== "lazy") {
    errors.push("remarkYouTube: the sample iframe is not loaded lazily");
  }
  const marker = attributes.find(
    (attribute) => "name" in attribute && attribute.name === "data-youtube-embed",
  )?.value;
  if (marker !== "true") {
    errors.push("remarkYouTube: the sample iframe is not marked for responsive sizing");
  }

  const { isEmbedNode } = (await import(pathToFileURL(join(root, "app/lib/figure.ts")).href)) as {
    isEmbedNode: (node: MdxJsxFlowElement) => boolean;
  };
  const { parseDeck } = (await import(pathToFileURL(join(root, "app/lib/parse-deck.ts")).href)) as {
    parseDeck: (source: string) => { pages: { marker: { layout: string } }[] };
  };

  if (!isEmbedNode(iframe)) {
    errors.push("app/lib/figure.ts: isEmbedNode does not recognize a raw iframe embed");
  }
  try {
    const parsedDeck = parseDeck(RIGHT_DECK);
    if (parsedDeck.pages[0]?.marker.layout !== "right") {
      errors.push("app/lib/parse-deck.ts: ::right:: marker was not parsed");
    }
  } catch (error) {
    errors.push(
      `app/lib/parse-deck.ts: ::right:: rejected a YouTube iframe: ${error instanceof Error ? error.message : String(error)}`,
    );
  }

  return { errors };
}

async function main(): Promise<void> {
  const root = fileURLToPath(new URL("..", import.meta.url));
  const report = await checkYouTubeEmbed(root);

  if (report.errors.length > 0) {
    for (const error of report.errors) {
      console.error(`error: ${error}`);
    }
    process.exit(1);
  }

  console.log(
    "check-youtube-embed ok: responsive iframe css, lazy YouTube embeds and ::right:: validation",
  );
}

const entryPoint = process.argv[1] ? resolve(process.argv[1]) : "";
if (entryPoint === fileURLToPath(import.meta.url)) {
  await main();
}
