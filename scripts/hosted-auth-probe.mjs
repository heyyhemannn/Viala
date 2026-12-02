import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseEnv } from "node:util";
import { nextBin, withNext } from "./next-verification.mjs";
import { getPublicEnv } from "../src/lib/env/public.ts";

if (!process.argv.includes("--authorized")) {
  throw new Error("Run only after separate owner approval for the designated synthetic account.");
}

const root = fileURLToPath(new URL("../", import.meta.url));
const port = 51101;
const probe = "/hosted-auth-probe";
const local = parseEnv(readFileSync(join(root, ".env.local"), "utf8"));
const { NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY } = getPublicEnv({
  NODE_ENV: "production",
  NEXT_PUBLIC_SUPABASE_URL: local.NEXT_PUBLIC_SUPABASE_URL,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: local.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: local.NEXT_PUBLIC_SUPABASE_ANON_KEY,
});
const env = {
  PATH: process.env.PATH,
  NEXT_TELEMETRY_DISABLED: "1",
  BOOK_DEMO_EMAIL_ENABLED: "false",
  NEXT_PUBLIC_SUPABASE_URL,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
};

function replaceOnce(file, before, after) {
  const source = readFileSync(file, "utf8");
  if (source.split(before).length !== 2) throw new Error("Probe instrumentation marker changed.");
  writeFileSync(file, source.replace(before, after));
}

const scratch = join(root, ".test-output");
mkdirSync(scratch, { recursive: true });
const fixture = mkdtempSync(join(scratch, "hosted-probe-"));
try {
  for (const name of ["package.json", "tsconfig.json", "next.config.ts", "postcss.config.mjs", "src", "public"]) {
    cpSync(join(root, name), join(fixture, name), { recursive: true });
  }
  const layout = join(fixture, "src/components/layout/root-layout-client.tsx");
  replaceOnce(layout, "const STANDALONE_PAGES = [", "const STANDALONE_PAGES = [\n  '/hosted-auth-probe',");
  const authState = join(fixture, "src/lib/supabase/auth-state.ts");
  const redirectAllowlist = "export const APPROVED_INTERNAL_ROUTES = new Set<string>([";
  replaceOnce(authState, redirectAllowlist, redirectAllowlist + '\n  "/hosted-auth-probe",');

  // Only categorical HTTP evidence crosses from the SDK into tab-local storage.
  const clientPath = join(fixture, "src/lib/supabase/client.ts");
  replaceOnce(clientPath, "    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY\n  );", `    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    { global: { fetch: async (input, init) => {
      const response = await fetch(input, init);
      const url = new URL(typeof input === "object" && "url" in input ? input.url : String(input));
      let step: string | null = null;
      if (url.origin === new URL(env.NEXT_PUBLIC_SUPABASE_URL).origin) {
        if (url.pathname.endsWith("/auth/v1/logout")) step = "sign-out";
        if (url.pathname.endsWith("/auth/v1/token")) {
          const grant = url.searchParams.get("grant_type");
          if (grant === "password") step = "password login";
          if (grant === "refresh_token") step = "SDK refresh";
        }
      }
      if (step) {
        const policy = response.headers.get("cache-control")?.toLowerCase().split(",").map(s => s.trim()) ?? [];
        const result = [response.status, policy.includes("private"), policy.includes("no-store")];
        try { sessionStorage.setItem("hosted-probe:" + step, JSON.stringify(result)); } catch {}
      }
      return response;
    } } }
  );`);

  // Request-scoped SDK fetch wrapper confined to the disposable fixture (no globalThis.fetch mutation).
  const fixtureLibProxy = join(fixture, "src/lib/supabase/proxy.ts");
  replaceOnce(
    fixtureLibProxy,
    "  const supabase = createServerClient(\n    env.NEXT_PUBLIC_SUPABASE_URL,\n    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,\n    {",
    `  let ssrRefreshCalled = false;
  let ssrRefreshStatus = "none";
  let ssrRefreshExp = "none";
  const supabaseOrigin = new URL(env.NEXT_PUBLIC_SUPABASE_URL).origin;
  const supabase = createServerClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      global: {
        fetch: async (input, init) => {
          const res = await fetch(input, init);
          try {
            const u = new URL(typeof input === "object" && "url" in input ? input.url : String(input));
            if (u.origin === supabaseOrigin && u.pathname.endsWith("/auth/v1/token") && u.searchParams.get("grant_type") === "refresh_token") {
              ssrRefreshCalled = true;
              ssrRefreshStatus = String(res.status);
              if (res.ok) {
                const body = await res.clone().json();
                if (Number.isSafeInteger(body?.expires_at)) ssrRefreshExp = String(body.expires_at);
              }
            }
          } catch {}
          return res;
        },
      },`
  );
  replaceOnce(
    fixtureLibProxy,
    "  try {\n    const { data, error } = await supabase.auth.getClaims();",
    `  try {
    const { data, error } = await supabase.auth.getClaims();
    supabaseResponse.headers.set("x-hosted-probe-ssr-refresh-called", String(ssrRefreshCalled));
    supabaseResponse.headers.set("x-hosted-probe-ssr-refresh-status", ssrRefreshStatus);
    supabaseResponse.headers.set("x-hosted-probe-ssr-refresh-exp", ssrRefreshExp);`
  );

  const fixtureProxy = join(fixture, "src/proxy.ts");
  replaceOnce(fixtureProxy, "export async function proxy(request: NextRequest) {", `export async function proxy(request: NextRequest) {
  const response = await productProxy(request);
  const path = request.nextUrl.pathname;
  if (path === "/api/inventory" || path === "/dashboard") {
    response.headers.set("x-hosted-probe-cookie-write", String(response.cookies.getAll().some(({ name }) =>
      /^sb-.+-auth-token(?:\\.\\d+)?$/.test(name))));
    if (!response.headers.has("x-hosted-probe-ssr-refresh-called")) {
      response.headers.set("x-hosted-probe-ssr-refresh-called", "false");
      response.headers.set("x-hosted-probe-ssr-refresh-status", "none");
      response.headers.set("x-hosted-probe-ssr-refresh-exp", "none");
    }
  } else {
    response.headers.delete("x-hosted-probe-ssr-refresh-called");
    response.headers.delete("x-hosted-probe-ssr-refresh-status");
    response.headers.delete("x-hosted-probe-ssr-refresh-exp");
  }
  return response;
}

async function productProxy(request: NextRequest) {`);

  const identity = join(fixture, "src/app/(marketing)/hosted-auth-probe/identity/route.ts");
  mkdirSync(dirname(identity), { recursive: true });
  writeFileSync(identity, `
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function GET() {
  const cookiePresent = (await cookies()).getAll().some(({ name }) =>
    /^sb-.+-auth-token(?:\\.\\d+)?$/.test(name));
  const sdk = await createServerSupabaseClient();
  const { data, error } = await sdk.auth.getUser();
  const identity = data.user?.email === "smoke-test@example.test" ? "designated verified" :
    data.user ? "other identity" : error?.name === "AuthSessionMissingError" ? "missing session" :
      error ? "verification error" : "unverified";
  return NextResponse.json({ cookiePresent, identity }, { headers: { "Cache-Control": "private, no-store" } });
}
`);

  writeFileSync(join(dirname(dirname(identity)), "page.tsx"), `
"use client";
import { useState } from "react";
import { useAuth } from "@/components/providers/auth-provider";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";

const account = "smoke-test@example.test";
type Evidence = Record<string, unknown>;

async function responseEvidence(path: string) {
  const response = await fetch(path, { cache: "no-store", redirect: "manual" });
  const policy = response.headers.get("cache-control")?.toLowerCase().split(",").map(s => s.trim()) ?? [];
  return {
    status: response.type === "opaqueredirect" ? "browser-opaque redirect" : response.status,
    private: response.headers.has("cache-control") ? policy.includes("private") : null,
    noStore: response.headers.has("cache-control") ? policy.includes("no-store") : null,
    authCookieWrite: response.headers.get("x-hosted-probe-cookie-write"),
  };
}

export default function HostedAuthProbe() {
  const { status, user, identityVerified } = useAuth();
  const [evidence, setEvidence] = useState<Evidence>({});
  const [busy, setBusy] = useState(false);
  const designated = status === "authenticated" && identityVerified && user?.email === account;

  async function record(refresh: boolean) {
    setBusy(true);
    const result: Evidence = {};
    try {
      result.browserState = status;
      result.designatedIdentity = designated;
      result.serverBefore = await (await fetch("/hosted-auth-probe/identity", { cache: "no-store" })).json();
      result.inventoryBefore = await responseEvidence("/api/inventory");
      if (refresh && designated) {
        const sdk = createBrowserSupabaseClient();
        const before = await sdk.auth.getUser();
        if (!before.error && before.data.user?.email === account) {
          sessionStorage.removeItem("hosted-probe:SDK refresh");
          const refreshed = await sdk.auth.refreshSession();
          result.sdkRefreshSucceeded = !refreshed.error && Boolean(refreshed.data.session);
          const after = await sdk.auth.getUser();
          result.identityAfterRefresh = !after.error && after.data.user?.email === account;
          result.serverAfterRefresh = await (await fetch("/hosted-auth-probe/identity", { cache: "no-store" })).json();
          result.inventoryAfterRefresh = await responseEvidence("/api/inventory");
        }
      }
      for (const step of ["password login", "SDK refresh", "sign-out"]) {
        const observation = sessionStorage.getItem("hosted-probe:" + step);
        if (observation) result[step + " (HTTP, private, no-store)"] = JSON.parse(observation);
      }
    } catch {
      result.error = "Probe verification did not complete";
    } finally {
      setEvidence(result);
      setBusy(false);
    }
  }

  return <main className="mx-auto max-w-2xl p-8">
    <h1>Hosted authentication verification</h1>
    <p>{designated ? "Designated test identity verified" : "Designated test identity not verified"}</p>
    <p>Application session state: {status}</p>
    <a href="/login?redirectedFrom=%2Fhosted-auth-probe">Open sign-in on this origin</a>
    <p>Stay on this origin. Capture the baseline, run refresh, use the application Sign out control,
       reload this page, then capture the signed-out state.</p>
    <button type="button" disabled={busy} onClick={() => record(false)}>Capture session and inventory evidence</button>
    <button type="button" disabled={busy || !designated} onClick={() => record(true)}>Exercise actual SDK refresh</button>
    <pre role="status">{JSON.stringify(evidence, null, 2)}</pre>
  </main>;
}
`);

  const build = spawnSync(process.execPath, [nextBin, "build", "--webpack"], {
    cwd: fixture, env, stdio: "ignore",
  });
  if (build.status !== 0) throw new Error("Isolated production probe build failed; raw build output was withheld.");
  await withNext(fixture, ["start"], env, async (request, _logs, base) => {
    const page = await request(probe);
    if (page.status !== 200) throw new Error("Isolated production probe route did not reach readiness.");
    console.log("Loopback production verification: " + base + probe);
    console.log("Enter the designated test account password manually in the same tab; record only categorical results.");
    await new Promise((resolve) => {
      process.once("SIGINT", resolve);
      process.once("SIGTERM", resolve);
    });
  }, port);
} finally {
  rmSync(fixture, { recursive: true, force: true });
}
