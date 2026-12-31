import { fitScale } from "../lib/fit.ts";

type FitPhase = "measuring" | "settling" | "settled";
type FitState = { fit: number; phase: FitPhase; remeasured: boolean };
type FitPlan =
  | { kind: "reset"; slide: HTMLElement }
  | { kind: "remeasure"; slide: HTMLElement; remeasured: boolean }
  | { kind: "fit"; slide: HTMLElement; fit: number; remeasured: boolean };

export function mountSlideFit(deck: HTMLElement): void {
  const slides = [...deck.querySelectorAll<HTMLElement>(".slide")];
  if (slides.length === 0 || typeof ResizeObserver === "undefined") {
    return;
  }

  const fits = new WeakMap<HTMLElement, FitState>();

  const hasFitProperty = (slide: HTMLElement) => slide.style.getPropertyValue("--slide-fit") !== "";

  const reset = (slide: HTMLElement) => {
    fits.delete(slide);
    if (hasFitProperty(slide)) {
      slide.style.removeProperty("--slide-fit");
    }
  };

  const apply = (slide: HTMLElement, fit: number, remeasured: boolean) => {
    if (fit === 1) {
      reset(slide);
      return;
    }
    fits.set(slide, { fit, phase: "settling", remeasured });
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
        if (fits.has(slide) || hasFitProperty(slide)) {
          plans.push({ kind: "reset", slide });
        }
      }
    } else {
      for (const slide of affected) {
        const state = fits.get(slide);
        if (!slide.classList.contains("active")) {
          if (state !== undefined || hasFitProperty(slide)) {
            plans.push({ kind: "reset", slide });
          }
          continue;
        }

        const body = slide.querySelector<HTMLElement>(".slide-body");
        if (body === null) {
          continue;
        }
        // Embedded media keeps its own size; fitting the body as well would fight that.
        if (body.querySelector("iframe") !== null) {
          if (state !== undefined || hasFitProperty(slide)) {
            plans.push({ kind: "reset", slide });
          }
          continue;
        }

        // A change after settling may need more room, so measure again at natural size.
        if (state?.phase === "settled") {
          plans.push({ kind: "remeasure", slide, remeasured: false });
          continue;
        }

        const slideHeight = slide.clientHeight;
        const slideWidth = slide.clientWidth;
        if (slideHeight <= 0 || slideWidth <= 0) {
          continue;
        }
        const style = getComputedStyle(slide);
        const available =
          slideHeight -
          Number.parseFloat(style.paddingTop) -
          Number.parseFloat(style.paddingBottom);
        const scrollHeight = body.scrollHeight;

        if (state?.phase === "settling") {
          const current = state.fit;
          const next = fitScale({
            available,
            content: scrollHeight * current,
            current,
          });
          if (next < current) {
            plans.push({ kind: "fit", slide, fit: next, remeasured: state.remeasured });
          } else if (next > current && !state.remeasured) {
            plans.push({ kind: "remeasure", slide, remeasured: true });
          } else {
            state.phase = "settled";
          }
          continue;
        }

        const remeasured = state?.phase === "measuring" ? state.remeasured : false;
        const next = fitScale({ available, content: scrollHeight, current: 1 });
        if (next < 1) {
          plans.push({ kind: "fit", slide, fit: next, remeasured });
        } else {
          fits.delete(slide);
        }
      }
    }

    for (const plan of plans) {
      if (plan.kind === "reset") {
        reset(plan.slide);
      } else if (plan.kind === "remeasure") {
        fits.set(plan.slide, {
          fit: 1,
          phase: "measuring",
          remeasured: plan.remeasured,
        });
        if (hasFitProperty(plan.slide)) {
          plan.slide.style.removeProperty("--slide-fit");
        }
      } else {
        apply(plan.slide, plan.fit, plan.remeasured);
      }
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
