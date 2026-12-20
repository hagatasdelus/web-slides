import bash from "shiki/langs/bash.mjs";
import css from "shiki/langs/css.mjs";
import javascript from "shiki/langs/javascript.mjs";
import json from "shiki/langs/json.mjs";
import markdown from "shiki/langs/markdown.mjs";
import tsx from "shiki/langs/tsx.mjs";
import typescript from "shiki/langs/typescript.mjs";
import { createJavaScriptRegexEngine } from "shiki/engine/javascript";
import { createHighlighterCoreSync, type HighlighterCore } from "shiki/core";
import githubDark from "shiki/themes/github-dark.mjs";
import githubLight from "shiki/themes/github-light.mjs";

const LANGS = [typescript, tsx, javascript, bash, json, markdown, css];

let highlighter: HighlighterCore | undefined;

const ready = (): HighlighterCore => {
  highlighter ??= createHighlighterCoreSync({
    themes: [githubLight, githubDark],
    langs: LANGS,
    engine: createJavaScriptRegexEngine(),
  });

  return highlighter;
};

export function highlightCode(code: string, lang: string): string | undefined {
  if (lang === "" || !ready().getLoadedLanguages().includes(lang)) {
    return undefined;
  }

  return ready().codeToHtml(code, {
    lang,
    themes: { light: "github-light", dark: "github-dark" },
    defaultColor: false,
  });
}
