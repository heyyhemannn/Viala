import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const outputRoot = join(root, ".test-output");
mkdirSync(outputRoot, { recursive: true });
const output = mkdtempSync(join(outputRoot, "regression-"));
const env = Object.fromEntries(Object.entries(process.env).filter(([name]) =>
  !/SUPABASE|GMAIL|JWT|BOOK_DEMO|OPENAI|GEMINI|NODE_(?:PATH|OPTIONS)/i.test(name)));
const run = (args) => {
  const result = spawnSync(process.execPath, args, { cwd: root, env, stdio: "inherit" });
  if (result.error) throw result.error;
  return result.status ?? 1;
};

try {
  writeFileSync(join(output, "package.json"), '{"type":"commonjs"}\n');
  // Only this Node unit-test process stubs the Next.js marker. Framework tests compile the real marker.
  const shim = join(output, "server-only.cjs");
  writeFileSync(shim, 'const Module = require("node:module"); const load = Module._load; Module._load = function (id, ...args) { return id === "server-only" ? {} : load.call(this, id, ...args); };\n');
  process.exitCode = run(["node_modules/typescript/bin/tsc", "-p", "tsconfig.test.json", "--outDir", output]);
  if (process.exitCode === 0) {
    const files = readdirSync(output, { recursive: true })
      .filter((name) => name.endsWith(".test.js"))
      .map((name) => join(output, name))
      .sort();
    if (files.length === 0) throw new Error("No compiled unit tests were found.");
    process.exitCode = run(["--require", shim, "--test", ...process.argv.slice(2), ...files]);
  }
} finally {
  rmSync(output, { recursive: true, force: true });
}
