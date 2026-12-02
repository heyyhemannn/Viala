import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { isolatedEnv, nextBin, publicFixture, withNext } from "./next-verification.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const scratch = join(root, ".test-output");
mkdirSync(scratch, { recursive: true });
const fixture = mkdtempSync(join(scratch, "framework-"));
const write = (name, contents) => writeFileSync(join(fixture, name), contents);
try {
  mkdirSync(join(fixture, "app", "blocked"), { recursive: true });
  mkdirSync(join(fixture, "src", "lib", "env"), { recursive: true });
  write("package.json", '{"private":true,"type":"module"}\n');
  write("app/layout.js", 'export default function Layout({children}) { return <html><body>{children}</body></html>; }');
  write("app/page.js", 'import { getOptionalGmailEnv } from "../src/lib/env/server"; export default function Page(){ return <p>{getOptionalGmailEnv() === null ? "Server-only import works" : "Unexpected configuration"}</p>; }');
  write("app/blocked/page.js", '"use client"; import { getOptionalGmailEnv } from "../../src/lib/env/server"; export default function Page(){ return <p>{typeof getOptionalGmailEnv}</p>; }');
  for (const name of ["next.config.ts", "src/lib/env/server.ts", "src/lib/env/public.ts"]) {
    write(name, readFileSync(join(root, name), "utf8"));
  }
  await withNext(fixture, ["dev", "--webpack"], { ...isolatedEnv, ...publicFixture }, async (request, logs) => {
    const positive = await request("/");
    assert.equal(positive.status, 200);
    assert.match(await positive.text(), /Server-only import works/);
    const negative = await request("/blocked");
    assert.equal(negative.status, 500);
    await negative.text();
    const diagnostic = logs();
    assert.ok(/(?:needs|depends on) "server-only".*Server Component/i.test(diagnostic), "Expected a compilation diagnostic for the server-only marker");
    assert.ok(/app\/blocked\/page\.js/.test(diagnostic), "Expected the Client Component in the rejected import trace");
    assert.ok(!/Can\x27t resolve \x27server-only\x27/.test(diagnostic), "A missing module is not an import-boundary check");
    console.log("PASS actual Next.js compilation: server import 200; client import rejected by the server-only boundary.");
  });
  const blocked = [
    ["privileged key", { NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_secret_synthetic_fixture_not_a_real_key_123" }, /privileged/i],
    ["alias conflict", { NEXT_PUBLIC_SUPABASE_ANON_KEY: "sb_publishable_different_synthetic_fixture_123" }, /conflict/i],
  ];
  for (const [label, values, pattern] of blocked) {
    const run = spawnSync(process.execPath, [nextBin, "build", "--webpack"], {
      cwd: fixture, env: { ...isolatedEnv, ...publicFixture, ...values }, encoding: "utf8", timeout: 25000,
    });
    assert.equal(run.error, undefined);
    assert.notEqual(run.status, 0);
    const diagnostic = run.stdout + run.stderr;
    assert.ok(pattern.test(diagnostic), `Unexpected diagnostic for ${label}`);
    for (const value of Object.values(values)) assert.equal(diagnostic.includes(value), false);
    console.log(`PASS Next.js config gate: ${label} rejected with redacted diagnostics.`);
  }
} finally {
  rmSync(fixture, { recursive: true, force: true });
}
