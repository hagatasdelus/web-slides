import { fitScale } from "../lib/fit.ts";

type FitPhase = "measuring" | "settling" | "settled";
type FitBox = { width: number; height: number };
type FitState = {
  fit: number;
  phase: FitPhase;
  remeasured: boolean;
  box?: FitBox;
  content?: number;
};
type FitPlan =
  | { kind: "reset"; slide: HTMLElement }
  | {
      kind: "remeasure";
      slide: HTMLElement;
      remeasured: boolean;
      content?: number;
    }
  | {
      kind: "fit";
      slide: HTMLElement;
      fit: number;
      box: FitBox;
      remeasured: boolean;
      content?: number;
    };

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

  const apply = (
    slide: HTMLElement,
    { fit, box, remeasured, content }: Extract<FitPlan, { kind: "fit" }>,
  ) => {
    if (fit === 1) {
      reset(slide);
      return;
    }
    fits.set(slide, { fit, phase: "settling", remeasured, box, content });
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
        const box = {
          width:
            slideWidth -
            Number.parseFloat(style.paddingLeft) -
            Number.parseFloat(style.paddingRight),
          height:
            slideHeight -
            Number.parseFloat(style.paddingTop) -
            Number.parseFloat(style.paddingBottom),
        };
        const scrollHeight = body.scrollHeight;

        if (state?.phase === "settling") {
          const current = state.fit;
          const next = fitScale({
            available: box.height,
            content: scrollHeight * current,
            current,
          });
          const boxChanged =
            state.box !== undefined &&
            (Math.abs(box.width - state.box.width) > 0.5 ||
              Math.abs(box.height - state.box.height) > 0.5);
          const contentChanged =
            state.content !== undefined && Math.abs(scrollHeight - state.content) > 1;
          if (next < current) {
            plans.push({ kind: "fit", slide, fit: next, box, remeasured: false });
          } else if (next > current) {
            if (boxChanged || contentChanged) {
              plans.push({ kind: "remeasure", slide, remeasured: false });
            } else if (!state.remeasured) {
              plans.push({
                kind: "remeasure",
                slide,
                remeasured: true,
                content: scrollHeight,
              });
            } else {
              state.phase = "settled";
              state.box = box;
              state.content = scrollHeight;
            }
          } else {
            state.phase = "settled";
            state.box = box;
            state.content = scrollHeight;
          }
          continue;
        }

        const remeasured = state?.phase === "measuring" ? state.remeasured : false;
        const content = state?.phase === "measuring" ? state.content : undefined;
        const next = fitScale({ available: box.height, content: scrollHeight, current: 1 });
        if (next < 1) {
          plans.push({ kind: "fit", slide, fit: next, box, remeasured, content });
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
          content: plan.content,
        });
        if (hasFitProperty(plan.slide)) {
          plan.slide.style.removeProperty("--slide-fit");
        }
      } else {
        apply(plan.slide, plan);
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
