import type { Child } from "hono/jsx";

import { slideSurfaceFor } from "../lib/contrast.ts";
import { renderScope } from "../lib/render-scope.ts";
import type { SlideMeta } from "../lib/slide-meta.ts";
import { TitleImage, TitleSlide } from "./title-slide.tsx";

export type SlideProps = {
  page: string;
  children?: Child;
};

export function Slide({ page: pageAttribute, children }: SlideProps) {
  const scope = renderScope();
  const page = Number(pageAttribute);
  const meta = scope.slides[page - 1];

  if (meta === undefined || (scope.only !== undefined && !scope.only.includes(page))) {
    return <></>;
  }

  const classes = [
    "slide",
    meta.layout === "default" ? "" : meta.layout,
    scope.mode === "preview" || page === scope.current ? "active" : "",
  ]
    .filter(Boolean)
    .join(" ");
  const surface =
    meta.bg === undefined ? undefined : slideSurfaceFor(meta.bg, scope.frontmatter.theme);

  return (
    <section
      class={classes}
      data-page={page}
      data-layout={meta.layout}
      data-surface={surface}
      style={styleOf(meta)}
      {...(scope.mode === "preview" ? { inert: true } : {})}
    >
      <div class="slide-body">
        {meta.layout === "title" ? <TitleSlide frontmatter={scope.frontmatter} /> : children}
      </div>
      {meta.layout === "title" ? <TitleImage image={scope.frontmatter.image} /> : null}
    </section>
  );
}

function styleOf(meta: SlideMeta): string | undefined {
  const declarations = [
    meta.bg === undefined ? undefined : `--slide-bg: ${meta.bg}`,
    meta.fg === undefined ? undefined : `--slide-fg: ${meta.fg}`,
    meta.size === undefined ? undefined : `--slide-size: ${meta.size}`,
  ].filter((declaration): declaration is string => declaration !== undefined);

  return declarations.length === 0 ? undefined : declarations.join("; ");
}
