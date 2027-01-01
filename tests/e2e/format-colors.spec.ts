import type { Page } from "@playwright/test";

import { relativeLuminance, type Rgb } from "../../app/lib/contrast.ts";
import { expect, test } from "./fixtures.ts";
import { openPresenter } from "./helpers.ts";

const style = (page: Page, selector: string, property: string) =>
  page
    .locator(selector)
    .first()
    .evaluate((element, name) => getComputedStyle(element).getPropertyValue(name), property);

const rgb = (value: string) => {
  const hex = /^#([0-9a-f]{6})$/i.exec(value.trim())?.[1];
  if (hex === undefined) {
    return value.trim();
  }

  const channel = (offset: number) => Number.parseInt(hex.slice(offset, offset + 2), 16);
  return `rgb(${channel(0)}, ${channel(2)}, ${channel(4)})`;
};

type Rgba = Rgb & { a: number };

const parseComputedColor = (value: string): Rgba => {
  const rgbMatch = /^rgba?\(([^)]+)\)$/i.exec(value.trim());
  if (rgbMatch !== null) {
    const parts = rgbMatch[1]!
      .split(/[\s,/]+/)
      .filter(Boolean)
      .map(Number);
    if (parts.length >= 3 && !parts.slice(0, 3).some(Number.isNaN)) {
      return { r: parts[0]!, g: parts[1]!, b: parts[2]!, a: parts[3] ?? 1 };
    }
  }

  const srgbMatch = /^color\(srgb\s+([^)]+)\)$/i.exec(value.trim());
  if (srgbMatch !== null) {
    const parts = srgbMatch[1]!
      .split(/[\s/]+/)
      .filter(Boolean)
      .map(Number);
    if (parts.length >= 3 && !parts.slice(0, 3).some(Number.isNaN)) {
      return {
        r: Math.round(parts[0]! * 255),
        g: Math.round(parts[1]! * 255),
        b: Math.round(parts[2]! * 255),
        a: parts[3] ?? 1,
      };
    }
  }

  throw new Error(`unsupported computed color: ${value}`);
};

const blendOver = (foreground: Rgba, background: Rgba): Rgb => ({
  r: Math.round(foreground.r * foreground.a + background.r * (1 - foreground.a)),
  g: Math.round(foreground.g * foreground.a + background.g * (1 - foreground.a)),
  b: Math.round(foreground.b * foreground.a + background.b * (1 - foreground.a)),
});

const contrastBetween = (foregroundValue: string, backgroundValue: string): number => {
  const background = parseComputedColor(backgroundValue);
  const foreground = parseComputedColor(foregroundValue);
  const effectiveForeground = foreground.a < 1 ? blendOver(foreground, background) : foreground;
  const light = relativeLuminance(effectiveForeground);
  const dark = relativeLuminance(background);
  const [high, low] = light >= dark ? [light, dark] : [dark, light];

  return (high + 0.05) / (low + 0.05);
};

const measureArrow = (page: Page, rootSelector = ".slide.active") =>
  page.evaluate((selector) => {
    const root = document.querySelector(selector);
    if (root === null) {
      throw new Error(`root element not found: ${selector}`);
    }
    const arrow = root.querySelector(".arrow");
    if (arrow === null) {
      throw new Error(`arrow element not found inside ${selector}`);
    }

    const slideBody = root.querySelector(".slide-body") ?? root;
    const parent = arrow.parentElement;
    const arrowStyle = getComputedStyle(arrow);
    const bodyStyle = getComputedStyle(slideBody);
    const rootStyle = getComputedStyle(root);
    const bodyBg = getComputedStyle(document.body).backgroundColor;
    const effectiveBg =
      rootStyle.backgroundColor === "rgba(0, 0, 0, 0)" ||
      rootStyle.backgroundColor === "transparent"
        ? bodyBg
        : rootStyle.backgroundColor;

    const svg = arrow.querySelector<SVGSVGElement>("svg.arrow-icon");
    const path = svg?.querySelector("path") ?? null;
    const svgRect = svg?.getBoundingClientRect() ?? null;
    const textEl = arrow.querySelector(".arrow-text");
    const textRect = textEl?.getBoundingClientRect() ?? null;
    const fontSize = Number.parseFloat(arrowStyle.fontSize);

    let strokeWidthPx = 0;
    let strokeLinecap: string | null = null;
    let strokeLinejoin: string | null = null;
    if (svg !== null) {
      const shape = path ?? svg;
      const shapeStyle = getComputedStyle(shape);
      strokeLinecap = shapeStyle.strokeLinecap;
      strokeLinejoin = shapeStyle.strokeLinejoin;
      const rawStrokeWidth = Number.parseFloat(shapeStyle.strokeWidth);
      const viewBox = svg.viewBox.baseVal;
      if (
        Number.isFinite(rawStrokeWidth) &&
        viewBox.width > 0 &&
        svgRect !== null &&
        svgRect.width > 0
      ) {
        const scale = Math.min(svgRect.width / viewBox.width, svgRect.height / viewBox.height);
        strokeWidthPx = rawStrokeWidth * scale;
      }
    }

    let verticalCenterOffsetRatio: number | null = null;
    if (parent !== null) {
      const targetRect = svgRect ?? arrow.getBoundingClientRect();
      const textNode = [...parent.childNodes].find(
        (node) => node.nodeType === Node.TEXT_NODE && (node.textContent?.trim().length ?? 0) > 0,
      );
      if (textNode !== undefined && textNode.textContent !== null) {
        const trimmed = textNode.textContent.trim();
        const idx = textNode.textContent.indexOf(trimmed[0]!);
        const range = document.createRange();
        range.setStart(textNode, idx);
        range.setEnd(textNode, idx + 1);
        const charRect = range.getBoundingClientRect();
        if (charRect.height > 0) {
          const targetCenter = targetRect.top + targetRect.height / 2;
          const charCenter = charRect.top + charRect.height / 2;
          verticalCenterOffsetRatio = (targetCenter - charCenter) / fontSize;
        }
      }
    }

    let lineHeightWithArrow: number | null = null;
    let lineHeightWithoutArrow: number | null = null;
    if (parent !== null) {
      lineHeightWithArrow = parent.getBoundingClientRect().height;
      const sibling = [...(parent.parentElement?.children ?? [])].find(
        (element) =>
          element !== parent &&
          element.tagName === parent.tagName &&
          element.querySelector(".arrow") === null &&
          element.getBoundingClientRect().height > 0 &&
          element.getBoundingClientRect().height < fontSize * 2.5,
      );
      if (sibling !== undefined) {
        lineHeightWithoutArrow = sibling.getBoundingClientRect().height;
      }
    }

    let selectionText: string | null = null;
    if (parent !== null) {
      const range = document.createRange();
      range.selectNodeContents(parent);
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
      selectionText = selection?.toString() ?? "";
      selection?.removeAllRanges();
    }

    return {
      outerHTML: arrow.outerHTML,
      textContent: arrow.textContent,
      arrowColor: arrowStyle.color,
      bodyColor: bodyStyle.color,
      effectiveBg,
      hasSvg: svg !== null,
      svgAriaHidden: svg?.getAttribute("aria-hidden") ?? null,
      svgWidth: svgRect?.width ?? 0,
      svgWidthEm: svgRect !== null && fontSize > 0 ? svgRect.width / fontSize : 0,
      svgHeightEm: svgRect !== null && fontSize > 0 ? svgRect.height / fontSize : 0,
      strokeWidthEm: fontSize > 0 ? strokeWidthPx / fontSize : 0,
      strokeLinecap,
      strokeLinejoin,
      textHiddenOk:
        textEl !== null && textRect !== null && textRect.width <= 1.5 && textRect.height <= 1.5,
      verticalCenterOffsetRatio,
      lineHeightWithArrow,
      lineHeightWithoutArrow,
      selectionText,
    };
  }, rootSelector);

test("paints bold text with the strong colour", async ({ page }) => {
  await page.goto("/demo/2/");

  const strong = page.locator(".slide.active strong").first();
  await expect(strong).toBeVisible();

  expect(await style(page, ".slide.active strong", "color")).toBe(
    rgb(await style(page, ".deck", "--strong")),
  );
});

test("draws the annotation smaller than the body text", async ({ page }) => {
  await page.goto("/demo/2/");

  const note = page.locator(".slide.active .note").first();
  await expect(note).toBeVisible();

  const noteSize = Number.parseFloat(await style(page, ".slide.active .note", "font-size"));
  const bodySize = Number.parseFloat(await style(page, ".slide.active .slide-body", "font-size"));

  expect(noteSize).toBeLessThan(bodySize);
});

test("fades the arrow instead of painting it like the text", async ({ page }) => {
  await page.goto("/demo/2/");

  const arrow = page.locator(".slide.active .arrow").first();
  await expect(arrow).toBeVisible();

  expect(await style(page, ".slide.active .arrow", "color")).not.toBe(
    await style(page, ".slide.active .slide-body", "color"),
  );
});

test("renders the arrow as a thick rounded SVG while keeping selection text intact", async ({
  page,
}) => {
  await openPresenter(page, "/demo/2/");
  await page.evaluate(() => document.fonts.ready);

  const measured = await measureArrow(page);

  expect(measured.hasSvg).toBe(true);
  expect(measured.svgAriaHidden).toBe("true");
  expect(measured.textContent).toBe("→");
  expect(measured.textHiddenOk).toBe(true);
  expect(measured.strokeLinecap).toBe("round");
  expect(measured.strokeLinejoin).toBe("round");
  expect(measured.svgWidthEm).toBeGreaterThanOrEqual(0.85);
  expect(measured.svgWidthEm).toBeLessThanOrEqual(1.4);
  expect(measured.svgHeightEm).toBeGreaterThanOrEqual(0.55);
  expect(measured.svgHeightEm).toBeLessThanOrEqual(1.05);
  expect(measured.strokeWidthEm).toBeGreaterThanOrEqual(0.105);
  expect(measured.strokeWidthEm).toBeLessThanOrEqual(0.18);
  expect(Math.abs(measured.verticalCenterOffsetRatio ?? 1)).toBeLessThanOrEqual(0.12);
  expect(
    Math.abs((measured.lineHeightWithArrow ?? 0) - (measured.lineHeightWithoutArrow ?? 0)),
  ).toBeLessThanOrEqual(2);
  expect(measured.selectionText).toContain("→");
  expect(measured.selectionText).not.toContain("\n");
  await expect(page.locator("code .arrow, pre .arrow")).toHaveCount(0);
});

test("scales the body text and arrow SVG with the size marker", async ({ page }) => {
  await openPresenter(page, "/demo/2/");
  await page.evaluate(() => document.fonts.ready);

  const size = async () =>
    Number.parseFloat(await style(page, ".slide.active .slide-body", "font-size"));
  const beforeSize = await size();
  const beforeArrow = await measureArrow(page);

  await page.locator(".slide.active").evaluate((element) => {
    (element as HTMLElement).style.setProperty("--slide-size", "1.5");
  });

  const afterSize = await size();
  const afterArrow = await measureArrow(page);

  expect(afterSize).toBeGreaterThan(beforeSize * 1.4);
  expect(beforeArrow.svgWidth).toBeGreaterThan(0);
  expect(afterArrow.svgWidth / beforeArrow.svgWidth).toBeGreaterThanOrEqual(1.4);
  expect(afterArrow.svgWidth / beforeArrow.svgWidth).toBeLessThanOrEqual(1.6);
});

test("keeps arrow contrast readable across themes and custom backgrounds", async ({ page }) => {
  await openPresenter(page, "/demo/2/");
  await page.evaluate(() => document.fonts.ready);

  const scenarios = [
    { name: "dark", theme: "dark", bg: null, fg: null },
    { name: "light", theme: "light", bg: null, fg: null },
    { name: "white custom slide", theme: "dark", bg: "#ffffff", fg: "#000000" },
    { name: "purple custom slide", theme: "dark", bg: "#1b1030", fg: "#ffffff" },
  ] as const;

  for (const scenario of scenarios) {
    await page.locator(".slide.active").evaluate((element, current) => {
      document.documentElement.dataset.theme = current.theme;
      const target = element as HTMLElement;
      if (current.bg === null) {
        target.style.removeProperty("--slide-bg");
      } else {
        target.style.setProperty("--slide-bg", current.bg);
      }
      if (current.fg === null) {
        target.style.removeProperty("--slide-fg");
      } else {
        target.style.setProperty("--slide-fg", current.fg);
      }
    }, scenario);

    const measured = await measureArrow(page);
    expect(measured.arrowColor, scenario.name).not.toBe(measured.bodyColor);
    expect(
      contrastBetween(measured.arrowColor, measured.effectiveBg),
      scenario.name,
    ).toBeGreaterThanOrEqual(4.5);
  }
});

test("styles custom arrows in notes preview, light table, notes annotations, and article pages", async ({
  page,
}) => {
  await openPresenter(page, "/demo/2/");
  await page.evaluate(() => document.fonts.ready);
  const renderedArrowHtml = (await measureArrow(page)).outerHTML;

  const noteColors = await page.evaluate((arrowHtml) => {
    const note = document.querySelector(".slide.active .note");
    if (note === null) {
      throw new Error("note element not found");
    }
    const probe = document.createElement("span");
    probe.innerHTML = arrowHtml;
    note.appendChild(probe);
    const arrow = probe.querySelector(".arrow");
    if (arrow === null) {
      throw new Error("probed arrow not found");
    }
    const colors = {
      noteColor: getComputedStyle(note).color,
      arrowColor: getComputedStyle(arrow).color,
    };
    probe.remove();
    return colors;
  }, renderedArrowHtml);
  expect(noteColors.arrowColor).toBe(noteColors.noteColor);

  await page.keyboard.press("o");
  await expect(page.locator(".light-table")).toBeVisible();
  const lightTable = await measureArrow(page, '.light-table-frame .slide[data-page="2"]');
  expect(lightTable.hasSvg).toBe(true);
  expect(lightTable.svgAriaHidden).toBe("true");
  expect(lightTable.svgWidthEm).toBeGreaterThanOrEqual(0.85);
  expect(lightTable.svgWidthEm).toBeLessThanOrEqual(1.4);
  expect(contrastBetween(lightTable.arrowColor, lightTable.effectiveBg)).toBeGreaterThanOrEqual(
    4.5,
  );

  await openPresenter(page, "/demo/notes/2/");
  await page.evaluate(() => document.fonts.ready);
  const notesPreview = await measureArrow(
    page,
    ".notes-group:not([hidden]) .notes-current .notes-preview .slide",
  );
  expect(notesPreview.hasSvg).toBe(true);
  expect(notesPreview.svgAriaHidden).toBe("true");
  expect(notesPreview.svgWidthEm).toBeGreaterThanOrEqual(0.85);
  expect(notesPreview.svgWidthEm).toBeLessThanOrEqual(1.4);
  expect(contrastBetween(notesPreview.arrowColor, notesPreview.effectiveBg)).toBeGreaterThanOrEqual(
    4.5,
  );

  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate((arrowHtml) => {
    const article = document.querySelector(".article-body");
    if (article === null) {
      throw new Error("article-body not found");
    }
    const paragraph = document.createElement("p");
    paragraph.id = "arrow-article-probe";
    paragraph.innerHTML = `入力 ${arrowHtml} 出力`;
    article.appendChild(paragraph);
  }, renderedArrowHtml);
  const articleArrow = await measureArrow(page, "#arrow-article-probe");
  expect(articleArrow.hasSvg).toBe(true);
  expect(articleArrow.textHiddenOk).toBe(true);
  expect(articleArrow.svgWidthEm).toBeGreaterThanOrEqual(0.85);
  expect(articleArrow.svgWidthEm).toBeLessThanOrEqual(1.4);
  expect(articleArrow.arrowColor).not.toBe(articleArrow.bodyColor);
  expect(contrastBetween(articleArrow.arrowColor, articleArrow.effectiveBg)).toBeGreaterThanOrEqual(
    4.5,
  );
  expect(articleArrow.selectionText).toContain("→");
  expect(articleArrow.selectionText).not.toContain("\n");
});
