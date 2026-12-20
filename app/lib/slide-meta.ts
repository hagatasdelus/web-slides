import type { SlideLayout } from "./marker.ts";

export type SlideMeta = {
  page: number;
  layout: SlideLayout;
  bg?: string;
  fg?: string;
  size?: number;
  notes: string;
};
