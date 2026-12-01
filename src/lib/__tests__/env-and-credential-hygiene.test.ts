import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import {
  EnvConfigurationError,
  assertNoPrivilegedPublicKeyConfigured,
  getPublicEnv,
  isPublicSupabaseConfigured,
} from "../env/public";
import {
  getOptionalGmailEnv,
  getRequiredSupabaseServerEnv,
} from "../env/server";
import { AuthService } from "../auth";
import { ConfigValidator } from "../config-validator";
import {
  escapeHtml,
  getCustomerConfirmationHtml,
  getInternalNotificationHtml,
} from "../email-templates";

function makeSyntheticJwt(payload: Record<string, unknown>): string {
  const header = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString(
    "base64url"
  );
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${header}.${body}.synthetic_signature`;
}

const VALID_URL = "https://abcdefghijklmno.supabase.co";
const VALID_ANON_KEY = makeSyntheticJwt({ role: "anon", iss: "supabase" });
const VALID_PUBLISHABLE_KEY = "sb_publishable_synthetic_public_key_12345";
const PRIVILEGED_SERVICE_ROLE_KEY = makeSyntheticJwt({
  role: "service_role",
  iss: "supabase",
});

test("rejects missing required public Supabase configuration", () => {
  assert.throws(
    () =>
      getPublicEnv({
        NODE_ENV: "production",
        NEXT_PUBLIC_SUPABASE_URL: undefined,
        NEXT_PUBLIC_SUPABASE_ANON_KEY: undefined,
      }),
    EnvConfigurationError
  );
  assert.equal(
    isPublicSupabaseConfigured({
      NODE_ENV: "production",
      NEXT_PUBLIC_SUPABASE_URL: "",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "",
    }),
    false
  );
});

test("P1-01: enforces HTTPS in production and allows only loopback HTTP in non-production", () => {
  assert.throws(
    () =>
      getPublicEnv({
        NODE_ENV: "production",
        NEXT_PUBLIC_SUPABASE_URL: "not-a-valid-url",
        NEXT_PUBLIC_SUPABASE_ANON_KEY: VALID_ANON_KEY,
      }),
    EnvConfigurationError
  );
  assert.throws(
    () =>
      getPublicEnv({
        NODE_ENV: "production",
        NEXT_PUBLIC_SUPABASE_URL: "ftp://example.supabase.co",
        NEXT_PUBLIC_SUPABASE_ANON_KEY: VALID_ANON_KEY,
      }),
    EnvConfigurationError
  );
  assert.throws(
    () =>
      getPublicEnv({
        NODE_ENV: "production",
        NEXT_PUBLIC_SUPABASE_URL: "http://localhost:54321",
        NEXT_PUBLIC_SUPABASE_ANON_KEY: VALID_ANON_KEY,
      }),
    EnvConfigurationError
  );
  assert.throws(
    () =>
      getPublicEnv({
        NODE_ENV: "development",
        NEXT_PUBLIC_SUPABASE_URL: "http://localhost.example.com:54321",
        NEXT_PUBLIC_SUPABASE_ANON_KEY: VALID_ANON_KEY,
      }),
    EnvConfigurationError
  );
  assert.throws(
    () =>
      getPublicEnv({
        NODE_ENV: "production",
        NEXT_PUBLIC_SUPABASE_URL: "https://user:pass@abcdefghijklmno.supabase.co",
        NEXT_PUBLIC_SUPABASE_ANON_KEY: VALID_ANON_KEY,
      }),
    EnvConfigurationError
  );

  for (const loopbackUrl of [
    "http://localhost:54321",
    "http://127.0.0.1:54321",
    "http://[::1]:54321",
  ]) {
    const devEnv = getPublicEnv({
      NODE_ENV: "development",
      NEXT_PUBLIC_SUPABASE_URL: loopbackUrl,
      NEXT_PUBLIC_SUPABASE_ANON_KEY: VALID_ANON_KEY,
    });
    assert.equal(devEnv.NEXT_PUBLIC_SUPABASE_URL, loopbackUrl);
  }
});

test("rejects placeholder Supabase URLs and keys", () => {
  assert.throws(
    () =>
      getPublicEnv({
        NODE_ENV: "production",
        NEXT_PUBLIC_SUPABASE_URL: "https://placeholder-project.supabase.co",
        NEXT_PUBLIC_SUPABASE_ANON_KEY: VALID_ANON_KEY,
      }),
    EnvConfigurationError
  );
  assert.throws(
    () =>
      getPublicEnv({
        NODE_ENV: "production",
        NEXT_PUBLIC_SUPABASE_URL: VALID_URL,
        NEXT_PUBLIC_SUPABASE_ANON_KEY: "placeholder-key-that-is-long-enough",
      }),
    EnvConfigurationError
  );
  assert.throws(
    () =>
      getPublicEnv({
        NODE_ENV: "production",
        NEXT_PUBLIC_SUPABASE_URL: "https://your-project-ref.supabase.co",
        NEXT_PUBLIC_SUPABASE_ANON_KEY: VALID_ANON_KEY,
      }),
    EnvConfigurationError
  );
});

test("P1-02: accepts anon JWT and sb_publishable_ keys, rejects privileged or malformed keys", () => {
  const jwtEnv = getPublicEnv({
    NODE_ENV: "production",
    NEXT_PUBLIC_SUPABASE_URL: VALID_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: VALID_ANON_KEY,
  });
  assert.equal(jwtEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY, VALID_ANON_KEY);

  const publishableEnv = getPublicEnv({
    NODE_ENV: "production",
    NEXT_PUBLIC_SUPABASE_URL: VALID_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: VALID_PUBLISHABLE_KEY,
  });
  assert.equal(publishableEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY, VALID_PUBLISHABLE_KEY);

  for (const badKey of [
    PRIVILEGED_SERVICE_ROLE_KEY,
    "sb_secret_synthetic_key_12345",
    "sbp_synthetic_platform_token_12345",
    "not-a-jwt-or-publishable-key",
  ]) {
    assert.throws(
      () =>
        getPublicEnv({
          NODE_ENV: "production",
          NEXT_PUBLIC_SUPABASE_URL: VALID_URL,
          NEXT_PUBLIC_SUPABASE_ANON_KEY: badKey,
        }),
      EnvConfigurationError
    );
  }

  assert.throws(
    () => assertNoPrivilegedPublicKeyConfigured(PRIVILEGED_SERVICE_ROLE_KEY),
    EnvConfigurationError
  );
  assert.doesNotThrow(() => assertNoPrivilegedPublicKeyConfigured(undefined));
});

test("ConfigValidator flags privileged public key as error even in development", () => {
  const prevNodeEnv = process.env.NODE_ENV;
  const prevUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const prevKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  try {
    (process.env as Record<string, string | undefined>).NODE_ENV = "development";
    process.env.NEXT_PUBLIC_SUPABASE_URL = VALID_URL;
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = PRIVILEGED_SERVICE_ROLE_KEY;

    const result = ConfigValidator.validateEnvironment();
    assert.equal(result.isValid, false);
    assert.equal(result.errors.length > 0, true);
  } finally {
    (process.env as Record<string, string | undefined>).NODE_ENV = prevNodeEnv;
    if (prevUrl === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    else process.env.NEXT_PUBLIC_SUPABASE_URL = prevUrl;
    if (prevKey === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    else process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = prevKey;
  }
});

test("returns null for missing or placeholder optional Gmail configuration", () => {
  assert.equal(getOptionalGmailEnv({}), null);
  assert.equal(getOptionalGmailEnv({ GMAIL_USER: "demo@org.test" }), null);
  assert.equal(
    getOptionalGmailEnv({
      GMAIL_USER: "your-smtp-username@example.com",
      GMAIL_PASS: "your-smtp-app-password",
    }),
    null
  );
});

test("prevents server-only env helpers from executing in browser context", () => {
  const originalWindow = (globalThis as { window?: unknown }).window;
  (globalThis as { window?: unknown }).window = {};
  try {
    assert.throws(
      () =>
        getRequiredSupabaseServerEnv({
          NEXT_PUBLIC_SUPABASE_URL: VALID_URL,
          NEXT_PUBLIC_SUPABASE_ANON_KEY: VALID_ANON_KEY,
        }),
      EnvConfigurationError
    );
    assert.throws(() => getOptionalGmailEnv({}), EnvConfigurationError);
  } finally {
    if (originalWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = originalWindow;
    }
  }
});

test("source files contain no hardcoded fallback credential patterns", () => {
  const filesToCheck = [
    "src/lib/supabase.ts",
    "src/lib/auth.ts",
    "src/app/api/book-demo/route.ts",
  ];
  const forbiddenPatterns = [
    /placeholder-project\.supabase\.co/i,
    /DEMO_USERS\s*=/,
    /process\.env\.[A-Z0-9_]+\s*\|\|\s*["'`]/,
    /[A-Za-z0-9._%+-]+@gmail\.com/i,
  ];

  for (const relPath of filesToCheck) {
    const content = fs.readFileSync(path.join(process.cwd(), relPath), "utf8");
    for (const pattern of forbiddenPatterns) {
      assert.equal(
        pattern.test(content),
        false,
        `Forbidden fallback pattern ${pattern} found in ${relPath}`
      );
    }
  }
});

test("legacy AuthService fails closed on signIn, verifyToken, and generateJWT", async () => {
  const signInRes = await AuthService.signIn(
    "synthetic-user@example.test",
    "synthetic-password"
  );
  assert.equal(signInRes.success, false);
  assert.equal(signInRes.token, undefined);

  const verifyRes = await AuthService.verifyToken("forged.jwt.token");
  assert.equal(verifyRes.valid, false);
  assert.equal(verifyRes.user, undefined);

  assert.throws(() =>
    AuthService.generateJWT({
      userId: "synthetic-user-001",
      email: "synthetic-user@example.test",
      role: "admin",
      pharmacyId: "pharm-1",
    })
  );
});

test("P1-05: HTML email templates escape untrusted characters and preserve multiline breaks", () => {
  assert.equal(
    escapeHtml(`<script>alert("x" & 'y')</script>`),
    "&lt;script&gt;alert(&quot;x&quot; &amp; &#39;y&#39;)&lt;/script&gt;"
  );

  const customerHtml = getCustomerConfirmationHtml({
    full_name: `Jane <img src=x onerror=alert(1)>`,
    organization_name: `Org & "Co" 'Ltd'`,
    organization_type: `<b>Retail</b>`,
    work_email: `user+test@example.org`,
    submitted_date: `01 December 2026`,
  });
  assert.equal(customerHtml.includes("<img src=x"), false);
  assert.equal(customerHtml.includes("<b>Retail</b>"), false);
  assert.equal(customerHtml.includes("Org &amp; &quot;Co&quot; &#39;Ltd&#39;"), true);

  const internalHtml = getInternalNotificationHtml({
    full_name: `<script>alert(1)</script>`,
    work_email: `user@example.org`,
    phone: `"123-456"`,
    organization_name: `Org & Sons`,
    organization_type: `Hospital`,
    locations: `2`,
    message: `Line 1 <tag>\r\nLine 2 & "quote"`,
    submitted_at: `01/12/2026`,
  });
  assert.equal(internalHtml.includes("<script>alert(1)</script>"), false);
  assert.equal(internalHtml.includes("<tag>"), false);
  assert.equal(
    internalHtml.includes("Line 1 &lt;tag&gt;<br />Line 2 &amp; &quot;quote&quot;"),
    true
  );
});
