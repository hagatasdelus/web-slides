import { fitScale } from "../lib/fit.ts";

type FitPlan = { slide: HTMLElement; fit: number };

export function mountSlideFit(deck: HTMLElement): void {
  const slides = [...deck.querySelectorAll<HTMLElement>(".slide")];
  if (slides.length === 0 || typeof ResizeObserver === "undefined") {
    return;
  }

  const fits = new WeakMap<HTMLElement, number>();

  const apply = (slide: HTMLElement, fit: number) => {
    fits.set(slide, fit);
    if (fit === 1) {
      slide.style.removeProperty("--slide-fit");
      return;
    }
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
        if ((fits.get(slide) ?? 1) !== 1) {
          plans.push({ slide, fit: 1 });
        }
      }
    } else {
      for (const slide of affected) {
        const current = fits.get(slide) ?? 1;
        if (!slide.classList.contains("active")) {
          if (current !== 1) {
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
          if (current !== 1) {
            plans.push({ slide, fit: 1 });
          }
          continue;
        }
        const slideHeight = slide.clientHeight;
        if (slideHeight <= 0) {
          continue;
        }
        const style = getComputedStyle(slide);
        const available =
          slideHeight -
          Number.parseFloat(style.paddingTop) -
          Number.parseFloat(style.paddingBottom);
        const content = body.scrollHeight * current;
        const next = fitScale({ available, content, current });
        if (next !== current) {
          plans.push({ slide, fit: next });
        }
      }
    }

    for (const { slide, fit } of plans) {
      apply(slide, fit);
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
