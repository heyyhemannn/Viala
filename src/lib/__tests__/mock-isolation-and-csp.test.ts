import test, { mock } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import Module from "node:module";
import path from "node:path";
import ts from "typescript";
import { runInNewContext } from "node:vm";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import PricingPage from "../../app/(marketing)/pricing/page";
import HomePage from "../../app/(marketing)/page";
import OutcomesPage from "../../app/(marketing)/outcomes/page";
import ImpactPage from "../../app/(marketing)/impact/page";

const originalLoad = (Module as unknown as {
  _load: (request: string, parent: unknown, isMain: boolean) => unknown;
})._load;

let mockGetUserResult: {
  data: { user: Record<string, unknown> | null };
  error: { message: string } | null;
} = { data: { user: null }, error: null };
let notFoundCalled = false;

(Module as unknown as {
  _load: (request: string, parent: unknown, isMain: boolean) => unknown;
})._load = function (request: string, parent: unknown, isMain: boolean) {
  if (request.startsWith("@/")) {
    const compiledRoot = path.resolve(__dirname, "../..");
    return originalLoad.call(
      this,
      path.join(compiledRoot, request.slice(2)),
      parent,
      isMain
    );
  }
  if (request === "server-only") {
    return {};
  }
  if (request === "next/navigation") {
    return {
      notFound() {
        notFoundCalled = true;
        throw new Error("NEXT_NOT_FOUND");
      },
    };
  }
  if (request === "next/headers") {
    return {
      async cookies() {
        return {
          getAll() {
            return [];
          },
          set() {},
        };
      },
    };
  }
  if (request === "next/server") {
    return {
      NextResponse: {
        json(
          body: unknown,
          init?: { status?: number; headers?: Record<string, string> }
        ) {
          return {
            status: init?.status ?? 200,
            headers: new Map(Object.entries(init?.headers ?? {})),
            async json() {
              return body;
            },
          };
        },
      },
    };
  }
  if (request === "@supabase/ssr") {
    return {
      createBrowserClient() {
        return { kind: "browser-client" };
      },
      createServerClient() {
        return {
          auth: {
            async getUser() {
              return mockGetUserResult;
            },
          },
        };
      },
    };
  }
  return originalLoad.call(this, request, parent, isMain);
};

// eslint-disable-next-line @typescript-eslint/no-require-imports
const chatRoute = require("../../app/api/chat/route") as typeof import("../../app/api/chat/route");
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { askGemini } = require("../gemini") as typeof import("../gemini");
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { db } = require("../db") as typeof import("../db");
// eslint-disable-next-line @typescript-eslint/no-require-imports
const TestPageModule = require("../../app/test/page") as typeof import("../../app/test/page");

test("1E.10: App Router entries cannot reach prototype fixtures, legacy auth, or AI SDKs", () => {
  const root = process.cwd();
  const read = ts.readConfigFile(path.join(root, "tsconfig.json"), ts.sys.readFile);
  assert.equal(read.error, undefined);
  const config = ts.parseJsonConfigFileContent(read.config, ts.sys, root);
  assert.deepEqual(config.errors, []);
  const detachedPrototypes = JSON.parse(fs.readFileSync(path.join(root, "scripts/prototype-lint-exclusions.json"), "utf8")) as string[];
  const prohibited = new Set([
    "src/lib/db.ts", "src/lib/demo-alerts.ts", "src/lib/gemini.ts",
    "src/lib/auth.ts", "src/lib/demo-auth.ts",
    "src/components/layout/app-layout.tsx", "src/components/ui/demo-controls.tsx",
    "src/components/ui/viala-chatbot.tsx", "src/hooks/use-pharmacy-chat.ts",
    "src/components/providers/production-auth-provider.tsx",
    ...detachedPrototypes,
  ]);
  const prohibitedPackages = /^(@google\/generative-ai|@ai-sdk\/openai|ai|openai|jsonwebtoken)(\/|$)/;
  const appEntries = ts.sys.readDirectory(path.join(root, "src/app"), [".ts", ".tsx"],
    ["**/__tests__/**"]).filter(file =>
    /^(page|layout|route|template|loading|error|not-found|default)\.tsx?$/.test(path.basename(file)));
  assert.ok(appEntries.length > 20);
  const visited = new Set<string>();
  function walk(file: string, chain: string[]) {
    const relative = path.relative(root, file);
    assert.equal(prohibited.has(relative), false, [...chain, relative].join(" -> "));
    if (visited.has(file)) return;
    visited.add(file);
    const source = ts.createSourceFile(file, fs.readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true);
    function follow(spec: ts.Expression) {
      assert.ok(ts.isStringLiteralLike(spec), "Unresolved computed import from " + relative);
      assert.equal(prohibitedPackages.test(spec.text), false, [...chain, relative, spec.text].join(" -> "));
      const target = ts.resolveModuleName(spec.text, file, config.options, ts.sys).resolvedModule;
      if (target && !target.isExternalLibraryImport && !target.resolvedFileName.endsWith(".d.ts")) {
        walk(target.resolvedFileName, [...chain, relative]);
      } else if (!target && (spec.text.startsWith("@/") || spec.text.startsWith("."))) {
        assert.match(spec.text, /\.(css|png|svg|jpg|webp)$/);
      }
    }
    function visit(node: ts.Node) {
      if (ts.isImportDeclaration(node) && !node.importClause?.isTypeOnly) follow(node.moduleSpecifier);
      if (ts.isExportDeclaration(node) && node.moduleSpecifier && !node.isTypeOnly) follow(node.moduleSpecifier);
      if (ts.isImportEqualsDeclaration(node) && !node.isTypeOnly &&
        ts.isExternalModuleReference(node.moduleReference) && node.moduleReference.expression) follow(node.moduleReference.expression);
      if (ts.isCallExpression(node) && (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
        (ts.isIdentifier(node.expression) && node.expression.text === "require"))) {
        assert.ok(node.arguments[0]);
        follow(node.arguments[0]);
      }
      ts.forEachChild(node, visit);
    }
    visit(source);
  }
  for (const entry of [...appEntries, path.join(root, "src/proxy.ts")]) walk(entry, []);
  console.log(`Dependency graph: ${appEntries.length + 1} entry points, ${visited.size} local source modules.`);
});

test("1E.2: mock database fails closed in production", () => {
  const prevEnv = process.env.NODE_ENV;
  try {
    (process.env as Record<string, string | undefined>).NODE_ENV = "production";
    assert.throws(
      () => db.from("inventory").select("*"),
      /disabled in production/
    );
  } finally {
    const environment: Record<string, string | undefined> = process.env;
    if (prevEnv === undefined) delete environment.NODE_ENV;
    else environment.NODE_ENV = prevEnv;
  }
});

test("1E.3 & 1E.7: /api/chat fails closed (401/503) and askGemini returns safe unavailable message", async () => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://abcdefghijklmno.supabase.co";
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY =
    "sb_publishable_synthetic_public_key_12345";

  mockGetUserResult = { data: { user: null }, error: null };
  assert.equal((await chatRoute.GET()).status, 401);
  assert.equal((await chatRoute.POST()).status, 401);

  mockGetUserResult = {
    data: {
      user: { id: "u-1", email: "u@example.test", user_metadata: { role: "admin" } },
    },
    error: null,
  };
  for (const handler of [chatRoute.GET, chatRoute.POST]) {
    const result = await handler();
    assert.equal(result.status, 503);
    assert.equal(result.headers.get("Cache-Control"), "private, no-store, max-age=0");
    assert.deepEqual(await result.json(), {
      success: false,
      error: "Operational access is unavailable until Phase 2 authorisation is implemented.",
    });
  }

  const aiReply = await askGemini();
  assert.equal(aiReply.includes("unavailable"), true);
});

test("1E.5: /test development route invokes notFound() in production", () => {
  const prevEnv = process.env.NODE_ENV;
  try {
    notFoundCalled = false;
    (process.env as Record<string, string | undefined>).NODE_ENV = "production";
    assert.throws(() => TestPageModule.default(), /NEXT_NOT_FOUND/);
    assert.equal(notFoundCalled, true);

    notFoundCalled = false;
    (process.env as Record<string, string | undefined>).NODE_ENV = "development";
    const element = TestPageModule.default();
    assert.equal(notFoundCalled, false);
    assert.equal(Boolean(element), true);
  } finally {
    const environment: Record<string, string | undefined> = process.env;
    if (prevEnv === undefined) delete environment.NODE_ENV;
    else environment.NODE_ENV = prevEnv;
  }
});

test("1E.8: evaluated CSP preserves only approved origins and separates production and development", async () => {
  const configSource = fs.readFileSync(path.join(process.cwd(), "next.config.ts"), "utf8");
  const js = ts.transpileModule(configSource, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const env = require("../env/public") as typeof import("../env/public");
  for (const nodeEnv of ["production", "development"]) {
    const exports: { default?: { headers(): Promise<Array<{ headers: Array<{ key: string; value: string }> }>> } } = {};
    runInNewContext(js, { exports, require: () => env, URL, process: { env: {
      NODE_ENV: nodeEnv,
      NEXT_PUBLIC_SUPABASE_URL: "https://abcdefghijklmno.supabase.co",
    } } });
    const rules = await exports.default!.headers();
    const value = rules[0].headers.find(h => h.key === "Content-Security-Policy")!.value;
    const directives = new Map(value.split("; ").map(entry => {
      const [name, ...sources] = entry.split(" ");
      return [name, sources];
    }));
    assert.deepEqual(directives.get("connect-src"), ["'self'", "https://abcdefghijklmno.supabase.co"]);
    assert.deepEqual(directives.get("object-src"), ["'none'"]);
    for (const directive of ["base-uri", "form-action", "frame-ancestors", "default-src", "frame-src"]) {
      assert.deepEqual(directives.get(directive), ["'self'"]);
    }
    assert.equal(directives.get("script-src")?.includes("'unsafe-eval'"), nodeEnv === "development");
    assert.deepEqual([...new Set(value.match(/https:\/\/[^ ;]+/g))].sort(), [
      "https://abcdefghijklmno.supabase.co",
    ]);
    assert.equal(value.includes("*"), false);
  }
});

test("1E.6: marketing navigation hides unverified identity and offers safe desktop and mobile session termination", async () => {
  const moduleLoader = Module as unknown as { _load: typeof originalLoad };
  const previousLoad = moduleLoader._load;
  let authStatus = "authenticated";
  let authCalls = 0;
  let throwOnSignOut = false;
  let signOutError: string | undefined = "raw-provider-detail";
  let cursor = 0;
  const states: unknown[] = [];
  moduleLoader._load = function (request, parent, isMain) {
    if (request === "react") {
      return {
        useEffect() {},
        useState(initial: unknown) {
          const state = cursor++;
          if (states.length === state) states.push(initial);
          return [states[state], (next: unknown) => { states[state] = next; }];
        },
      };
    }
    if (request === "next/link" || request === "next/image") return () => null;
    if (request === "@/components/providers/auth-provider") {
      return { useAuth: () => ({
        status: authStatus,
        isConfigured: authStatus !== "unconfigured",
        identityVerified: authStatus === "authenticated",
        user: authStatus === "authenticated" ? { email: "user@example.test" } : null,
        authError: null,
        async signOut() {
          authCalls++;
          if (throwOnSignOut) throw new Error("raw-provider-detail");
          return { error: signOutError };
        },
      }) };
    }
    return previousLoad.call(this, request, parent, isMain);
  };
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const layout = require("../../app/(marketing)/layout").default as typeof import("../../app/(marketing)/layout").default;
    type Element = { type: unknown; props: { id?: string; "aria-hidden"?: boolean; children?: unknown; role?: string; onClick?: () => Promise<void> } };
    function elements(node: unknown): Element[] {
      if (Array.isArray(node)) return node.flatMap(elements);
      if (!node || typeof node !== "object" || !("props" in node)) return [];
      const element = node as Element;
      return [element, ...elements(element.props.children)];
    }
    function render() {
      cursor = 0;
      return elements(layout({ children: null }));
    }
    const logout = () => render().find(node => node.type === "button" && node.props.children === "Sign out");
    assert.ok(logout());
    await logout()?.props.onClick?.();
    assert.equal(authCalls, 1);
    assert.match(JSON.stringify(render().filter(node => node.props.role === "alert")), /Unable to sign out cleanly/);
    assert.doesNotMatch(JSON.stringify(render()), /raw-provider-detail/);
    throwOnSignOut = true;
    await logout()?.props.onClick?.();
    assert.equal(authCalls, 2);
    assert.ok(render().some(node => node.props.role === "alert"));
    throwOnSignOut = false;
    signOutError = undefined;
    await logout()?.props.onClick?.();
    authStatus = "unauthenticated";
    assert.equal(logout(), undefined);
    assert.equal(render().some(node => node.props.role === "alert"), false);
    authStatus = "error";
    signOutError = "raw-provider-detail";
    const recovery = () => render().filter(node => node.type === "button" && node.props.children === "End session");
    assert.equal(recovery().length, 2);
    assert.equal(render().find(node => node.props.id === "mobile-menu-panel")?.props["aria-hidden"], true);
    assert.doesNotMatch(JSON.stringify(render()), /user@example.test/);
    await recovery()[0].props.onClick?.();
    assert.match(JSON.stringify(render().filter(node => node.props.role === "alert")), /Unable to sign out cleanly/);
    states[1] = true; // Open mobile navigation in the hook-based renderer.
    assert.equal(recovery().length, 2);
    assert.equal(render().find(node => node.props.id === "mobile-menu-panel")?.props["aria-hidden"], false);
    throwOnSignOut = true;
    await recovery()[1].props.onClick?.();
    assert.doesNotMatch(JSON.stringify(render()), /raw-provider-detail/);
    assert.equal(recovery().length, 2);
    assert.equal(render().find(node => node.props.id === "mobile-menu-panel")?.props["aria-hidden"], false);
    throwOnSignOut = false;
    signOutError = undefined;
    await recovery()[1].props.onClick?.();
    authStatus = "unauthenticated";
    assert.equal(recovery().length, 0);
    assert.equal(states[1], false);
    for (const status of ["loading", "unconfigured"]) {
      authStatus = status;
      assert.equal(recovery().length, 0);
      assert.equal(logout(), undefined);
    }
  } finally {
    moduleLoader._load = previousLoad;
  }
});

test("1E-R01: rendered pricing examples and calculator distinguish hypothetical figures from results", () => {
  const html = renderToStaticMarkup(createElement(PricingPage));
  const scenarios = html.match(/<section id="outcomes"[\s\S]*?<\/section>/)?.[0];
  assert.ok(scenarios);
  assert.match(scenarios, /Illustrative ROI Scenarios/);
  assert.match(scenarios, /do not represent actual customer results, verified financial recoveries or guaranteed returns/);
  for (const [label, recovery, roi] of [
    ["Retail Chain", "₹29 Lakhs", "9.4x ROI"],
    ["Pharmacy Network", "₹78 Lakhs", "12x ROI"],
    ["Hospital Group", "₹1.2 Crore", "11x ROI"],
  ]) {
    const card = scenarios.split("<span>Hypothetical scenario</span>").find((part) => part.includes(label));
    assert.ok(card, label);
    assert.ok(card.includes("Illustrative recovery") && card.includes(recovery), label);
    assert.ok(card.includes("Illustrative ROI") && card.includes(roi), label);
  }
  assert.doesNotMatch(html, /Verified ROI records|Verified Recovery|82% average recovery rate/);
  assert.match(html, /Uses an assumed 82% recovery rate for illustration/);
  assert.equal((html.match(/× illustrative ROI/g) ?? []).length, 3);
});

test("1E-R01: public walkthroughs retain disclosure and present sample actions as text", () => {
  const home = renderToStaticMarkup(createElement(HomePage));
  assert.match(home, /Dashboard data, workflows and figures are illustrative/);
  assert.doesNotMatch(home, /early adopters recovering/);
  const impact = renderToStaticMarkup(createElement(ImpactPage));
  assert.match(impact, /hypothetical and describe no measured customer results/);
  assert.match(impact, /These hypothetical scenarios use illustrative recovery figures/);
  const outcomes = renderToStaticMarkup(createElement(OutcomesPage));
  assert.match(outcomes, /sample records, actions and financial figures are illustrative/);
  assert.match(outcomes, /<span[^>]*>Example action: /);
  assert.doesNotMatch(outcomes, /<button[^>]*>Example action:/);
});

test.after(() => {
  mock.restoreAll();
  (Module as unknown as {
    _load: (request: string, parent: unknown, isMain: boolean) => unknown;
  })._load = originalLoad;
});
