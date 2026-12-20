import type { Child } from "hono/jsx";

import { EARLY_REPORT_SCRIPT } from "../lib/x-post.ts";

export type ShellProps = {
  title: string;
  description?: string;
  theme?: "dark" | "light";
  telop?: boolean;
  staticMode?: boolean;
  children?: Child;
};

export function Shell({
  title,
  description,
  theme = "dark",
  telop = false,
  staticMode = false,
  children,
}: ShellProps) {
  return (
    <html lang="ja" data-theme={theme} data-telop={String(telop)} data-static={String(staticMode)}>
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <title>{title}</title>
        {description === undefined || description === "" ? (
          <></>
        ) : (
          <meta name="description" content={description} />
        )}
        <link
          rel="stylesheet"
          href={import.meta.env.DEV ? DEV_STYLESHEET : assetHref("client.css")}
        />
        <script dangerouslySetInnerHTML={{ __html: EARLY_REPORT_SCRIPT }} />
      </head>
      <body>
        {children}
        <script
          type="module"
          src={import.meta.env.DEV ? "/app/client.ts" : assetHref("client.js")}
        />
      </body>
    </html>
  );
}

const assetHref = (name: string): string => `/static/${name}`;

const DEV_STYLESHEET = "/app/slide.css";
