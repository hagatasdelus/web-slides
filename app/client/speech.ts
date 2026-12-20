import { applyReadings } from "../lib/readings.ts";

const LANGUAGE = "ja-JP";
export const SPEECH_RATE = 1;

export type Speech = {
  toggle(page: number, text: string): void;
  play(page: number, text: string): void;
  stop(): void;
  isSpeaking(): boolean;
};

export type SpeechOptions = {
  audioSrc(page: number): string;
};

export function createSpeech(root: HTMLElement, { audioSrc }: SpeechOptions): Speech {
  let audio: HTMLAudioElement | undefined;
  let attempt = 0;
  let loading = false;

  const forget = (element: HTMLAudioElement) => {
    if (audio === element) {
      audio = undefined;
      delete root.dataset.speaking;
    }
  };

  const playAudio = (src: string) => {
    const element = new Audio(src);
    audio = element;
    root.dataset.speaking = "true";
    element.addEventListener("ended", () => forget(element));
    element.addEventListener("error", () => forget(element));
    void element.play().catch((error) => {
      console.warn("audio playback failed", error);
      forget(element);
    });
  };

  const stop = () => {
    attempt += 1;
    loading = false;
    audio?.pause();
    audio = undefined;
    delete root.dataset.speaking;
    window.speechSynthesis?.cancel();
  };

  const speakRecordedOrAloud = async (page: number, text: string) => {
    const current = ++attempt;
    const src = audioSrc(page);
    loading = true;

    try {
      if (await hasAudio(src)) {
        if (current === attempt && audio === undefined) {
          playAudio(src);
        }
        return;
      }

      if (current === attempt && audio === undefined && text !== "") {
        speak(text, root);
      }
    } finally {
      if (current === attempt) {
        loading = false;
      }
    }
  };

  const busy = () => audio !== undefined || loading || window.speechSynthesis?.speaking === true;

  return {
    stop,
    play(page, text) {
      if (busy()) {
        stop();
      }
      void speakRecordedOrAloud(page, text);
    },
    isSpeaking: () => audio !== undefined || (window.speechSynthesis?.speaking ?? false),
    toggle(page, text) {
      if (busy()) {
        stop();
        return;
      }

      void speakRecordedOrAloud(page, text);
    },
  };
}

async function hasAudio(src: string): Promise<boolean> {
  try {
    const response = await fetch(src, { method: "HEAD" });
    return response.ok;
  } catch (error) {
    console.warn("audio lookup failed", error);
    return false;
  }
}

function speak(text: string, root: HTMLElement): void {
  if (window.speechSynthesis === undefined || typeof SpeechSynthesisUtterance === "undefined") {
    return;
  }

  const utterance = new SpeechSynthesisUtterance(applyReadings(text));
  utterance.lang = LANGUAGE;
  utterance.rate = SPEECH_RATE;

  const voice = window.speechSynthesis.getVoices().find((candidate) => candidate.lang === LANGUAGE);
  if (voice !== undefined) {
    utterance.voice = voice;
  }

  window.speechSynthesis.speak(utterance);
  root.dataset.speaking = "true";
  utterance.addEventListener("end", () => {
    delete root.dataset.speaking;
  });
}
