import type { Page } from "@playwright/test";

export type SpeechLog = { calls: string[]; spoken: string[] };
export type AudioLog = { played: string[]; paused: string[] };

export const stubSpeech = (page: Page) =>
  page.addInitScript(() => {
    const calls: string[] = [];
    const spoken: string[] = [];

    class FakeUtterance extends EventTarget {
      text: string;
      lang = "";
      rate = 1;
      voice: unknown;

      constructor(text: string) {
        super();
        this.text = text;
        spoken.push(text);
      }
    }

    Object.defineProperty(window, "speechSynthesis", {
      configurable: true,
      value: {
        speaking: false,
        speak(utterance: FakeUtterance) {
          calls.push(utterance.text);
          this.speaking = true;
        },
        cancel() {
          calls.push("cancel");
          this.speaking = false;
        },
        getVoices() {
          return [{ lang: "ja-JP", name: "Kyoko" }];
        },
      },
    });
    Object.defineProperty(window, "SpeechSynthesisUtterance", {
      configurable: true,
      value: FakeUtterance,
    });
    (window as unknown as { __speech: SpeechLog }).__speech = { calls, spoken };
  });

export const stubAudio = (page: Page) =>
  page.addInitScript(() => {
    const played: string[] = [];
    const paused: string[] = [];

    class FakeAudio extends EventTarget {
      src: string;

      constructor(src: string) {
        super();
        this.src = src;
      }

      play() {
        played.push(this.src);
        return Promise.resolve();
      }

      pause() {
        paused.push(this.src);
      }
    }

    Object.defineProperty(window, "Audio", { configurable: true, value: FakeAudio });
    (window as unknown as { __audio: AudioLog }).__audio = { played, paused };
  });

export const serveRecording = (page: Page, deck: string, number: number) =>
  page.route(`**/audio/${deck}/${number}.mp3`, (route) => route.fulfill({ status: 200, body: "" }));

export const cutTheSync = (page: Page) =>
  page.route("**/__current-slide*", (route) => route.abort());

export const speechLog = (page: Page) =>
  page.evaluate(() => (window as unknown as { __speech: SpeechLog }).__speech);

export const audioLog = (page: Page) =>
  page.evaluate(() => (window as unknown as { __audio: AudioLog }).__audio);
