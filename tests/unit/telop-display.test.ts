import { afterEach, describe, expect, test, vi } from "vitest";

import { createTelop } from "../../app/client/telop.ts";

const stubScript = (script: Record<string, string>) => {
  vi.stubGlobal("fetch", async () => ({ ok: true, json: async () => script }));
};

const fakeBand = () => {
  const line = {
    textContent: "",
    scrollWidth: 200,
    offsetWidth: 0,
    style: { animation: "", setProperty: () => {} },
  };
  const band = {
    hidden: true,
    clientWidth: 800,
    querySelector: () => line,
  };

  return { band: band as unknown as HTMLElement, line };
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("telop display flag", () => {
  test("stays hidden and ignores toggles when the display is off", async () => {
    stubScript({ "1": "first line" });
    const { band, line } = fakeBand();

    const telop = await createTelop("demo", band, false);
    if (telop === undefined) {
      throw new Error("expected a telop");
    }

    telop.update({ page: 1 });
    expect(band.hidden).toBe(true);

    telop.toggle();
    expect(band.hidden).toBe(true);

    telop.update({ rate: 1.5 });
    expect(band.hidden).toBe(true);

    expect(telop.text()).toBe("first line");
    expect(line.textContent).toBe("first line");
  });

  test("shows and toggles the band when the display is on", async () => {
    stubScript({ "1": "first line" });
    const { band, line } = fakeBand();

    const telop = await createTelop("demo", band, true);
    if (telop === undefined) {
      throw new Error("expected a telop");
    }

    telop.update({ page: 1 });
    expect(band.hidden).toBe(false);
    expect(line.textContent).toBe("first line");

    telop.toggle();
    expect(band.hidden).toBe(true);

    telop.toggle();
    expect(band.hidden).toBe(false);
  });
});
