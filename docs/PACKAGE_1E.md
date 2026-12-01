# Package 1E — Operational Mock-Data Isolation

Status: implemented in the working tree for independent review. Package 1D is the baseline at `374b52d` on `main`. The initial working tree already contained uncommitted 1E changes, which were audited and carried forward. Approved PRD v0.9, Architecture v0.1, and Schema v0.9 are the governing documents. Phase 2 remains gated by all seven schema implementation requirements.

## Inventory and disposition

| Classification | Sources and data | Disposition |
| --- | --- | --- |
| Operational mock | `src/lib/db.ts` and `src/types/db.ts`. Fictional branch, staff and patient-like fixtures, products, inventory and expiry, transfers and stock requests, rescue actions, forecast inputs and simulated persistence. | The root route graph has no runtime path to the store. Table and channel access reject production use. Removed the mock authentication surface, including fake session creation, profile registration and local session persistence. Retained synthetic fixture tables and helpers as disconnected development material. |
| Operational mock | `src/lib/alerts.ts`, `demo-alerts.ts`, `enhanced-alerts.ts`, `forecasting.ts`, `demand-forecasting.ts`, `enhanced-features-adapter.ts`, and the forecasting/scenario and alerts providers. Alerts, fictional forecasts, persisted scenario settings, and in-memory subscriptions. | Detached the prototype providers from the shared layout. The unused alerts provider has an empty unavailable state and only a type dependency on the alerts model. No prototype persistence is mounted on production routes. |
| Prototype interface | Detached `AppLayout`, sidebar/header, and components under `admin`, `advanced`, `analytics`, `billing`, `dashboard`, `data`, `inventory`, `operations`, `patients`, `pos`, `quarantine`, `rescue`, and prototype controls in `ui`. Related hooks and libraries include locally calculated or generated charts, inventory, recommendations, returns, transfers, claims-like recoveries, sustainability and financial metrics. | Retained for possible design reference. There are no matching operational page entries. The root layout no longer imports the operational shell; detached controls do not establish roles or execute production writes. No operational repository was added. |
| Prototype interface | Chatbot UI and helpers, classifier, keyword-driven API replies, fabricated assistant responses and former Gemini integration. | The public route graph does not reach the widget, helpers or AI SDKs. `/api/chat` shares the operational 401/503 boundary. The internal Gemini stub accepts no inputs and returns an unavailable message without issuing a request. Unused external AI SDKs were removed from the install manifest and lockfile. |
| Development fixture | `/test`. Previously issued a browser table request to `demo_requests`. Root fixture scripts and detached diagnostics are not routes. | The server page calls `notFound()` outside development. Its development UI classifies public configuration without performing a connectivity probe, reading tables or displaying environment values. It remains outside the approved auth redirect allowlist. |
| Marketing illustration | Landing, outcomes, impact and related public design examples. | Labelled landing data and workflow examples, removed fabricated testimonial cards, and replaced the outcomes completion action with an inert example label. Retained adjustable illustrative values and visual concepts. Existing public marketing, legal and onboarding claim review remains a pre-public-launch gate. |
| Test fixture | The three Package 1C/1D regression suites and `mock-isolation-and-csp.test.ts`. They use synthetic identity, mocked SMTP, mocked Supabase and credential-classification examples. | Separate from runtime entry points. No hosted writes, live refresh, live sign-out or real email during this package. |
| Genuine configuration | Supabase request-scoped server helpers, the browser AuthProvider, env validators, theme provider, health route and Next.js response headers. | Retained as live foundation code. The authenticated account control uses the existing verified identity and serialised sign-out controller. Authentication still grants no operational permission. |
| Unfinished external integration | Google OAuth and demo email. | OAuth remains disabled. The existing demo endpoint is preserved and outbound demo email remains disabled by default, with public-launch gates unchanged. The email template's remote font URL is email content and does not require a browser CSP origin for the application. |
| Obsolete code | Mock authentication methods and generated sign-in state; fake chat responder; unneeded AI packages and browser origins. | Removed. The four legacy auth HTTP endpoints retain their 410 responses. |

## Targeted marketing review (1E-R01)

| Public page | Finding and disposition |
| --- | --- |
| Pricing | Kept the retail-chain, pharmacy-network and hospital-group examples and labelled the section and each card as hypothetical. Each card now labels its recovery and ROI as illustrative, with the customer-results and financial-guarantee disclosure beside the group. The plan ROI badges and calculator now describe illustrative values, and the calculator's 82% input is identified as an assumption. |
| Home and Outcomes | The existing product preview and walkthrough disclosures remain. Removed the Home page’s implication of proven ROI and recovery by early adopters. Outcomes example actions remain inert. |
| Impact and About | Labelled Impact’s financial and operational figures and calculator as hypothetical, preserved the scenario disclosure, and removed two unsupported decorative performance claims. Labelled About’s hardcoded recovery, city, partner and waste statistics as a hypothetical network example. |
| Blog | Removed the implication of actual customer deployment data and the quantified vendor-return time claim. |
| How It Works | The batch journey and its financial example are already marked as simulated. |
| Other public marketing pages | Reviewed layout, login, get-started, careers, documentation, security, cookie policy, privacy policy and terms. Static navigation and form content did not require a synthetic-data correction. Existing product, onboarding, infrastructure, legal and compliance claims remain under the pre-public-launch content gate. |

## Reachable API and page boundaries

The 401/503 matrix was checked by invoking each exported method with unauthenticated and synthetic authenticated identities. The existing tests include an authenticated identity asserting admin metadata. The response remains denied.

| Route | Implemented methods | Boundary |
| --- | --- | --- |
| `/api/admin` | GET, POST | 401 unauthenticated / 503 authenticated |
| `/api/inventory` | GET, POST, PUT, DELETE | 401 / 503 |
| `/api/rescue-actions` | GET, POST | 401 / 503 |
| `/api/stock-requests` | GET, POST, PUT, PATCH | 401 / 503 |
| `/api/demand-forecasting` | GET, POST | 401 / 503 |
| `/api/chat` | GET, POST | 401 / 503; no provider call |
| `/api/auth/me`, `signin`, `signup`, `signout` | GET for me, POST for the others | 410 |
| `/api/health` | GET | Public liveness only |
| `/api/book-demo` | POST | Existing public validation and failure contracts; mock-only regression execution, no real email or records created |

The marketing navigation exposes **Sign out** for the AuthProvider's authenticated state on desktop and mobile. It preserves public navigation, consumes the reviewed `signOut` result, displays a generic failure for returned or thrown errors, and lets the existing controller reconcile identity and perform the successful redirect. No operational account dashboard was added.

## Browser Content Security Policy

| Directive | Before | Package 1E |
| --- | --- | --- |
| `default-src` | self | self |
| `script-src` | self, inline, eval, Google APIs | self and inline in both modes. Eval remains available in development only. Removed unused Google APIs. |
| `style-src` | self, inline, Google Fonts CSS | self and inline. Removed remote CSS origin. |
| `img-src` | self, data, blob, Google user content | self, data and blob. Removed Google user content. |
| `font-src` | self, data, Google Fonts assets | self and data. `next/font` serves browser font assets locally; reproducible build-time font fetching is a 1F gate. |
| `connect-src` | self, validated Supabase, Gemini, OpenAI | self and the validated configured Supabase origin only. |
| `media-src`, `worker-src` | local and applicable data/blob | Existing local sources and schemes retained. |
| `frame-src` | self | self |
| `frame-ancestors`, `object-src`, `base-uri`, `form-action` | Unspecified | self, none, self, self respectively |

Inline allowances support existing Next.js bootstrapping and inline styling. Nonce-based policy and framework-level verification remain for approved later work. Outbound hyperlinks are navigation and do not need CSP fetch origins. Cookie and authentication cache code were preserved.

## Verification and outstanding gates

- Baseline revision `374b52d`: 27 of 27 regression tests passed from an isolated source checkout.
- Package 1E working tree: 35 of 35 tests passed (exit 0), including all 33 prior tests and two rendered marketing checks, with a clean TypeScript emit for the temporary Node test harness. The main `tsc --noEmit` check also passed. The unit harness substitutes the `server-only` marker in Node. Actual Next.js enforcement stays a 1F gate.
- Targeted ESLint passed on modified production, config and test files. The isolated legacy `db.ts` fixture still has 36 errors and two warnings, down from 42 and four at baseline. Repository-wide lint remediation remains a 1F gate.
- `git diff --check` passed. The dependency traversal covered 31 entry points and 46 local source modules. The root production dependency lock check reported zero issues after removing the four unused AI SDK packages.
- An isolated production build was attempted without environment files or hosted configuration. The first invocation rejected an out-of-root dependency symlink. A retry with local dependency files timed out after 45 seconds during optimisation. Production build and bundle checks remain unverified.
- The redacted source scan found only synthetic test values under the provider-key/JWT patterns, no private key blocks or embedded database URL credentials, and no legacy session identifiers in runtime source. `.env.local` remains Git-ignored.

The dependency test parses imports, re-exports, CommonJS references and literal dynamic imports using the TypeScript parser and module resolver, following relative paths and configured aliases from App Router pages, layouts, API handlers and the proxy. It rejects forbidden targets, unresolved internal script imports and computed import expressions. The graph caught a shared-layout path through the forecasting provider before that provider was detached. This evidence covers local source reachability; inspect the actual production bundle when the build gate passes.

**1E-R02 remains open as a mandatory 1F authentication integration gate.** Exercise transient verification failure with an existing SDK session and controller status `error`, and verify safe logout or session recovery in desktop and mobile navigation. Cover returned and thrown logout failures, actual session termination and post-logout denial. Recovery must preserve the unauthenticated boundary and must never fabricate authenticated identity or grant operational permissions.

S07 actual refresh, S09 live sign-out, S10 post-logout protection and extended S11 authenticated/refresh cache verification remain outstanding. Package 1F also retains the permanent test runner, repository-wide lint remediation, reproducible fonts, production build, framework-level server-only test, dependency assessment and CI gates. Public-launch gates in TASKS.md remain open. Gmail app-password revocation is pending, legacy JWT deployment history is unknown, and any historical unmasked Supabase secret exposure still requires owner verification and remediation. No remediations against external credentials or hosted settings were performed.
