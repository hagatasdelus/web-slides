import type { FullConfig } from "@playwright/test";

export default async function globalSetup(config: FullConfig) {
  const baseURL = config.projects[0]?.use.baseURL ?? "http://127.0.0.1:5199";
  const response = await fetch(baseURL).catch((error: unknown) => error);
  const html = response instanceof Response ? await response.text() : "";

  if (!(response instanceof Response) || !response.ok || !html.includes('class="deck-list"')) {
    throw new Error(
      `${baseURL} is answered by something that is not this app. Stop it, or set BASE_URL to the server under test.`,
    );
  }
}
