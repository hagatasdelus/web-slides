import type { Child } from "hono/jsx";

export type CodeBlockProps = {
  code: string;
  lang?: string;
  html?: string;
};

export function CodeBlock({ code, lang, html }: CodeBlockProps) {
  const language = lang === undefined || lang === "" ? "text" : lang;

  return (
    <div class="code-block" data-lang={language}>
      <button type="button" class="code-copy">
        コピー
      </button>
      <span class="code-copy-status" role="status"></span>
      {html === undefined ? (
        <pre>
          <code class={`language-${language}`}>{code}</code>
        </pre>
      ) : (
        ((<div class="code-highlight" dangerouslySetInnerHTML={{ __html: html }} />) as Child)
      )}
    </div>
  );
}
