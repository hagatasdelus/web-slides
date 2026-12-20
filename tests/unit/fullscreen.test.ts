import { afterEach, describe, expect, test, vi } from "vitest";

import { toggleFullscreen } from "../../app/client/fullscreen.ts";

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

const installDocument = (value: {
  fullscreenElement?: unknown;
  requestFullscreen?: () => Promise<void>;
  exitFullscreen?: () => Promise<void>;
}) => {
  vi.stubGlobal("document", {
    fullscreenElement: value.fullscreenElement ?? null,
    documentElement: { requestFullscreen: value.requestFullscreen },
    exitFullscreen: value.exitFullscreen ?? (() => Promise.resolve()),
  });
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("fullscreen", () => {
  test("asks the document to go fullscreen", () => {
    const requestFullscreen = vi.fn(() => Promise.resolve());
    installDocument({ requestFullscreen });

    toggleFullscreen();

    expect(requestFullscreen).toHaveBeenCalledOnce();
  });

  test("leaves fullscreen when it is already on", () => {
    const exitFullscreen = vi.fn(() => Promise.resolve());
    installDocument({ fullscreenElement: {}, exitFullscreen });

    toggleFullscreen();

    expect(exitFullscreen).toHaveBeenCalledOnce();
  });

  test("stays quiet when the browser has no fullscreen api", () => {
    installDocument({});

    expect(() => toggleFullscreen()).not.toThrow();
  });

  test("reports a refused request instead of raising", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    installDocument({ requestFullscreen: () => Promise.reject(new Error("not allowed")) });

    toggleFullscreen();
    await flush();

    expect(warn).toHaveBeenCalledOnce();
  });

  test("reports a refused exit instead of raising", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    installDocument({
      fullscreenElement: {},
      exitFullscreen: () => Promise.reject(new Error("no")),
    });

    toggleFullscreen();
    await flush();

    expect(warn).toHaveBeenCalledOnce();
  });
});
