import mdx from "@mdx-js/rollup";
import build from "@hono/vite-build/bun";
import devServer from "@hono/vite-dev-server";
import rehypeKatex from "rehype-katex";
import remarkFrontmatter from "remark-frontmatter";
import remarkMath from "remark-math";
import { defineConfig } from "vite-plus";

import { remarkFigure } from "./app/lib/figure.ts";
import { remarkCode } from "./app/remark-code.ts";
import { remarkFormat } from "./app/remark-format.ts";
import { remarkSlides } from "./app/remark-slides.ts";
import { remarkYouTube } from "./app/remark-youtube.ts";
import { validateDecksPlugin } from "./app/lib/validate-decks-plugin.ts";
import { xPostSource } from "./app/lib/x-post.ts";

const xPostPlugin = {
  name: "x-post-embed",
  enforce: "pre" as const,
  transform(source: string, id: string) {
    if (!id.endsWith(".mdx")) {
      return;
    }

    return { code: xPostSource(source), map: null };
  },
};

const mdxPlugin = {
  enforce: "pre" as const,
  ...mdx({
    jsxImportSource: "hono/jsx",
    remarkPlugins: [
      remarkMath,
      [remarkFrontmatter, ["yaml"]],
      remarkFigure,
      remarkSlides,
      remarkCode,
      remarkFormat,
      remarkYouTube,
    ],
    rehypePlugins: [[rehypeKatex, { output: "htmlAndMathml", trust: false }]],
  }),
};

const testConfig = {
  include: ["tests/**/*.test.ts", "tests/**/*.test.tsx"],
  pool: "threads" as const,
};

const clientBuild = {
  resolve: { preserveSymlinks: true },
  build: {
    outDir: "dist",
    emptyOutDir: false,
    copyPublicDir: false,
    cssCodeSplit: false,
    rollupOptions: {
      input: "app/client.ts",
      output: {
        entryFileNames: "static/client.js",
        assetFileNames: (assetInfo: { names: string[] }) =>
          assetInfo.names.some((name) => name.endsWith(".css"))
            ? "static/client.css"
            : "static/[name][extname]",
        chunkFileNames: "static/[name]-[hash].js",
      },
    },
  },
  plugins: [xPostPlugin, mdxPlugin],
  test: testConfig,
};

export default defineConfig(({ mode }) => {
  if (mode === "client") {
    return clientBuild;
  }

  return {
    resolve: { preserveSymlinks: true },
    server: {
      host: "127.0.0.1",
      // Git worktrees live under .git, so only the sensitive files stay denied.
      fs: { deny: [".env", ".env.*", "*.{crt,pem}"] },
    },
    plugins: [
      validateDecksPlugin(),
      xPostPlugin,
      mdxPlugin,
      devServer({ entry: "app/server.tsx" }),
      build({
        entry: "app/server.tsx",
        staticPaths: ["/static/*", "/images/*", "/fonts/*"],
        staticRoot: "./dist",
      }),
    ],
    test: testConfig,
  };
});
