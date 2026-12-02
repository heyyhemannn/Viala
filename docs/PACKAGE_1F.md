# Package 1F engineering verification

## Baseline and scope

The review base is Package 1E commit `4b72205` on `main`. The tracked tree was clean when work began. The old review ZIP was moved to a local scratch directory and its SHA-256 matched the reviewed file. The initial toolchain was Node 20.16.0 and npm 10.8.1. The initial 1E acceptance record contained 35 passing regression cases. ESLint's configured `--ext` command failed under flat config, and the Jest config failed because its CommonJS syntax was loaded as ESM. Running flat ESLint directly reported 283 errors and 165 warnings over 196 files.

During the work, repository HEAD independently advanced to `f89307a`, which contains partial Package 1F changes. The review bundle uses `4b72205` as the comparison base and includes both that commit's changes and the remaining working-tree changes. The implementation did not rewrite Git history. Package 1G, Phase 2, and deployment remain outside this package.

## Dependency decisions

Owner-authorised changes address the production and development advisory findings. The direct changes are Next.js and eslint-config-next 16.0.10 to 16.4.6, ESLint 8.57.1 to 9.39.5, Nodemailer 9.0.1 to 10.1.4 and Zod 4.2.1 to 4.6.6. Unused jsPDF, its adapter, and express-rate-limit were removed. The old direct TypeScript ESLint 6 pair and unused Jest ESLint plugin were removed. Next's flat lint preset supplies its compatible TypeScript plugin. Transitive advisory fixes used compatible lockfile-only updates without forcing dependency changes. Supabase SSR 0.10.3, Supabase SDK 2.108.2, React 19.2.1, TypeScript 5.9.3, Tailwind 4.1.18 and server-only 0.0.1 remain pinned by the lockfile.

The original peer bypass was concealing ESLint 8 against the Next preset's ESLint 9 requirement, while the old TypeScript ESLint 6 pair expected ESLint 8 or lower. The updated tree installs with peer checks enabled. Local final validation uses Node 22.23.5; CI selects the maintained Node 22 line. The baseline and its advisory identifiers, affected lock versions, severity, install paths and dispositions are in [the advisory register](./PACKAGE_1F_ADVISORIES.md).

## Repeatable commands

| Purpose | Command |
| --- | --- |
| Install the locked tree | `npm ci` |
| TypeScript | `npm run typecheck` |
| Flat-config lint | `npm run lint` |
| Full tests | `npm test` |
| Security-focused Node tests | `npm run test:regression -- --test-name-pattern='1E-R02|server-only|privileged'` |
| Actual framework isolation and config guards | `npm run test:framework` |
| Production compile | `npm run build` |
| Emitted output and actual local production HTTP | `npm run test:production` |
| Redacted source scan | `npm run scan:credentials` |
| Owner-approved synthetic hosted run | `npm run test:hosted-auth -- --authorized` |

Run the production verification commands in a clean, credential-free checkout. Supply the workflow's synthetic public URL and publishable fixture when building the bundle for `test:production`; no requests to that fixture origin are expected. The loopback test runs `next start` from an isolated directory. Auth-provider, framework and SMTP mocks occur only in the unit process. The framework fixture compiles the actual protected env module. Jest remains for the three pre-existing ESLint RuleTester cases.

Lint checks every current route and production source dependency and treats warnings as failures. The 75 explicit detached-prototype paths in the lint manifest still participate in TypeScript. A regression rejects any production runtime dependency path to one of those files. That quarantine is limited to existing diagnostics in disconnected prototype material. The obsolete manual smoke scripts remain outside the ordinary runner.

## Production and fonts

Local Latin variable WOFF2 assets preserve the Inter and Plus Jakarta Sans font variables and weights 400–800. System fallback supplies glyphs outside the vendored Latin subsets. Google Fonts distribution asset generations are Inter v20 and Plus Jakarta Sans v12. Included upstream notices are SIL OFL 1.1. The production build no longer fetches Google fonts.

- [Inter Latin asset](https://fonts.gstatic.com/s/inter/v20/UcC73FwrK3iLTeHuS_nVMrMxCp50SjIa1ZL7.woff2) · [Inter OFL](../src/app/fonts/Inter-OFL.txt)
- [Plus Jakarta Sans Latin asset](https://fonts.gstatic.com/s/plusjakartasans/v12/LDIoaomQNQcsA88c7O9yZ4KMCoOg4Ko20yw.woff2) · [Plus Jakarta Sans OFL](../src/app/fonts/PlusJakartaSans-OFL.txt)

Turbopack timed out on the prior locked version after the network font imports were removed. The production command explicitly selects Webpack. The runtime checker inspects App Router route manifests, server dependency traces, executable chunks, and the two emitted font assets. It verifies the actual response headers over a loopback-only production server. The production policy retains inline allowances for existing bootstrap and styling. Nonce-based rendering and compatibility verification remain separate production-readiness work.

## Authentication recovery and hosted scope

A configured client with an identity-verification failure can show **End session** in desktop and mobile navigation. Account identity stays hidden until verification, and the control delegates to the same serialised sign-out and reconciliation path. Session failure feedback is generic. A successful, unsuperseded sign-out follows the existing navigation path.

The owner separately authorised the designated synthetic hosted account. Password entry requires manual browser control. The optional probe builds a disposable production-mode fixture and starts it on `http://127.0.0.1:51101`. Sign-in returns directly to the probe on that origin. Keep the same tab and server through the sign-out checks. The fixture receives only validated public Supabase settings and a forced disabled-email flag, with no local environment file linked or copied. Both browser and server use that same configuration.

The previous probe used a dynamically assigned development origin. Earlier browser handoffs showed a signed-out session after the owner reported a verified identity. This establishes the symptom and the environment difference. The prior login response, cookie continuity and browser storage continuity were not captured, so the specific cause remains unconfirmed. There is no confirmed defect in product authentication.

The fixture reports hosted login, explicit SDK refresh and logout HTTP outcomes separately from Next.js responses. It reports whether an auth cookie reached the server, whether `auth.getUser()` verified the designated identity, and whether the proxy emitted an auth cookie for instrumented requests. It never reports cookie values, tokens or passwords. An explicit SDK refresh does not exercise automatic browser or SSR/proxy refresh. The ordinary production verifier checks that both diagnostic paths return 404 and that the diagnostic route is absent from the build manifest.

## CI and release gates

The GitHub workflow installs on Node 22, executes the TypeScript, lint, tests, redacted scan, framework, production and advisory checks, and uses read-only contents permission with no persisted checkout credentials. The advisory job runs both scopes and fails on high severity. No hosted GitHub Actions run has been performed.

Approved PRD, Architecture and Schema files and all seven schema implementation gates remain intact. Public-demo abuse and streaming-size controls, database grants and RLS, outbound email restrictions and commercial content review remain pre-launch requirements. External credential and historical deployment disposition (1 December 2026):
- **Gmail:** `CLOSED` — owner verified zero active app passwords.
- **Historical application JWT fallback:** `OPEN (RESIDUAL TRUST RISK)` — confirmed present in deployed revisions (`c21e18a`, `0cd4405`, `d24e6f2`; `0cd4405` also removed the `JWT_SECRET` check from `src/lib/config-validator.ts`); actual historical runtime usage remains `UNKNOWN`. Vercel containment verified on 1 December 2026: live dashboard showed Require Log In enabled for All Deployments, Git settings showed no connected repository, and credential-free HTTPS GETs to `viala.vercel.app` and the three retained deployment roots (`viala-6u6b84tp9` `d24e6f2`, `viala-lkf4lnv8h` `0cd4405`, `viala-mruimakef` `c21e18a`) each returned `302` to `vercel.com/sso-api`. No current repository file trusts `JWT_SECRET` (`/api/auth/*` return `410 Gone`; `src/proxy.ts` uses Supabase SSR `getClaims()`). Closure requires confirming no other active external service trusts the old signing secret (or explicit independent acceptance of residual risk).
- **Supabase privileged-key risk:** `OPEN (UNDER INVESTIGATION — RESIDUAL UNCERTAINTY)` — distinct from public `sb_publishable_...` / legacy `anon` client keys and Supabase JWT signing keys, plausible historical privileged credentials during the exposure window are legacy `service_role` JWT and default `sb_secret_...` keys (bypassing RLS). Repository scan passed (`0` real privileged keys in `c21e18a`/`0cd4405`/`d24e6f2` `src/` or local Git history; only synthetic test strings and doc placeholders). Key retirement status is `UNKNOWN`; do not rotate credentials without separate owner authorisation.
- **Vercel containment & Git integration:** `ACCEPTED (REVIEWED SCOPE)` — All Deployments protection and Git disconnection evidence accepted; do not commit, push, or redeploy without separate authorisation.

## Acceptance evidence

| Gate | Status | Evidence |
| --- | --- | --- |
| Clean dependency installation | PASS | Node 22.23.5, clean npm ci, 756 packages with peer checks enabled. |
| Dependency advisory assessment | PASS | Final npm audit exited 0 in both scopes and reported zero advisory entries. Registry results can change. |
| TypeScript and configured lint | PASS | Both commands exit 0. Lint enforces zero warnings in the checked scope; the 75 enumerated detached prototypes remain quarantined. |
| Regression suite and RuleTester | PASS | 36 distinct application tests, including all 35 inherited cases and one new controller test. All three existing ESLint RuleTester cases also pass. |
| Reproducible fonts and production build | PASS | Next.js 16.4.6 Webpack exits 0, emits two WOFF2 assets and finishes without fetching Google Fonts. |
| Actual framework-level server-only check | PASS | Real server import returns 200. Real client import returns 500 with a server-only diagnostic and an import trace to the isolated client fixture. Actual Next config rejects the privileged public key and conflicting aliases without echoing either synthetic value. |
| Actual production startup, route isolation and CSP | PASS | Four public pages 200, /test 404, protected redirect 307 with no-store, all 16 unauthenticated operational/chat methods 401 with no-store, four retired methods 410. The actual CSP includes the validated synthetic Supabase origin and denies arbitrary origins. |
| Emitted production dependency boundary | PASS | Checks inspected 31 App Router entries, 350 unique trace paths, 131 executable JS files and two local font assets. Source traversal separately covered 31 entries and 46 modules. |
| Auth error-state recovery | PASS | Stateful SDK mock covers transient identity verification, returned and thrown sign-out failure and real local mock-session clearance. The navigation test exercises both desktop and mobile controls while keeping unverified identity hidden. |
| Hosted S07 — explicit SDK refresh | PASS | Password login and explicit hosted SDK refresh each returned HTTP 200. Server and browser verified the designated identity across refresh. Automatic browser and SSR refresh were not exercised. |
| Hosted S09 — live sign-out | PASS | Application Sign out returned hosted HTTP 204. After reload the UI was unauthenticated, the server saw no auth cookie and getUser reported a missing session. |
| S10 — post-logout access denial | PASS | In the same tab after sign-out and reload, inventory returned 401 and dashboard navigation redirected to login with the dashboard return path. |
| Extended S11 — authentication cache protection | PARTIAL | Inventory returned 503 before and after explicit refresh and 401 after logout. All three Next.js responses had private/no-store. No proxy cookie write occurred on those requests. The browser did not observe either directive on the separate hosted login, refresh or logout responses. Automatic SSR refresh and its cookie-changing application response remain unverified. |
| Local CI-equivalent execution | PASS | Clean install, typecheck, lint, tests, credential scan, framework checks, production build, production checks and dependency audits were exercised locally with Node 22. |
| Remote GitHub Actions | NOT EXECUTED | Workflow syntax and read-only permissions verified locally. No push or deployment authorised. |
| Redacted scan and Git whitespace | PASS | Source scan reported zero unexpected credential-shaped values. Baseline comparison passed Git whitespace checks. |
| External credential remediation | BLOCKED | Historical runtime use and privileged-key exposure remain unknown. The four anonymous containment checks passed. Credential lifecycle evidence remains outstanding. |

The exact changed-file manifest is included in the review archive and excludes the archive itself, actual environment files, installed dependencies and compiled output.


## Production verifier rerun

The complete `npm run test:production` command exited 0 in the isolated workspace built with a physical `node_modules` directory and the expected synthetic public configuration. It inspected 31 App Router routes, 350 unique trace paths, 131 executable JavaScript files and two local WOFF2 assets, then exercised the full loopback HTTP and CSP matrix (including HTTP `404` assertions for `/datasets/sales_data.csv`, `/datasets/purchase_data.csv`, `/datasets/pharmacy_sales.csv`, `/datasets/pharmacy_purchases.csv`, and `/fixtures/datasets/sales_data.csv`).

Earlier, an isolated run using a symlinked `node_modules` directory outside the temporary tracing root reported 38 in-tree trace paths (`1F-R05`); using a physical `node_modules` installation inside the isolated build root restored full 350-path dependency tracing.

Running the same verifier on the workspace build exited 1 after emitted-artifact checks. The precise failure was the CSP assertion expecting the synthetic Supabase origin, which the workspace build did not contain. That environment mismatch is separate from the passing synthetic verification run. The assertion was retained.

## Dataset isolation and remote Git provenance

- **1F-R04 (Prototype datasets):** Relocated `sales_data.csv`, `purchase_data.csv`, `pharmacy_sales.csv`, and `pharmacy_purchases.csv` from `public/datasets/` into `fixtures/datasets/` with provenance and data-origin uncertainty notes in `fixtures/datasets/README.md`. Detached helpers in `src/lib/data-analytics.ts` no longer fetch `/datasets/*`, no runtime App Router entry imports them, and `fixtures/datasets/*.csv` are excluded from review archives until provenance is established.
- **Remote Git state:** Read-only `git ls-remote origin refs/heads/main`, `git rev-parse origin/main`, and `git rev-parse HEAD` all match `f89307a8cec040efc31fa60c38d2a9598fab0200`. Previous publication authorisation for `f89307a` has not been independently established; history is preserved and no push has been performed.
- **Browser verifier correction (`1F-R06`, `1F-R07`, `1F-R08`, `1F-R09`):** `scripts/hosted-auth-probe.mjs` instruments only the disposable fixture's `/api/inventory` and `/dashboard` proxy path with secret-safe headers (`x-hosted-probe-ssr-refresh-called`, `x-hosted-probe-ssr-refresh-status`, `x-hosted-probe-ssr-refresh-exp`) without recording tokens, request bodies, or cookies. `review/verify-ssr.cjs` enforces actual server refresh + newer `exp` at `V10`, `V11` non-retrigger + `private`/`no-store`, and internal-only temp dir cleanup (removing `--user-data-dir` deletion). `review/test-verify-ssr.cjs` passes 12/12 credential-independent tests (live probe preflight + `1F-R08` directory safety, direct `sanitizeText()` redaction, controlled timeout, unexpected navigation, and 8 mock-live `V01`–`V14` lifecycle/failure cases). Live Task A / Extended S11 sign-in remains paused until the reviewer accepts the corrected verifier.

## Final SSR authentication and acceptance closure

### Automatic SSR refresh mechanism and blocker

In `src/proxy.ts`, `proxy()` delegates to `updateSupabaseSession(request)` (`src/lib/supabase/proxy.ts`), which calls `supabase.auth.getClaims()`. In `@supabase/auth-js` (`GoTrueClient.getClaims`), `getClaims()` calls `this.getSession()`, which triggers a server-side `_callRefreshToken()` (invoking `setAll(cookiesToSet, headers)` and writing `Set-Cookie` plus `Cache-Control: private, no-cache, no-store, must-revalidate, max-age=0` on the Next.js response) only when the access token is expired or within the SDK expiry margin.

The current blocker is access to the original 18:31 IST Chrome session. At 19:57 IST the probe still listened on the original port. The browser controls exposed only the in-app browser and MCP Apps. The authenticated Chrome profile could not be selected. Elapsed time alone cannot establish the actual token expiry or which component refreshed it.

**Recovery and capture procedure.** Use a single verifier attached to the original profile. Before navigating to the application, establish that the verifier can observe a first navigation response and retain only HTTP status, cookie-write presence, cache directives and timing. Obtain the actual expiry timestamp from previously captured sanitised metadata if available. Keep application tabs closed until capture is armed. On the first protected inventory request after expiry, require HTTP 503, a proxy cookie write and private/no-store. On the subsequent request verify the designated identity, cookie propagation and inventory 503. Exercise application sign-out, then verify inventory 401 and dashboard 307 to login. Record missing observations as unverified.

If recovery is impossible, preflight a single persistent browser context and a response observer on a harmless loopback route before authorising any new sign-in. For a future run, capture only the expiration timestamp at sign-in, keep a neutral page open across expiry and keep the same verifier attached through logout. No fresh hosted session was started for this review.

**1 December 2026, 19:40 IST verification attempt.** The production probe was listening at `127.0.0.1:51101`. The original Chrome profile was unavailable through the connected browser controls. The 18:31 IST baseline and nominal token lifetime give an estimated expiry only. Actual token expiry and the first post-expiry response remain unobserved. No authenticated request or sign-out was attempted in this run. Task A remains pending and Extended S11 remains partial. Earlier SDK refresh and logout evidence applies to the earlier run.

### Extended S11 cache and cookie-write matrix (secret-safe)

| Surface / Request | Origin | HTTP status | Cache-Control directives | Auth cookie-write indicator | Status |
| --- | --- | --- | --- | --- | --- |
| Authenticated `/api/inventory` (before & after explicit SDK refresh) | Next.js app | `503` | `private`, `no-store` (also `no-cache`, `must-revalidate`, `max-age=0` in proxy/route headers) | `false` (no proxy cookie write) | `PASS` |
| Signed-out `/api/inventory` | Next.js app | `401` | `private`, `no-store` | `false` | `PASS` |
| Signed-out `/dashboard` redirect | Next.js app | `307` | `private`, `no-cache`, `no-store`, `must-revalidate`, `max-age=0` | `false` | `PASS` |
| Hosted password login / SDK refresh / sign-out | Supabase Auth | `200` / `200` / `204` | `private` and `no-store` not observed on browser XHR | Hosted response (separate origin) | Observed |
| Actual SSR refresh response (with cookie updates) | Next.js app | Not executed | Not executed | Not executed | `UNVERIFIED (BLOCKED)` |
| Subsequent request using SSR-refreshed session | Next.js app | Not executed | Not executed | Not executed | `UNVERIFIED (BLOCKED)` |

## Independent acceptance disposition — 1 December 2026

**HOLD.** Prior local engineering and hosted S07/S09/S10 evidence is retained. Task A and the cookie-writing response required for Extended S11 lack a live capture. Anonymous deployment containment is verified. Historical credential trust and privileged-key retirement remain qualified above. Remote CI is pending separate authorisation. The current review identified no confirmed automatic refresh defect. Package 1F remains open.

### Single-verifier preflight and lockfile investigation

The review archive includes `review/verify-ssr.cjs`. It uses the existing fixed-origin production probe and an isolated Chrome context. Signed-out preflight passed with an inert password-field exercise, same-tab storage continuity across navigation and first-response capture (inventory 401, private/no-store, proxy cookie write false). The live mode requires manual dummy input and verifies continuity before displaying the sign-in link. It waits for the designated identity, retains only the server-issued expiry timestamp, parks the sole tab at about:blank and captures the first inventory navigation after expiry. The hosted leg requires interactive owner input. Its acceptance results remain pending. Run with Node, the path to the installed playwright-core module, and optionally `--live` as the last argument. No repository dependency was added.

The untracked `package-lock 2.json` matches the Git lockfile at both 4b72205 and f89307a byte-for-byte. It is an older baseline copy. Its creator is unknown. Compared with the current canonical lockfile it contains 888 versus 836 package records, 81 extra paths, 29 missing paths and 107 different shared records. Next.js is 16.0.10 in the copy and 16.4.6 in the canonical file. SHA-256 for the copy is `68838eb066f414497f2d9c651f5449ef9d9141bbb22807c398ef508f75d06ca8`. The canonical SHA-256 is `7cb89c73311097d887f8c4254164b25e003db11b3bc4bf55ddcd452ccf66eecd`. Exclude the copy from the archive and any proposed commit.
