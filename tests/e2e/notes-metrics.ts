import type { Page } from "@playwright/test";

export const measureNoteBody = (page: Page) =>
  page.evaluate(() => {
    const px = (value: string) => parseFloat(value) || 0;
    const frame = document.querySelector<HTMLElement>(
      ".notes-group:not([hidden]) .notes-frame-notes",
    )!;
    const style = getComputedStyle(frame);
    const frameRect = frame.getBoundingClientRect();
    const children = [...frame.children].filter((child) => {
      const rect = child.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0;
    });
    const first = children[0]!;
    const last = children[children.length - 1]!;
    const middle = children.length >= 3 ? children[1]! : null;
    const firstRect = first.getBoundingClientRect();
    const measurePreview = (selector: string) => {
      const panel = document.querySelector<HTMLElement>(`.notes-group:not([hidden]) ${selector}`)!;
      const previewFrame = panel.querySelector<HTMLElement>(".notes-frame")!;
      const preview = panel.querySelector<HTMLElement>(".notes-preview")!;
      const previewRect = preview.getBoundingClientRect();
      return {
        placeItems: getComputedStyle(previewFrame).placeItems,
        ratio: previewRect.width / previewRect.height,
      };
    };

    return {
      count: children.length,
      padding: {
        top: px(style.paddingTop),
        right: px(style.paddingRight),
        bottom: px(style.paddingBottom),
        left: px(style.paddingLeft),
      },
      firstTag: first.tagName,
      firstTextAlign: getComputedStyle(first).textAlign,
      firstMarginTop: px(getComputedStyle(first).marginTop),
      lastMarginBottom: px(getComputedStyle(last).marginBottom),
      middleMarginTop: middle ? px(getComputedStyle(middle).marginTop) : null,
      middleMarginBottom: middle ? px(getComputedStyle(middle).marginBottom) : null,
      topGap: firstRect.top - frameRect.top,
      leftGap: firstRect.left - frameRect.left,
      previews: {
        current: measurePreview(".notes-current"),
        next: measurePreview(".notes-next"),
      },
      frameHorizontalOverflow: frame.scrollWidth - frame.clientWidth,
      frameVerticalOverflow: frame.scrollHeight - frame.clientHeight,
      pageVerticalOverflow:
        document.documentElement.scrollHeight - document.documentElement.clientHeight,
      pageHorizontalOverflow:
        document.documentElement.scrollWidth - document.documentElement.clientWidth,
    };
  });
