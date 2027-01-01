import type { DeckRegistry } from "../lib/decks.ts";
import { FIGURE_COMPONENT } from "../lib/figure.ts";
import { ARROW_COMPONENT, NOTE_COMPONENT } from "../remark-format.ts";
import { X_POST_COMPONENT } from "../lib/x-post.ts";
import { CODE_BLOCK_COMPONENT } from "../remark-code.ts";
import { Arrow } from "./arrow.tsx";
import { CodeBlock } from "./code-block.tsx";
import { DeckList } from "./deck-list.tsx";
import { Figure } from "./figure.tsx";
import { Note } from "./note.tsx";
import { Slide } from "./slide.tsx";
import { XPost } from "./x-post.tsx";

export const mdxComponents: Record<string, unknown> = {
  [ARROW_COMPONENT]: Arrow,
  [CODE_BLOCK_COMPONENT]: CodeBlock,
  [FIGURE_COMPONENT]: Figure,
  [NOTE_COMPONENT]: Note,
  [X_POST_COMPONENT]: XPost,
  Slide,
};

export const createArticleComponents = (registry: DeckRegistry): Record<string, unknown> => ({
  ...mdxComponents,
  DeckList: () => DeckList({ decks: registry.decks }),
});
