import { afterEach, describe, expect, test, vi } from "vitest";

import { createSpeech } from "../../app/client/speech.ts";

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

type FakeUtteranceInstance = {
  text: string;
  lang: string;
  rate: number;
  voice: unknown;
  addEventListener: () => void;
};

const installSpeech = () => {
  const spoken: string[] = [];
  const calls: string[] = [];

  class FakeUtterance {
    text: string;
    lang = "";
    rate = 1;
    voice: unknown;

    constructor(text: string) {
      this.text = text;
      spoken.push(text);
    }

    addEventListener() {}
  }

  const synthesis = {
    speaking: false,
    speak(utterance: FakeUtteranceInstance) {
      calls.push(`speak:${utterance.text}`);
      this.speaking = true;
    },
    cancel() {
      calls.push("cancel");
      this.speaking = false;
    },
    getVoices() {
      return [{ lang: "ja-JP" }];
    },
  };

  vi.stubGlobal("window", { speechSynthesis: synthesis });
  vi.stubGlobal("SpeechSynthesisUtterance", FakeUtterance);

  return { spoken, calls, synthesis };
};

const installAudio = () => {
  const played: string[] = [];
  const paused: string[] = [];

  class FakeAudio {
    src: string;

    constructor(src: string) {
      this.src = src;
    }

    addEventListener() {}

    play() {
      played.push(this.src);
      return Promise.resolve();
    }

    pause() {
      paused.push(this.src);
    }
  }

  vi.stubGlobal("Audio", FakeAudio);

  return { played, paused };
};

const fakeRoot = () => ({ dataset: {} }) as unknown as HTMLElement;

const stubFetch = (ok: boolean) => {
  vi.stubGlobal("fetch", async () => ({ ok }));
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("speech play", () => {
  test("starts synthesized speech with readings applied", async () => {
    const { spoken } = installSpeech();
    stubFetch(false);
    const root = fakeRoot();
    const speech = createSpeech(root, { audioSrc: (page) => `/audio/demo/${page}.mp3` });

    speech.play(2, "Hono と MDX");
    await flush();

    expect(spoken).toEqual(["ほのお と エムディーエックス"]);
    expect(root.dataset.speaking).toBe("true");
  });

  test("stops the previous playback when play is called again", async () => {
    const { spoken, calls } = installSpeech();
    stubFetch(false);
    const root = fakeRoot();
    const speech = createSpeech(root, { audioSrc: (page) => `/audio/demo/${page}.mp3` });

    speech.play(2, "first line");
    await flush();
    speech.play(3, "second line");
    await flush();

    expect(spoken).toEqual(["first line", "second line"]);
    expect(calls).toEqual(["speak:first line", "cancel", "speak:second line"]);
    expect(root.dataset.speaking).toBe("true");
  });

  test("plays the recording when the text is empty", async () => {
    installSpeech();
    const { played } = installAudio();
    stubFetch(true);
    const root = fakeRoot();
    const speech = createSpeech(root, { audioSrc: (page) => `/audio/demo/${page}.mp3` });

    speech.play(3, "");
    await flush();

    expect(played).toEqual(["/audio/demo/3.mp3"]);
    expect(root.dataset.speaking).toBe("true");
  });

  test("stop clears the speaking state", async () => {
    const { synthesis } = installSpeech();
    stubFetch(false);
    const root = fakeRoot();
    const speech = createSpeech(root, { audioSrc: (page) => `/audio/demo/${page}.mp3` });

    speech.play(2, "first line");
    await flush();
    expect(root.dataset.speaking).toBe("true");

    speech.stop();

    expect(root.dataset.speaking).toBeUndefined();
    expect(synthesis.speaking).toBe(false);
    expect(speech.isSpeaking()).toBe(false);
  });
});
