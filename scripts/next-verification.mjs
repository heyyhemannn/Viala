import { spawn } from "node:child_process";
import { createConnection, createServer } from "node:net";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";

export const nextBin = fileURLToPath(new URL("../node_modules/next/dist/bin/next", import.meta.url));
export const syntheticOrigin = "https://abcdefghijklmnopqrst.supabase.co";
export const publicFixture = {
  NEXT_PUBLIC_SUPABASE_URL: syntheticOrigin,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_synthetic_public_key_12345",
};
export const isolatedEnv = Object.fromEntries(Object.entries(process.env).filter(([name]) =>
  !/SUPABASE|GMAIL|JWT|BOOK_DEMO|OPENAI|GEMINI|NODE_(?:PATH|OPTIONS|ENV)/i.test(name)));
Object.assign(isolatedEnv, { NEXT_TELEMETRY_DISABLED: "1", BOOK_DEMO_EMAIL_ENABLED: "false" });

export async function withNext(directory, args, env, callback, fixedPort) {
  const listener = createServer().listen(fixedPort ?? 0, "127.0.0.1");
  await once(listener, "listening");
  const { port } = listener.address();
  await new Promise((resolve) => listener.close(resolve));
  const child = spawn(process.execPath, [nextBin, ...args, "--hostname", "127.0.0.1", "--port", String(port)], {
    cwd: directory, env, stdio: ["ignore", "pipe", "pipe"],
  });
  let diagnostics = "";
  for (const stream of [child.stdout, child.stderr]) {
    stream.on("data", (chunk) => { diagnostics = (diagnostics + chunk).slice(-16000); });
  }
  const close = once(child, "close");
  const base = `http://127.0.0.1:${port}`;
  try {
    let ready = false;
    for (let attempt = 0; attempt < 160 && child.exitCode === null; attempt++) {
      ready = await new Promise((resolve) => {
        const socket = createConnection({ host: "127.0.0.1", port });
        socket.setTimeout(1000);
        socket.once("connect", () => { socket.destroy(); resolve(true); });
        socket.once("error", () => resolve(false));
        socket.once("timeout", () => { socket.destroy(); resolve(false); });
      });
      if (ready && child.exitCode === null) break;
      await delay(250);
    }
    if (!ready || child.exitCode !== null) throw new Error("Local Next.js process failed to reach readiness.");
    return await callback((route, init) =>
      fetch(base + route, { redirect: "manual", signal: AbortSignal.timeout(75000), ...init }), () => diagnostics, base);
  } catch (error) {
    // Callers use only isolated fixtures. Still strip opaque credential-shaped values.
    console.error(diagnostics.replace(/\b(?:sb_(?:secret|publishable)_[\w-]+|eyJ[\w.-]{24,})\b/g, "[redacted]"));
    throw error;
  } finally {
    if (child.exitCode === null) child.kill("SIGTERM");
    const stopTimeout = setTimeout(() => child.kill("SIGKILL"), 3000);
    try { await close; } finally { clearTimeout(stopTimeout); }
  }
}
