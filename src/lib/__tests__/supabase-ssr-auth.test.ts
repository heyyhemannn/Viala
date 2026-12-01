import test, { mock } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import Module from "node:module";
import path from "node:path";
import type { Session, SupabaseClient, User } from "@supabase/supabase-js";

const originalLoad = (Module as unknown as {
  _load: (request: string, parent: unknown, isMain: boolean) => unknown;
})._load;

let mockClaimsResult: {
  data: { claims: Record<string, unknown> } | null;
  error: { message: string } | null;
} = { data: null, error: null };
let mockClaimsShouldThrow = false;
let mockGetUserResult: {
  data: { user: Record<string, unknown> | null };
  error: { message: string } | null;
} = { data: { user: null }, error: null };
let mockCookieHeaderBatchesToInvoke: Array<{
  cookies: Array<{ name: string; value: string; options?: Record<string, unknown> }>;
  headers?: Record<string, string>;
}> = [];
let mockCookieStoreErrorMessage: string | null = null;
let createBrowserClientCallCount = 0;

function makeCookieJar(initial: Record<string, string> = {}) {
  const map = new Map<
    string,
    { name: string; value: string; options?: Record<string, unknown> }
  >();
  for (const [k, v] of Object.entries(initial)) {
    map.set(k, { name: k, value: v });
  }
  return {
    getAll() {
      return Array.from(map.values());
    },
    set(
      nameOrObj:
        | string
        | { name: string; value: string; options?: Record<string, unknown> },
      value?: string,
      options?: Record<string, unknown>
    ) {
      if (typeof nameOrObj === "string") {
        map.set(nameOrObj, { name: nameOrObj, value: value ?? "", ...options });
      } else {
        map.set(nameOrObj.name, nameOrObj);
      }
    },
  };
}

function makeNextResponse(headersInit: Record<string, string> = {}) {
  const headers = new Map<string, string>(Object.entries(headersInit));
  const cookies = makeCookieJar();
  return {
    status: 200,
    headers: {
      set(k: string, v: string) {
        headers.set(k.toLowerCase(), v);
      },
      get(k: string) {
        return headers.get(k.toLowerCase()) ?? null;
      },
    },
    cookies,
  };
}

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
  if (request === "next/headers") {
    return {
      async cookies() {
        return {
          getAll() {
            return [{ name: "sb-session", value: "mock-cookie" }];
          },
          set() {
            if (mockCookieStoreErrorMessage) {
              throw new Error(mockCookieStoreErrorMessage);
            }
          },
        };
      },
    };
  }
  if (request === "next/server") {
    return {
      NextResponse: {
        next() {
          return makeNextResponse();
        },
        redirect(url: URL) {
          const res = makeNextResponse({ location: url.toString() });
          res.status = 307;
          return res;
        },
        json(
          body: unknown,
          init?: { status?: number; headers?: Record<string, string> }
        ) {
          const headers = new Map<string, string>();
          if (init?.headers) {
            for (const [k, v] of Object.entries(init.headers)) {
              headers.set(k.toLowerCase(), v);
            }
          }
          return {
            status: init?.status ?? 200,
            headers: {
              get(k: string) {
                return headers.get(k.toLowerCase()) ?? null;
              },
            },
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
        createBrowserClientCallCount += 1;
        return { kind: "browser-client", instanceId: createBrowserClientCallCount };
      },
      createServerClient(
        _url: string,
        _key: string,
        opts: {
          cookies: {
            getAll: () => unknown;
            setAll: (
              list: Array<{
                name: string;
                value: string;
                options?: Record<string, unknown>;
              }>,
              headers?: Record<string, string>
            ) => void;
          };
        }
      ) {
        return {
          __cookiesApi: opts.cookies,
          auth: {
            async getClaims() {
              for (const batch of mockCookieHeaderBatchesToInvoke) {
                opts.cookies.setAll(batch.cookies, batch.headers);
              }
              if (mockClaimsShouldThrow) {
                throw new Error("Auth service network error");
              }
              return mockClaimsResult;
            },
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
const {
  createBrowserSupabaseClient,
  resetBrowserSupabaseClientForTests,
// eslint-disable-next-line @typescript-eslint/no-require-imports
} = require("../supabase/client") as typeof import("../supabase/client");
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { createServerSupabaseClient } = require("../supabase/server") as typeof import("../supabase/server");
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { proxy } = require("../../proxy") as typeof import("../../proxy");
// eslint-disable-next-line @typescript-eslint/no-require-imports
const {
  createAuthStateController,
  mapSupabaseUser,
  sanitizeRedirectPath,
// eslint-disable-next-line @typescript-eslint/no-require-imports
} = require("../supabase/auth-state") as typeof import("../supabase/auth-state");
// eslint-disable-next-line @typescript-eslint/no-require-imports
const {
  EnvConfigurationError,
  assertNoConflictingPublicAliases,
// eslint-disable-next-line @typescript-eslint/no-require-imports
} = require("../env/public") as typeof import("../env/public");

// Direct imports of all 9 disabled route handlers
// eslint-disable-next-line @typescript-eslint/no-require-imports
const authMeRoute = require("../../app/api/auth/me/route") as typeof import("../../app/api/auth/me/route");
// eslint-disable-next-line @typescript-eslint/no-require-imports
const authSigninRoute = require("../../app/api/auth/signin/route") as typeof import("../../app/api/auth/signin/route");
// eslint-disable-next-line @typescript-eslint/no-require-imports
const authSignupRoute = require("../../app/api/auth/signup/route") as typeof import("../../app/api/auth/signup/route");
// eslint-disable-next-line @typescript-eslint/no-require-imports
const authSignoutRoute = require("../../app/api/auth/signout/route") as typeof import("../../app/api/auth/signout/route");
// eslint-disable-next-line @typescript-eslint/no-require-imports
const adminRoute = require("../../app/api/admin/route") as typeof import("../../app/api/admin/route");
// eslint-disable-next-line @typescript-eslint/no-require-imports
const inventoryRoute = require("../../app/api/inventory/route") as typeof import("../../app/api/inventory/route");
// eslint-disable-next-line @typescript-eslint/no-require-imports
const rescueRoute = require("../../app/api/rescue-actions/route") as typeof import("../../app/api/rescue-actions/route");
// eslint-disable-next-line @typescript-eslint/no-require-imports
const stockRequestsRoute = require("../../app/api/stock-requests/route") as typeof import("../../app/api/stock-requests/route");
// eslint-disable-next-line @typescript-eslint/no-require-imports
const forecastingRoute = require("../../app/api/demand-forecasting/route") as typeof import("../../app/api/demand-forecasting/route");

const VALID_URL = "https://abcdefghijklmno.supabase.co";
const VALID_PUBLISHABLE_KEY = "sb_publishable_synthetic_public_key_12345";

function resetEnvAndMocks() {
  resetBrowserSupabaseClientForTests();
  mockClaimsResult = { data: null, error: null };
  mockClaimsShouldThrow = false;
  mockGetUserResult = { data: { user: null }, error: null };
  mockCookieHeaderBatchesToInvoke = [];
  mockCookieStoreErrorMessage = null;
  createBrowserClientCallCount = 0;
  process.env.NEXT_PUBLIC_SUPABASE_URL = VALID_URL;
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = VALID_PUBLISHABLE_KEY;
  delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
}

function makeMockNextRequest(
  pathname: string,
  initialCookies: Record<string, string> = {}
) {
  const cookies = makeCookieJar(initialCookies);
  return {
    nextUrl: { pathname },
    url: `http://localhost:3000${pathname}`,
    cookies,
  } as unknown as Parameters<typeof proxy>[0];
}

function createDeferred<T>() {
  let resolve!: (val: T) => void;
  let reject!: (err: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function makeFakeUser(id: string, email = "user@example.test"): User {
  return {
    id,
    email,
    user_metadata: { role: "admin", organization_id: "org-fake", full_name: `User ${id}` },
  } as unknown as User;
}

test("P1-01 & P2-07: lockfile @supabase/ssr@0.10.3 satisfies @supabase/supabase-js@2.108.2 and build gate rejects conflicting aliases", () => {
  const pkgJson = JSON.parse(
    fs.readFileSync(path.join(process.cwd(), "package.json"), "utf8")
  ) as { dependencies: Record<string, string> };
  const ssrPkg = JSON.parse(
    fs.readFileSync(
      path.join(process.cwd(), "node_modules/@supabase/ssr/package.json"),
      "utf8"
    )
  ) as { version: string; peerDependencies: Record<string, string> };

  assert.equal(pkgJson.dependencies["@supabase/ssr"], "0.10.3");
  assert.equal(ssrPkg.version, "0.10.3");
  assert.equal(ssrPkg.peerDependencies["@supabase/supabase-js"], "^2.105.3");

  assert.throws(
    () =>
      assertNoConflictingPublicAliases(
        VALID_PUBLISHABLE_KEY,
        "sb_publishable_different_key_value_999"
      ),
    EnvConfigurationError
  );
  assert.doesNotThrow(() =>
    assertNoConflictingPublicAliases(VALID_PUBLISHABLE_KEY, VALID_PUBLISHABLE_KEY)
  );
});

test("1D.4 & P2-05: server-only modules declare server-only and are never imported directly or transitively by Client Components", () => {
  const serverOnlyFiles = new Set([
    path.join(process.cwd(), "src/lib/env/server.ts"),
    path.join(process.cwd(), "src/lib/supabase/server.ts"),
    path.join(process.cwd(), "src/lib/supabase/proxy.ts"),
    path.join(process.cwd(), "src/lib/supabase/disabled-route.ts"),
  ]);

  for (const absPath of serverOnlyFiles) {
    const content = fs.readFileSync(absPath, "utf8");
    assert.equal(
      content.includes(`import "server-only"`) ||
        content.includes(`import 'server-only'`),
      true,
      `Missing import "server-only" in ${absPath}`
    );
  }

  function resolveImport(fromFile: string, spec: string): string | null {
    let base: string | null = null;
    if (spec.startsWith("@/")) {
      base = path.join(process.cwd(), "src", spec.slice(2));
    } else if (spec.startsWith("./") || spec.startsWith("../")) {
      base = path.resolve(path.dirname(fromFile), spec);
    }
    if (!base) return null;
    for (const candidate of [
      base,
      `${base}.ts`,
      `${base}.tsx`,
      path.join(base, "index.ts"),
      path.join(base, "index.tsx"),
    ]) {
      if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
        return candidate;
      }
    }
    return null;
  }

  function walk(dir: string): string[] {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    const out: string[] = [];
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) out.push(...walk(full));
      else if (entry.name.endsWith(".ts") || entry.name.endsWith(".tsx")) {
        out.push(full);
      }
    }
    return out;
  }

  const importRegex = /(?:import|export)\s+(?:[^'"]*from\s+)?["']([^"']+)["']/g;

  for (const file of walk(path.join(process.cwd(), "src"))) {
    const content = fs.readFileSync(file, "utf8");
    const firstLine = content.trimStart();
    if (!firstLine.startsWith(`"use client"`) && !firstLine.startsWith(`'use client'`)) {
      continue;
    }

    const visited = new Set<string>();
    const queue = [file];
    while (queue.length > 0) {
      const current = queue.shift()!;
      if (visited.has(current)) continue;
      visited.add(current);
      if (serverOnlyFiles.has(current)) {
        assert.fail(
          `Client Component ${file} transitively imports server-only module ${current}`
        );
      }
      const src = fs.readFileSync(current, "utf8");
      for (const match of src.matchAll(importRegex)) {
        const resolved = resolveImport(current, match[1]);
        if (resolved && !visited.has(resolved)) {
          queue.push(resolved);
        }
      }
    }
  }
});

test("P1-06: browser client caching is restricted strictly to browser runtime", () => {
  resetEnvAndMocks();
  delete process.env.NEXT_PUBLIC_SUPABASE_URL;
  assert.throws(() => createBrowserSupabaseClient(), EnvConfigurationError);

  resetEnvAndMocks();
  const s1 = createBrowserSupabaseClient();
  const s2 = createBrowserSupabaseClient();
  assert.notEqual(s1, s2);
  assert.equal(createBrowserClientCallCount, 2);

  const origWindow = (globalThis as { window?: unknown }).window;
  (globalThis as { window?: unknown }).window = {};
  try {
    const b1 = createBrowserSupabaseClient();
    const b2 = createBrowserSupabaseClient();
    assert.equal(b1, b2);
    assert.equal(createBrowserClientCallCount, 3);
  } finally {
    if (origWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = origWindow;
    }
  }
});

test("P2-04 & P1-R03: server client narrows cookie-write error suppression and forwards allowlisted cache headers", async () => {
  resetEnvAndMocks();
  mockCookieStoreErrorMessage =
    "Cookies can only be modified in a Server Action or Route Handler.";

  const scReadOnly = (await createServerSupabaseClient({
    allowCookieWrite: false,
  })) as unknown as {
    __cookiesApi: {
      setAll: (
        c: Array<{ name: string; value: string }>,
        h?: Record<string, string>
      ) => void;
    };
  };
  assert.doesNotThrow(() => scReadOnly.__cookiesApi.setAll([{ name: "sb", value: "1" }]));

  mockCookieStoreErrorMessage = "Unexpected cookie jar corruption";
  assert.throws(
    () => scReadOnly.__cookiesApi.setAll([{ name: "sb", value: "1" }]),
    /Unexpected cookie jar corruption/
  );

  mockCookieStoreErrorMessage = null;
  const responseHeaders = new Headers();
  const scWritable = (await createServerSupabaseClient({
    allowCookieWrite: true,
    responseHeaders,
  })) as unknown as {
    __cookiesApi: {
      setAll: (
        c: Array<{ name: string; value: string }>,
        h?: Record<string, string>
      ) => void;
    };
  };
  scWritable.__cookiesApi.setAll([{ name: "sb", value: "1" }], {
    "Cache-Control": "private, no-cache, no-store, must-revalidate, max-age=0",
    Expires: "0",
    Pragma: "no-cache",
    "X-Arbitrary-Header": "should-not-forward",
  });
  assert.equal(
    responseHeaders.get("Cache-Control"),
    "private, no-cache, no-store, must-revalidate, max-age=0"
  );
  assert.equal(responseHeaders.get("Expires"), "0");
  assert.equal(responseHeaders.get("Pragma"), "no-cache");
  assert.equal(responseHeaders.get("X-Arbitrary-Header"), null);
});

test("P1-R03: proxy accumulates multiple cookie/header batches, preserves Cache-Control/Expires/Pragma across redirects, and ignores arbitrary headers", async () => {
  resetEnvAndMocks();
  mockClaimsResult = { data: { claims: { sub: "user-123" } }, error: null };
  mockCookieHeaderBatchesToInvoke = [
    {
      cookies: [
        { name: "sb-access-token", value: "token-v2", options: { httpOnly: true, maxAge: 3600 } },
      ],
      headers: {
        "Cache-Control": "private, no-cache, no-store, must-revalidate, max-age=0",
        Expires: "0",
        "X-Evil-Header": "ignored",
      },
    },
    {
      cookies: [
        { name: "sb-refresh-token", value: "refresh-v2", options: { httpOnly: true, path: "/" } },
        { name: "sb-stale", value: "", options: { maxAge: 0 } },
      ],
      headers: {
        Pragma: "no-cache",
      },
    },
  ];

  const req = makeMockNextRequest("/dashboard");
  const res = await proxy(req);
  assert.equal(res.status, 200);
  assert.equal(
    res.headers.get("cache-control"),
    "private, no-cache, no-store, must-revalidate, max-age=0"
  );
  assert.equal(res.headers.get("expires"), "0");
  assert.equal(res.headers.get("pragma"), "no-cache");
  assert.equal(res.headers.get("x-evil-header"), null);

  const outCookies = res.cookies.getAll();
  assert.equal(outCookies.find((c) => c.name === "sb-access-token")?.value, "token-v2");
  assert.equal(outCookies.find((c) => c.name === "sb-refresh-token")?.value, "refresh-v2");
  assert.equal(
    (outCookies.find((c) => c.name === "sb-stale") as { maxAge?: number })?.maxAge,
    0
  );

  // Redirect after cookie/header mutation (e.g. auth failure after refresh attempt) preserves cookies & cache headers
  resetEnvAndMocks();
  mockClaimsResult = { data: null, error: { message: "Session invalid" } };
  mockCookieHeaderBatchesToInvoke = [
    {
      cookies: [{ name: "sb-cleared", value: "", options: { maxAge: 0 } }],
      headers: {
        "Cache-Control": "private, no-cache, no-store, must-revalidate, max-age=0",
        Expires: "0",
        Pragma: "no-cache",
      },
    },
  ];
  const redirectRes = await proxy(makeMockNextRequest("/dashboard"));
  assert.equal(redirectRes.status, 307);
  assert.equal(
    redirectRes.cookies.getAll().some((c) => c.name === "sb-cleared"),
    true
  );
  assert.equal(redirectRes.headers.get("expires"), "0");
  assert.equal(redirectRes.headers.get("pragma"), "no-cache");

  // Thrown auth exception on protected path fails closed with no-store
  resetEnvAndMocks();
  mockClaimsShouldThrow = true;
  const errRes = await proxy(makeMockNextRequest("/dashboard"));
  assert.equal(errRes.status, 307);
  assert.equal(
    errRes.headers.get("cache-control"),
    "private, no-cache, no-store, must-revalidate, max-age=0"
  );

  // Non-private/public Cache-Control from SDK headers is overridden to private no-store
  resetEnvAndMocks();
  mockClaimsResult = { data: { claims: { sub: "user-123" } }, error: null };
  mockCookieHeaderBatchesToInvoke = [
    {
      cookies: [{ name: "sb-access", value: "abc" }],
      headers: { "Cache-Control": "public, max-age=3600" },
    },
  ];
  const hardenedRes = await proxy(makeMockNextRequest("/dashboard"));
  assert.equal(
    hardenedRes.headers.get("cache-control"),
    "private, no-cache, no-store, must-revalidate, max-age=0"
  );
});

test("P1-F01, P1-F03 & 1D-C01: serialised commands, failed-command reconciliation, and active-command events keep UI and SDK session consistent", async () => {
  let sdkSessionUser: User | null = null;
  let getUserOverride: (() => Promise<{ data: { user: User | null }; error: { message: string } | null }>) | null =
    null;

  const signInTriggers: Array<{
    userId: string;
    fail?: boolean;
    throwErr?: boolean;
    afterEmitHook?: () => void;
    deferred: ReturnType<typeof createDeferred<void>>;
  }> = [];
  const signOutTriggers: Array<{
    fail?: boolean;
    deferred: ReturnType<typeof createDeferred<void>>;
  }> = [];

  const statefulSupabase = {
    auth: {
      async getUser() {
        if (getUserOverride) {
          return getUserOverride();
        }
        return { data: { user: sdkSessionUser }, error: null };
      },
      async signInWithPassword({ email }: { email: string }) {
        const userId = email.split("@")[0];
        const deferred = createDeferred<void>();
        const entry: (typeof signInTriggers)[number] = { userId, deferred };
        signInTriggers.push(entry);
        await deferred.promise;
        if (entry.throwErr) {
          throw new Error("Unexpected auth network crash");
        }
        if (entry.fail) {
          return { data: { user: null }, error: { message: "Invalid login credentials" } };
        }
        sdkSessionUser = makeFakeUser(userId, email);
        controllerRef.handleAuthStateChange("SIGNED_IN", {
          user: sdkSessionUser,
        } as Session);
        entry.afterEmitHook?.();
        return { data: { user: sdkSessionUser }, error: null };
      },
      async signOut() {
        const deferred = createDeferred<void>();
        const entry: (typeof signOutTriggers)[number] = { deferred };
        signOutTriggers.push(entry);
        await deferred.promise;
        if (entry.fail) {
          return { error: { message: "Signout failed" } };
        }
        sdkSessionUser = null;
        controllerRef.handleAuthStateChange("SIGNED_OUT", null);
        return { error: null };
      },
    },
  } as unknown as SupabaseClient;

  const controllerRef = createAuthStateController(statefulSupabase, () => {});

  const flush = () => new Promise<void>((r) => setImmediate(r));

  // 1. Scenario A: In-flight delayed signIn followed by signOut -> serialised, BOTH controller & SDK end unauthenticated
  const pSignInA = controllerRef.signIn("uA@example.test", "pw");
  await flush();
  const pSignOutA = controllerRef.signOut();
  await flush();
  assert.equal(signInTriggers.length, 1);
  assert.equal(signOutTriggers.length, 0);

  signInTriggers[0].deferred.resolve();
  assert.equal((await pSignInA).superseded, true);

  await flush();
  assert.equal(signOutTriggers.length, 1);
  signOutTriggers[0].deferred.resolve();
  assert.deepEqual(await pSignOutA, {});
  assert.equal(controllerRef.getSnapshot().status, "unauthenticated");
  assert.equal(controllerRef.getSnapshot().user, null);
  assert.equal(sdkSessionUser, null);

  // 2. Scenario B: In-flight delayed signOut followed by signIn -> serialised, BOTH controller & SDK end authenticated
  sdkSessionUser = makeFakeUser("uPrev");
  const pSignOutB = controllerRef.signOut();
  await flush();
  const pSignInB = controllerRef.signIn("uB@example.test", "pw");
  await flush();
  signOutTriggers[1].deferred.resolve();
  assert.equal((await pSignOutB).superseded, true);

  await flush();
  signInTriggers[1].deferred.resolve();
  assert.deepEqual(await pSignInB, {});
  assert.equal(controllerRef.getSnapshot().status, "authenticated");
  assert.equal(controllerRef.getSnapshot().user?.id, "uB");
  assert.equal(sdkSessionUser?.id, "uB");

  // 3. Competing sign-ins -> u2 wins, u1 superseded
  const pComp1 = controllerRef.signIn("u1@example.test", "pw");
  await flush();
  const pComp2 = controllerRef.signIn("u2@example.test", "pw");
  await flush();
  signInTriggers[2].deferred.resolve();
  assert.equal((await pComp1).superseded, true);
  await flush();
  signInTriggers[3].deferred.resolve();
  assert.deepEqual(await pComp2, {});
  assert.equal(controllerRef.getSnapshot().user?.id, "u2");
  assert.equal(sdkSessionUser?.id, "u2");

  // 4. External SIGNED_OUT delivered WHILE signIn command is genuinely active (after SIGNED_IN, before command returns)
  const pExtTest = controllerRef.signIn("u3@example.test", "pw");
  await flush();
  signInTriggers[4].afterEmitHook = () => {
    sdkSessionUser = null;
    controllerRef.handleAuthStateChange("SIGNED_OUT", null);
  };
  signInTriggers[4].deferred.resolve();
  await pExtTest;
  await flush();
  assert.equal(controllerRef.getSnapshot().status, "unauthenticated");
  assert.equal(controllerRef.getSnapshot().user, null);
  assert.equal(sdkSessionUser, null);

  // 5. TOKEN_REFRESHED during an active failing signOut updates SDK session and reconciles both SDK & controller
  sdkSessionUser = makeFakeUser("u4", "u4@example.test");
  await controllerRef.restoreSession();
  const pRefreshDuringFailSignOut = controllerRef.signOut();
  await flush();
  const refreshedUser = makeFakeUser("u4", "u4-refreshed@example.test");
  sdkSessionUser = refreshedUser;
  controllerRef.handleAuthStateChange("TOKEN_REFRESHED", { user: refreshedUser } as Session);
  signOutTriggers[2].fail = true;
  signOutTriggers[2].deferred.resolve();
  const failSignOutRes = await pRefreshDuringFailSignOut;
  assert.equal(typeof failSignOutRes.error, "string");
  await flush();
  assert.equal(controllerRef.getSnapshot().status, "authenticated");
  assert.equal(controllerRef.getSnapshot().identityVerified, true);
  assert.equal(controllerRef.getSnapshot().user?.email, "u4-refreshed@example.test");
  assert.equal(sdkSessionUser?.email, "u4-refreshed@example.test");

  // 6. 1D-C01: Failed & thrown sign-in for user B while user A has valid session preserves user A
  sdkSessionUser = makeFakeUser("userA", "usera@example.test");
  await controllerRef.restoreSession();
  assert.equal(controllerRef.getSnapshot().user?.id, "userA");

  const pFailUserB = controllerRef.signIn("userB@example.test", "wrong");
  await flush();
  signInTriggers[5].fail = true;
  signInTriggers[5].deferred.resolve();
  const failUserBRes = await pFailUserB;
  assert.equal(failUserBRes.error, "Invalid email or password.");
  assert.equal(controllerRef.getSnapshot().status, "authenticated");
  assert.equal(controllerRef.getSnapshot().identityVerified, true);
  assert.equal(controllerRef.getSnapshot().user?.id, "userA");
  assert.equal(controllerRef.getSnapshot().authError, "Invalid email or password.");
  assert.equal(sdkSessionUser?.id, "userA");

  const pThrowUserB = controllerRef.signIn("userB@example.test", "pw");
  await flush();
  signInTriggers[6].throwErr = true;
  signInTriggers[6].deferred.resolve();
  const throwUserBRes = await pThrowUserB;
  assert.equal(throwUserBRes.error, "Unable to sign in. Please try again.");
  assert.equal(controllerRef.getSnapshot().status, "authenticated");
  assert.equal(controllerRef.getSnapshot().identityVerified, true);
  assert.equal(controllerRef.getSnapshot().user?.id, "userA");
  assert.equal(sdkSessionUser?.id, "userA");

  // 7. 1D-C01: Failed sign-in when SDK session IS cleared reconciles to unauthenticated + preserves error
  sdkSessionUser = null;
  const pFailCleared = controllerRef.signIn("userC@example.test", "wrong");
  await flush();
  signInTriggers[7].fail = true;
  signInTriggers[7].deferred.resolve();
  const failClearedRes = await pFailCleared;
  assert.equal(failClearedRes.error, "Invalid email or password.");
  assert.equal(controllerRef.getSnapshot().status, "unauthenticated");
  assert.equal(controllerRef.getSnapshot().user, null);
  assert.equal(controllerRef.getSnapshot().authError, "Invalid email or password.");

  // 8. 1D-C01: Successful first queued signIn followed by failed second signIn keeps first user
  const pFirstOk = controllerRef.signIn("firstOk@example.test", "pw");
  await flush();
  const pSecondFail = controllerRef.signIn("secondFail@example.test", "wrong");
  await flush();
  signInTriggers[8].deferred.resolve();
  assert.equal((await pFirstOk).superseded, true);
  await flush();
  signInTriggers[9].fail = true;
  signInTriggers[9].deferred.resolve();
  const secondFailRes = await pSecondFail;
  assert.equal(secondFailRes.error, "Invalid email or password.");
  assert.equal(controllerRef.getSnapshot().status, "authenticated");
  assert.equal(controllerRef.getSnapshot().user?.id, "firstOk");
  assert.equal((sdkSessionUser as User | null)?.id, "firstOk");

  // 9. Verification-service failure during post-command reconciliation
  getUserOverride = async () => ({
    data: { user: null },
    error: { message: "Service unavailable" },
  });
  const pReconcileErr = controllerRef.signIn("x@example.test", "wrong");
  await flush();
  signInTriggers[10].fail = true;
  signInTriggers[10].deferred.resolve();
  const reconcileErrRes = await pReconcileErr;
  assert.equal(reconcileErrRes.error, "Invalid email or password.");
  assert.equal(controllerRef.getSnapshot().status, "error");
  assert.equal(controllerRef.getSnapshot().authError, "Invalid email or password.");
  getUserOverride = null;

  // 10. Disposal with pending queued command suppresses mutation and state update
  const pQueuedBeforeDispose = controllerRef.signOut();
  controllerRef.dispose();
  if (signOutTriggers[3]) {
    signOutTriggers[3].deferred.resolve();
  }
  assert.equal((await pQueuedBeforeDispose).superseded, true);
});

test("P1-F02 & P2-R01: Scenario C invalidated getUser releases lifecycle bookkeeping and INITIAL_SESSION schedules replacement verify", async () => {
  type GetUserRes = { data: { user: User | null }; error: { message: string } | null };
  const getUserQueue: Array<ReturnType<typeof createDeferred<GetUserRes>>> = [];
  let failNextSignIn = false;

  const mockSupabase = {
    auth: {
      getUser() {
        const d = createDeferred<GetUserRes>();
        getUserQueue.push(d);
        return d.promise;
      },
      async signInWithPassword() {
        if (failNextSignIn) {
          return { data: { user: null }, error: { message: "Invalid login credentials" } };
        }
        return { data: { user: makeFakeUser("u-1") }, error: null };
      },
      async signOut() {
        return { error: null };
      },
    },
  } as unknown as SupabaseClient;

  const controller = createAuthStateController(mockSupabase, () => {});

  const flush = () => new Promise<void>((r) => setImmediate(r));

  // Scenario C exact reproduction:
  // 1. Start restoreSession()
  const pRestore = controller.restoreSession();
  // 2. Start failing signIn() (invalidates pending restoreSession verifySeq and reconciles via getUserQueue[1])
  failNextSignIn = true;
  const pSignIn = controller.signIn("bad@example.test", "wrong");
  await flush();
  getUserQueue[1].resolve({ data: { user: null }, error: null });
  const signInRes = await pSignIn;
  assert.equal(signInRes.error, "Invalid email or password.");
  // 3. Resolve invalidated initial getUser()
  getUserQueue[0].resolve({ data: { user: null }, error: null });
  await pRestore;
  // 4. Deliver INITIAL_SESSION with user -> MUST schedule replacement getUser() verification!
  controller.handleAuthStateChange("INITIAL_SESSION", {
    user: makeFakeUser("u-1"),
  } as Session);
  assert.equal(controller.getSnapshot().status, "authenticated");
  assert.equal(controller.getSnapshot().identityVerified, false);

  await Promise.resolve();
  assert.equal(getUserQueue.length, 3);
  getUserQueue[2].resolve({ data: { user: makeFakeUser("u-1") }, error: null });
  await Promise.resolve();
  assert.equal(controller.getSnapshot().identityVerified, true);

  // Verification service error vs missing session
  const pErr = controller.restoreSession();
  getUserQueue[3].resolve({ data: { user: null }, error: { message: "Service unavailable" } });
  await pErr;
  assert.equal(controller.getSnapshot().status, "error");
  assert.equal(controller.getSnapshot().authError, "Unable to verify authentication session.");

  const pMissing = controller.restoreSession();
  getUserQueue[4].resolve({ data: { user: null }, error: { message: "Auth session missing!" } });
  await pMissing;
  assert.equal(controller.getSnapshot().status, "unauthenticated");
  assert.equal(controller.getSnapshot().authError, null);
});

test("P1-04 & P2-R03: sanitizeRedirectPath rejects /test, /login, /dashboard, /admin, external, backslash, and control chars", () => {
  const cases: Array<[string | null | undefined, string]> = [
    ["/", "/"],
    ["/book-demo", "/book-demo"],
    ["/platform?ref=nav", "/platform?ref=nav"],
    ["/test", "/"],
    ["https://evil.example/phish", "/"],
    ["//evil.example/phish", "/"],
    ["/\\evil.example", "/"],
    ["/book-demo\u0000", "/"],
    ["/login", "/"],
    ["/dashboard", "/"],
    ["/admin/users", "/"],
    ["", "/"],
    [null, "/"],
  ];

  for (const [input, expected] of cases) {
    assert.equal(
      sanitizeRedirectPath(input, "/"),
      expected,
      `sanitizeRedirectPath(${JSON.stringify(input)}) expected ${expected}`
    );
  }
});

test("P1-07, P2-R04 & P2-R05: legacy auth-token cookies cannot authenticate, and all 14 operational handlers deny access", async () => {
  resetEnvAndMocks();

  // Injecting a synthetic legacy auth-token cookie into proxy must NOT authenticate
  const legacyCookieReq = makeMockNextRequest("/dashboard", {
    "auth-token": "forged.legacy.jwt.token",
  });
  const proxyRes = await proxy(legacyCookieReq);
  assert.equal(proxyRes.status, 307);

  // Legacy /api/auth/* routes return 410
  assert.equal((await authMeRoute.GET()).status, 410);
  assert.equal((await authSigninRoute.POST()).status, 410);
  assert.equal((await authSignupRoute.POST()).status, 410);
  assert.equal((await authSignoutRoute.POST()).status, 410);

  const allOperationalHandlers = [
    adminRoute.GET,
    adminRoute.POST,
    inventoryRoute.GET,
    inventoryRoute.POST,
    inventoryRoute.PUT,
    inventoryRoute.DELETE,
    rescueRoute.GET,
    rescueRoute.POST,
    stockRequestsRoute.GET,
    stockRequestsRoute.POST,
    stockRequestsRoute.PUT,
    stockRequestsRoute.PATCH,
    forecastingRoute.GET,
    forecastingRoute.POST,
  ];

  // Unauthenticated -> 401 across every single handler
  mockGetUserResult = { data: { user: null }, error: null };
  for (const call of allOperationalHandlers) {
    assert.equal((await call()).status, 401);
  }

  // Authenticated with fabricated user_metadata.role -> 503 across every single handler
  mockGetUserResult = {
    data: {
      user: {
        id: "user-1",
        email: "user@example.test",
        user_metadata: { role: "admin", organization_id: "org-1" },
      },
    },
    error: null,
  };
  for (const call of allOperationalHandlers) {
    assert.equal((await call()).status, 503);
  }

  const mapped = mapSupabaseUser(makeFakeUser("user-1"));
  assert.equal(mapped.role, null);
  assert.equal(mapped.organization_id, undefined);
});

test("1E-R02: session termination from unverified state clears a genuine SDK session", async () => {
  let sdkUser: User | null = makeFakeUser("recovery");
  let verifyUnavailable = true;
  let outcome: "returned-error" | "thrown-error" | "success" = "returned-error";
  const sdk = {
    auth: {
      async getUser() {
        return verifyUnavailable
          ? { data: { user: null }, error: { message: "Transient verification outage" } }
          : { data: { user: sdkUser }, error: null };
      },
      async signOut() {
        if (outcome === "returned-error") return { error: { message: "Provider detail" } };
        if (outcome === "thrown-error") throw new Error("Provider detail");
        sdkUser = null;
        return { error: null };
      },
    },
  } as unknown as SupabaseClient;
  const snapshots: Array<{ status: string; user: unknown; identityVerified: boolean }> = [];
  const controller = createAuthStateController(sdk, (snapshot) => snapshots.push(snapshot));
  try {
    await controller.restoreSession();
    assert.equal(snapshots.at(-1)?.status, "error");
    assert.ok(sdkUser);
    for (const failure of ["returned-error", "thrown-error"] as const) {
      outcome = failure;
      const result = await controller.signOut();
      assert.ok(result.error);
      assert.doesNotMatch(result.error, /Provider detail/);
      assert.equal(snapshots.at(-1)?.status, "error");
      assert.ok(sdkUser);
    }
    outcome = "success";
    assert.deepEqual(await controller.signOut(), {});
    verifyUnavailable = false;
    await controller.restoreSession();
    assert.equal(sdkUser, null);
    assert.equal(snapshots.at(-1)?.status, "unauthenticated");
    assert.ok(snapshots.every(s => !s.identityVerified && s.user === null));
  } finally {
    controller.dispose();
  }
});

test.after(() => {
  mock.restoreAll();
  (Module as unknown as {
    _load: (request: string, parent: unknown, isMain: boolean) => unknown;
  })._load = originalLoad;
});
