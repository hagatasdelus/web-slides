import { createServer, type Server } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";

const DIST = join(import.meta.dirname, "..", "..", "dist");

const types: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".ttf": "font/ttf",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
};

let server: Server | undefined;
let origin = "";

export async function startStaticServer(): Promise<string> {
  if (server !== undefined) {
    return origin;
  }

  server = createServer((request, response) => {
    void serve(request.url ?? "/").then(({ status, body, file }) => {
      response.writeHead(status, { "content-type": types[extname(file)] ?? "text/plain" });
      response.end(body);
    });
  });

  await new Promise<void>((resolve) => server?.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  if (address === null || typeof address === "string") {
    throw new Error("the static server did not start");
  }
  origin = `http://127.0.0.1:${address.port}`;

  return origin;
}

export async function stopStaticServer(): Promise<void> {
  const running = server;
  server = undefined;
  if (running === undefined) {
    return;
  }

  running.closeAllConnections();
  await new Promise<void>((resolve) => running.close(() => resolve()));
}

async function serve(url: string) {
  const path = normalize(decodeURIComponent(url.split("?")[0] ?? "/")).replace(/^(\.\.[/\\])+/, "");
  const candidates = path.endsWith("/")
    ? [join(DIST, path, "index.html")]
    : [join(DIST, path), join(DIST, path, "index.html")];

  for (const candidate of candidates) {
    try {
      return { status: 200, body: await readFile(candidate), file: candidate };
    } catch {
      continue;
    }
  }

  return { status: 404, body: await readFile(join(DIST, "404.html")), file: "404.html" };
}
