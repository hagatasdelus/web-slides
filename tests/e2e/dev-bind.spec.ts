import { spawn, type ChildProcess } from "node:child_process";
import { request } from "node:http";
import { createServer } from "node:net";
import { networkInterfaces } from "node:os";
import { join } from "node:path";

import { expect, test } from "./fixtures.ts";

test.setTimeout(120_000);

const webRoot = join(import.meta.dirname, "..", "..");
const isGlobalUnicastIPv6 = (address: string): boolean => {
  const firstGroup = Number.parseInt(address.split(":")[0] ?? "", 16);
  return (firstGroup & 0xe000) === 0x2000;
};

const lanAddresses = Object.values(networkInterfaces())
  .flat()
  .filter(
    (entry) =>
      entry !== undefined &&
      !entry.internal &&
      (entry.family === "IPv4" || (entry.family === "IPv6" && isGlobalUnicastIPv6(entry.address))),
  )
  .map((entry) => entry!.address);

let server: ChildProcess | undefined;
let port = 0;

const freePort = (): Promise<number> =>
  new Promise((resolve, reject) => {
    const probe = createServer();
    probe.on("error", reject);
    probe.listen(0, "127.0.0.1", () => {
      const address = probe.address();
      const found = typeof address === "object" && address !== null ? address.port : 0;
      probe.close(() => resolve(found));
    });
  });

const reach = (host: string, path: string): Promise<string | number> =>
  new Promise((resolve) => {
    const call = request({ host, port, path, timeout: 2_000 }, (response) => {
      response.resume();
      resolve(response.statusCode ?? 0);
    });
    call.on("error", (error: NodeJS.ErrnoException) => resolve(error.code ?? "error"));
    call.on("timeout", () => {
      call.destroy();
      resolve("timeout");
    });
    call.end();
  });

test.beforeAll(async () => {
  port = await freePort();
  server = spawn("bunx", ["--bun", "vp", "dev", "--port", String(port), "--strictPort"], {
    cwd: webRoot,
    stdio: "ignore",
  });

  for (let attempt = 0; attempt < 120; attempt += 1) {
    if ((await reach("127.0.0.1", "/")) === 200) {
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }

  throw new Error("the dev server never answered on 127.0.0.1");
});

test.afterAll(() => {
  server?.kill("SIGTERM");
});

test("serves loopback and stays off the network", async () => {
  test.skip(lanAddresses.length === 0, "this machine has no LAN address to probe");

  expect(await reach("127.0.0.1", "/")).toBe(200);

  for (const address of lanAddresses) {
    expect(await reach(address, "/"), address).toBe("ECONNREFUSED");
  }
});
