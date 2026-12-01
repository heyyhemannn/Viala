import test, { mock } from "node:test";
import assert from "node:assert/strict";
import Module from "node:module";
import path from "node:path";

// Intercept next/server, @supabase/supabase-js, nodemailer, and @/ path aliases in CJS test runtime
const originalLoad = (Module as unknown as {
  _load: (request: string, parent: unknown, isMain: boolean) => unknown;
})._load;

let mockSupabaseInsertError: { message: string; code?: string } | null = null;
let supabaseInsertCalls = 0;
let sendMailCalls = 0;
let sendMailResults: Array<
  { accepted: string[]; rejected: string[]; messageId?: string } | Error
> = [];
let createClientCalls = 0;
let createTransportCalls = 0;

(Module as unknown as {
  _load: (request: string, parent: unknown, isMain: boolean) => unknown;
})._load = function (request: string, parent: unknown, isMain: boolean) {
  if (request.startsWith("@/")) {
    const compiledRoot = path.resolve(__dirname, "../../../..");
    return originalLoad.call(
      this,
      path.join(compiledRoot, request.slice(2)),
      parent,
      isMain
    );
  }
  if (request === "next/server") {
    return {
      NextResponse: {
        json(body: unknown, init?: { status?: number }) {
          return {
            status: init?.status ?? 200,
            async json() {
              return body;
            },
          };
        },
      },
    };
  }
  if (request === "@supabase/supabase-js") {
    return {
      createClient() {
        createClientCalls += 1;
        return {
          from() {
            return {
              async insert() {
                supabaseInsertCalls += 1;
                return { error: mockSupabaseInsertError };
              },
            };
          },
        };
      },
    };
  }
  if (request === "nodemailer") {
    return {
      createTransport() {
        createTransportCalls += 1;
        return {
          async sendMail() {
            const idx = sendMailCalls;
            sendMailCalls += 1;
            const next = sendMailResults[idx];
            if (next instanceof Error) {
              throw next;
            }
            if (next) {
              return next;
            }
            return {
              accepted: ["recipient@example.org"],
              rejected: [],
              messageId: "mock-msg-id",
            };
          },
        };
      },
    };
  }
  return originalLoad.call(this, request, parent, isMain);
};

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { POST } = require("../route") as typeof import("../route");

function makeSyntheticAnonJwt(): string {
  const header = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString(
    "base64url"
  );
  const payload = Buffer.from(
    JSON.stringify({ role: "anon", iss: "supabase" })
  ).toString("base64url");
  return `${header}.${payload}.synthetic_signature`;
}

function resetMocks() {
  mockSupabaseInsertError = null;
  supabaseInsertCalls = 0;
  createClientCalls = 0;
  sendMailCalls = 0;
  sendMailResults = [];
  createTransportCalls = 0;
  delete process.env.NEXT_PUBLIC_SUPABASE_URL;
  delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  delete process.env.GMAIL_USER;
  delete process.env.GMAIL_PASS;
  delete process.env.BOOK_DEMO_EMAIL_ENABLED;
}

function makeRequest(body: unknown): Request {
  return new Request("http://localhost/api/book-demo", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

function makeRawRequest(rawBody: string): Request {
  return new Request("http://localhost/api/book-demo", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: rawBody,
  });
}

const VALID_BODY = {
  full_name: "Test Pharmacist",
  work_email: "pharmacist@example.org",
  organization_name: "Org Alpha",
};

const VALID_URL = "https://abcdefghijklmno.supabase.co";
const VALID_KEY = makeSyntheticAnonJwt();

test("book-demo returns 500 fail-closed when Supabase configuration is missing", async () => {
  resetMocks();
  const res = await POST(makeRequest(VALID_BODY));
  const json = await res.json();
  assert.equal(res.status, 500);
  assert.equal(json.success, false);
  assert.equal(createClientCalls, 0);
  assert.equal(createTransportCalls, 0);
});

test("P1-03: book-demo rejects malformed JSON, null/array bodies, invalid email, and oversized payloads", async () => {
  resetMocks();
  process.env.NEXT_PUBLIC_SUPABASE_URL = VALID_URL;
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = VALID_KEY;

  const malformedRes = await POST(makeRawRequest("{bad-json"));
  assert.equal(malformedRes.status, 400);

  const nullRes = await POST(makeRequest(null));
  assert.equal(nullRes.status, 400);

  const arrayRes = await POST(makeRequest([VALID_BODY]));
  assert.equal(arrayRes.status, 400);

  const invalidEmailRes = await POST(
    makeRequest({ ...VALID_BODY, work_email: "not-an-email" })
  );
  assert.equal(invalidEmailRes.status, 400);

  const oversizedRes = await POST(
    makeRequest({ ...VALID_BODY, message: "x".repeat(20_000) })
  );
  assert.equal(oversizedRes.status, 413);

  assert.equal(supabaseInsertCalls, 0);
  assert.equal(createTransportCalls, 0);
});

test("P1-03: book-demo keeps outbound public email disabled by default even if Gmail credentials exist", async () => {
  resetMocks();
  process.env.NEXT_PUBLIC_SUPABASE_URL = VALID_URL;
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = VALID_KEY;
  process.env.GMAIL_USER = "alerts@pharmacy-ops.test";
  process.env.GMAIL_PASS = "synthetic-runtime-secret";

  const res = await POST(makeRequest(VALID_BODY));
  const json = await res.json();
  assert.equal(res.status, 200);
  assert.equal(json.success, true);
  assert.equal(json.emailSent, false);
  assert.equal(json.emailStatus, "disabled");
  assert.equal(supabaseInsertCalls, 1);
  assert.equal(createTransportCalls, 0);
  assert.equal(sendMailCalls, 0);
});

test("book-demo disables email safely when Gmail config uses placeholders", async () => {
  resetMocks();
  process.env.NEXT_PUBLIC_SUPABASE_URL = VALID_URL;
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = VALID_KEY;
  process.env.BOOK_DEMO_EMAIL_ENABLED = "true";
  process.env.GMAIL_USER = "your-smtp-username@example.com";
  process.env.GMAIL_PASS = "your-smtp-app-password";

  const res = await POST(makeRequest(VALID_BODY));
  const json = await res.json();
  assert.equal(res.status, 200);
  assert.equal(json.success, true);
  assert.equal(json.emailSent, false);
  assert.equal(json.emailStatus, "disabled");
  assert.equal(createTransportCalls, 0);
});

test("P1-04 & #5: book-demo reports failed when SMTP rejects and sanitises error logs", async () => {
  resetMocks();
  process.env.NEXT_PUBLIC_SUPABASE_URL = VALID_URL;
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = VALID_KEY;
  process.env.BOOK_DEMO_EMAIL_ENABLED = "true";
  process.env.GMAIL_USER = "alerts@pharmacy-ops.test";
  process.env.GMAIL_PASS = "synthetic-runtime-secret";
  sendMailResults = [
    new Error("SMTP auth failed SENSITIVE_SMTP_LEAK_999"),
    new Error("SMTP auth failed SENSITIVE_SMTP_LEAK_999"),
  ];

  const loggedMessages: string[] = [];
  const origConsoleError = console.error;
  console.error = (...args: unknown[]) => {
    loggedMessages.push(args.map((a) => JSON.stringify(a)).join(" "));
  };

  try {
    const res = await POST(makeRequest(VALID_BODY));
    const json = await res.json();
    assert.equal(res.status, 200);
    assert.equal(json.success, true);
    assert.equal(json.emailSent, false);
    assert.equal(json.emailStatus, "failed");
    assert.equal(supabaseInsertCalls, 1);
    assert.equal(createTransportCalls, 1);
    assert.equal(
      loggedMessages.some((m) => m.includes("SENSITIVE_SMTP_LEAK_999")),
      false
    );
  } finally {
    console.error = origConsoleError;
  }
});

test("#5: book-demo distinguishes partial email acceptance from full sent", async () => {
  resetMocks();
  process.env.NEXT_PUBLIC_SUPABASE_URL = VALID_URL;
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = VALID_KEY;
  process.env.BOOK_DEMO_EMAIL_ENABLED = "true";
  process.env.GMAIL_USER = "alerts@pharmacy-ops.test";
  process.env.GMAIL_PASS = "synthetic-runtime-secret";
  sendMailResults = [
    { accepted: ["pharmacist@example.org"], rejected: [] },
    { accepted: [], rejected: ["alerts@pharmacy-ops.test"] },
  ];

  const res = await POST(makeRequest(VALID_BODY));
  const json = await res.json();
  assert.equal(res.status, 200);
  assert.equal(json.success, true);
  assert.equal(json.emailSent, true);
  assert.equal(json.emailStatus, "partial");
  assert.equal(sendMailCalls, 2);
});

test("book-demo reports emailSent: true and emailStatus: sent on mocked SMTP acceptance", async () => {
  resetMocks();
  process.env.NEXT_PUBLIC_SUPABASE_URL = VALID_URL;
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = VALID_KEY;
  process.env.BOOK_DEMO_EMAIL_ENABLED = "true";
  process.env.GMAIL_USER = "alerts@pharmacy-ops.test";
  process.env.GMAIL_PASS = "synthetic-runtime-secret";

  const res = await POST(makeRequest(VALID_BODY));
  const json = await res.json();
  assert.equal(res.status, 200);
  assert.equal(json.success, true);
  assert.equal(json.emailSent, true);
  assert.equal(json.emailStatus, "sent");
  assert.equal(supabaseInsertCalls, 1);
  assert.equal(sendMailCalls, 2);
});

test("P1-04: book-demo sanitises DB errors in both HTTP response and server logs", async () => {
  resetMocks();
  process.env.NEXT_PUBLIC_SUPABASE_URL = VALID_URL;
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = VALID_KEY;
  process.env.BOOK_DEMO_EMAIL_ENABLED = "true";
  process.env.GMAIL_USER = "alerts@pharmacy-ops.test";
  process.env.GMAIL_PASS = "synthetic-runtime-secret";
  mockSupabaseInsertError = {
    code: "23505",
    message: "SENSITIVE_DB_LEAK_TOKEN_999 constraint detail",
  };

  const loggedMessages: string[] = [];
  const origConsoleError = console.error;
  console.error = (...args: unknown[]) => {
    loggedMessages.push(args.map((a) => JSON.stringify(a)).join(" "));
  };

  try {
    const res = await POST(makeRequest(VALID_BODY));
    const json = await res.json();
    assert.equal(res.status, 500);
    assert.equal(json.success, false);
    assert.equal(JSON.stringify(json).includes("SENSITIVE_DB_LEAK_TOKEN_999"), false);
    assert.equal(JSON.stringify(json).includes("synthetic-runtime-secret"), false);
    assert.equal(
      loggedMessages.some((m) => m.includes("SENSITIVE_DB_LEAK_TOKEN_999")),
      false
    );
    assert.equal(createTransportCalls, 0);
  } finally {
    console.error = origConsoleError;
  }
});

test("1C-F01: book-demo redacts arbitrary provider error.code strings from logs and responses", async () => {
  resetMocks();
  process.env.NEXT_PUBLIC_SUPABASE_URL = VALID_URL;
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = VALID_KEY;
  mockSupabaseInsertError = {
    code: "SENSITIVE_CODE_LEAK_777",
    message: "SENSITIVE_MSG_LEAK_777",
  };

  const loggedMessages: string[] = [];
  const origConsoleError = console.error;
  console.error = (...args: unknown[]) => {
    loggedMessages.push(args.map((a) => JSON.stringify(a)).join(" "));
  };

  try {
    const res = await POST(makeRequest(VALID_BODY));
    const json = await res.json();
    assert.equal(res.status, 500);
    assert.equal(json.success, false);
    assert.equal(JSON.stringify(json).includes("SENSITIVE_CODE_LEAK_777"), false);
    assert.equal(JSON.stringify(json).includes("SENSITIVE_MSG_LEAK_777"), false);
    assert.equal(
      loggedMessages.some((m) => m.includes("SENSITIVE_CODE_LEAK_777")),
      false
    );
    assert.equal(
      loggedMessages.some((m) => m.includes("SENSITIVE_MSG_LEAK_777")),
      false
    );
    assert.equal(
      loggedMessages.some((m) => m.includes('"code":"unknown"')),
      true
    );
  } finally {
    console.error = origConsoleError;
  }
});

test.after(() => {
  mock.restoreAll();
  (Module as unknown as {
    _load: (request: string, parent: unknown, isMain: boolean) => unknown;
  })._load = originalLoad;
});
