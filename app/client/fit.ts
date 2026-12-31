import { fitScale } from "../lib/fit.ts";

type FitPlan = { slide: HTMLElement; fit: number; width?: number; height?: number };
type FitState = { fit: number; width: number; height: number };

export function mountSlideFit(deck: HTMLElement): void {
  const slides = [...deck.querySelectorAll<HTMLElement>(".slide")];
  if (slides.length === 0 || typeof ResizeObserver === "undefined") {
    return;
  }

  const fits = new WeakMap<HTMLElement, FitState>();

  const apply = (slide: HTMLElement, { fit, width, height }: FitPlan) => {
    if (fit === 1) {
      fits.delete(slide);
      slide.style.removeProperty("--slide-fit");
      return;
    }
    fits.set(slide, { fit, width: width ?? 0, height: height ?? 0 });
    slide.style.setProperty("--slide-fit", String(fit));
  };

  const observer = new ResizeObserver((entries) => {
    const affected = new Set<HTMLElement>();
    for (const entry of entries) {
      const slide = entry.target.closest<HTMLElement>(".slide");
      if (slide !== null && slides.includes(slide)) {
        affected.add(slide);
      }
    }

    const vertical = document.documentElement.dataset.vertical === "true";
    const plans: FitPlan[] = [];

    if (vertical) {
      for (const slide of slides) {
        if (fits.has(slide)) {
          plans.push({ slide, fit: 1 });
        }
      }
    } else {
      for (const slide of affected) {
        const previous = fits.get(slide);
        const current = previous?.fit ?? 1;
        if (!slide.classList.contains("active")) {
          if (previous !== undefined) {
            plans.push({ slide, fit: 1 });
          }
          continue;
        }

        const body = slide.querySelector<HTMLElement>(".slide-body");
        if (body === null) {
          continue;
        }
        // Embedded media keeps its own size; fitting the body as well would fight that.
        if (body.querySelector("iframe") !== null) {
          if (previous !== undefined) {
            plans.push({ slide, fit: 1 });
          }
          continue;
        }
        const slideHeight = slide.clientHeight;
        const slideWidth = slide.clientWidth;
        if (slideHeight <= 0 || slideWidth <= 0) {
          continue;
        }
        const style = getComputedStyle(slide);
        const height =
          slideHeight -
          Number.parseFloat(style.paddingTop) -
          Number.parseFloat(style.paddingBottom);
        const width =
          slideWidth - Number.parseFloat(style.paddingLeft) - Number.parseFloat(style.paddingRight);
        const content = body.scrollHeight * current;
        const next = fitScale({ available: height, content, current });
        const roomChanged =
          previous !== undefined &&
          (Math.abs(width - previous.width) > 0.5 || Math.abs(height - previous.height) > 0.5);
        if (next < current || (next > current && roomChanged)) {
          plans.push({ slide, fit: next, width, height });
        } else if (previous !== undefined && roomChanged) {
          fits.set(slide, { ...previous, width, height });
        }
      }
    }

    for (const plan of plans) {
      apply(plan.slide, plan);
    }
  });

  for (const slide of slides) {
    observer.observe(slide);
    const body = slide.querySelector<HTMLElement>(".slide-body");
    if (body === null) {
      continue;
    }
    observer.observe(body);
    for (const child of body.children) {
      observer.observe(child);
    }
  }
}
