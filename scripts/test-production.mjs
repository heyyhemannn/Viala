import assert from "node:assert/strict";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { isolatedEnv, publicFixture, syntheticOrigin, withNext } from "./next-verification.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const build = resolve(process.argv[2] ?? join(root, ".next"));
const routes = JSON.parse(readFileSync(join(build, "server", "app-paths-manifest.json"), "utf8"));
assert.ok(!Object.keys(routes).some((route) => route.includes("/hosted-auth-probe")), "Hosted diagnostic must stay out of the product build");
const operational = {
  admin: ["GET", "POST"],
  inventory: ["GET", "POST", "PUT", "DELETE"],
  "rescue-actions": ["GET", "POST"],
  "stock-requests": ["GET", "POST", "PUT", "PATCH"],
  "demand-forecasting": ["GET", "POST"],
  chat: ["GET", "POST"],
};
const legacy = { me: "GET", signin: "POST", signout: "POST", signup: "POST" };
const traces = new Set();
for (const route of Object.values(routes)) {
  const file = join(build, "server", route);
  assert.ok(statSync(file).isFile());
  const trace = JSON.parse(readFileSync(file + ".nft.json", "utf8"));
  for (const dependency of trace.files) traces.add(dependency.replaceAll("\\", "/"));
}
assert.ok(traces.size > 0, "Expected tracing information from the real build");
for (const dependency of traces) {
  assert.doesNotMatch(dependency, /(?:^|\/)(?:src\/lib\/(?:db|demo-alerts|gemini|demo-auth)\.[jt]s|node_modules\/(?:@google\/generative-ai|@ai-sdk\/openai|openai|jsonwebtoken)\/)/);
}
const signature = /_viala_mock_db|viala_mock_db|viala_scenario|viala-seasonal-mode|Mock database \(src\/lib\/db\.ts\)|generativelanguage\.googleapis\.com|api\.openai\.com|viala_session|sb_secret_[a-zA-Z0-9_-]{16,}|-----BEGIN (?:[A-Z]+ )?PRIVATE KEY-----/;
let chunks = 0;
for (const directory of ["server", "static"]) {
  for (const name of readdirSync(join(build, directory), { recursive: true })) {
    if (!name.endsWith(".js") || !statSync(join(build, directory, name)).isFile()) continue;
    assert.ok(!signature.test(readFileSync(join(build, directory, name), "utf8")), `Prohibited executable signature in ${directory}/${name}`);
    chunks++;
  }
}
const localFonts = readdirSync(join(build, "static", "media")).filter((name) => name.endsWith(".woff2"));
assert.equal(localFonts.length, 2);
console.log(`PASS emitted artifacts: ${Object.keys(routes).length} App Router routes, ${traces.size} unique trace paths, ${chunks} executable JS files and ${localFonts.length} local WOFF2 assets.`);

const scratch = join(root, ".test-output");
mkdirSync(scratch, { recursive: true });
const isolated = mkdtempSync(join(scratch, "production-"));
try {
  for (const name of ["package.json", "next.config.ts", "src/lib/env", "public"]) {
    cpSync(join(root, name), join(isolated, name), { recursive: true });
  }
  cpSync(build, join(isolated, ".next"), { recursive: true, filter: (path) => !/(?:^|\/)cache(?:\/|$)/.test(path) });
  await withNext(isolated, ["start"], { ...isolatedEnv, ...publicFixture }, async (request, _logs, base) => {
    for (const route of ["/", "/login", "/pricing", "/outcomes"]) {
      assert.equal((await request(route)).status, 200, route);
    }
    assert.equal((await request("/test")).status, 404);
    assert.equal((await request("/hosted-auth-probe")).status, 404);
    assert.equal((await request("/hosted-auth-probe/identity")).status, 404);
    for (const dataset of [
      "/datasets/sales_data.csv",
      "/datasets/purchase_data.csv",
      "/datasets/pharmacy_sales.csv",
      "/datasets/pharmacy_purchases.csv",
      "/fixtures/datasets/sales_data.csv",
    ]) {
      assert.equal((await request(dataset)).status, 404, dataset);
    }
    const redirect = await request("/dashboard");
    assert.equal(redirect.status, 307);
    const login = new URL(redirect.headers.get("location"), base);
    assert.equal(login.origin, base);
    assert.equal(login.pathname, "/login");
    assert.match(redirect.headers.get("cache-control"), /private.*no-store/);
    let methods = 0;
    for (const [route, list] of Object.entries(operational)) {
      for (const method of list) {
        const response = await request("/api/" + route, { method });
        assert.equal(response.status, 401, `${method} ${route}`);
        assert.match(response.headers.get("cache-control"), /private.*no-store/);
        assert.deepEqual(await response.json(), { success: false, error: "Authentication required." });
        methods++;
      }
    }
    for (const [route, method] of Object.entries(legacy)) {
      assert.equal((await request("/api/auth/" + route, { method })).status, 410);
    }
    const csp = (await request("/")).headers.get("content-security-policy");
    assert.ok(csp);
    assert.ok(csp.split("; ").includes(`connect-src 'self' ${syntheticOrigin}`));
    assert.doesNotMatch(csp, /unsafe-eval|\*|openai|googleapis/);
    for (const directive of ["object-src 'none'", "base-uri 'self'", "frame-src 'self'", "frame-ancestors 'self'"]) {
      assert.ok(csp.split("; ").includes(directive), directive);
    }
    console.log(`PASS next start and HTTP: public routes 200; /test 404; protected redirect 307/no-store; ${methods} methods 401/no-store; four retired routes 410; restricted production CSP.`);
  });
} finally {
  rmSync(isolated, { recursive: true, force: true });
}
