import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import remarkMdx from "remark-mdx";
import remarkParse from "remark-parse";
import { unified } from "unified";

export type YouTubeEmbedCheckReport = {
  errors: string[];
};

const SAMPLE = `<iframe width="560" height="315" src="https://www.youtube.com/embed/0WMQPU_L5C8" title="YouTube video player"></iframe>`;

const normalize = (selector: string) => selector.replace(/\s+/g, " ").trim();
const stripCssComments = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, "");
const YOUTUBE_IFRAME_SELECTOR =
  '.slide-body iframe[src*="youtube.com/embed/"], .slide-body iframe[src*="youtube-nocookie.com/embed/"]';

const cssBodyFor = (css: string, selector: string) =>
  [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .filter(([, selectors]) => normalize(selectors ?? "") === normalize(selector))
    .map(([, , body]) => body ?? "")
    .join("\n");

type Attribute = { type: string; name?: string; value?: unknown };
type Node = { type: string; name?: string | null; attributes?: Attribute[]; children?: Node[] };

const findIframes = (node: Node): Node[] => {
  const found: Node[] = [];
  if (node.type === "mdxJsxFlowElement" && node.name === "iframe") {
    found.push(node);
  }
  for (const child of node.children ?? []) {
    found.push(...findIframes(child));
  }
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
  if (!/remarkPlugins\s*:\s*\[[\s\S]*?\bremarkYouTube\b[\s\S]*?\]/.test(viteConfig)) {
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
  const processor = unified()
    .use(remarkParse)
    .use(remarkMdx)
    .use(remarkYouTube as never);
  const parsed = processor.runSync(processor.parse(SAMPLE)) as Node;
  const iframe = findIframes(parsed)[0];
  if (iframe === undefined) {
    errors.push("remarkYouTube: the sample iframe disappeared");
    return { errors };
  }

  const attributes = iframe.attributes ?? [];
  if (attributes.some((attribute) => attribute.name === "width" || attribute.name === "height")) {
    errors.push("remarkYouTube: the sample iframe still has fixed width or height");
  }
  const loading = attributes.find((attribute) => attribute.name === "loading")?.value;
  if (loading !== "lazy") {
    errors.push("remarkYouTube: the sample iframe is not loaded lazily");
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

  console.log("check-youtube-embed ok: responsive iframe css and lazy YouTube embeds");
}

const entryPoint = process.argv[1] ? resolve(process.argv[1]) : "";
if (entryPoint === fileURLToPath(import.meta.url)) {
  await main();
}
