# Technology Stack and Engineering Standards

> **Document:** Technology Stack & Engineering Standards (`docs/STACK.md`)  
> **Version:** `0.1`  
> **Status:** Aligned to Approved Baselines ([PRD v0.9](./PRD.md), [Architecture v0.1](./ARCHITECTURE.md), [Schema v0.9](./SCHEMA.md) — Design Baseline subject to implementation gates)  
> **Date:** 1 December 2026  
> **Scope:** Verified repository stack, target runtime architecture, database/auth conventions, forbidden patterns, and coding standards.

---

## 1. Verified Technology Stack

All versions below are verified from [package.json](../package.json), [package-lock.json](../package-lock.json) (via [Architecture v0.1 §1](./ARCHITECTURE.md)), [.npmrc](../.npmrc), [tsconfig.json](../tsconfig.json), [next.config.ts](../next.config.ts), and [jest.config.cjs](../jest.config.cjs).

### 1.1 Declared & Lockfile-Verified Packages

| Layer | Package | `package.json` Range | Verified Lockfile Version | Notes |
| :--- | :--- | :--- | :--- | :--- |
| **Framework** | `next` | `16.4.6` | `16.4.6` | App Router; `reactCompiler: true` in `next.config.ts` |
| **UI Runtime** | `react`, `react-dom` | `19.2.1` | `19.2.1` | React 19 |
| **Language** | `typescript` | `^5.9.3` | `5.9.3` | `strict: true` in `tsconfig.json`; path alias `@/* → ./src/*` |
| **Styling** | `tailwindcss`, `@tailwindcss/postcss` | `^4` | `4.1.18` | Tailwind CSS v4 |
| **Validation** | `zod` | `4.6.6` | `4.6.6` | Runtime schema validation for API/env/import inputs |
| **Backend SDK** | `@supabase/supabase-js`, `@supabase/ssr` | `^2.108.2`, `0.10.3` | `2.108.2`, `0.10.3` | Supabase client and cookie-based Next.js SSR |
| **Server Boundary** | `server-only` | `^0.0.1` | `0.0.1` | Build-time Client Component import guard |
| **UI Primitives** | `@radix-ui/react-*`, `lucide-react`, `recharts`, `sonner` | Various | See `package-lock.json` | Existing component primitives |
| **Email and detached OCR** | `nodemailer`, `tesseract.js` | `10.1.4`, `^7.0.0` | See `package-lock.json` | Demo email stays disabled. The OCR prototype has no production route. |
| **Testing / Lint** | `eslint` (`9.39.5`), `eslint-config-next` (`16.4.6`), `jest` (`^29.5.0`) | `9.39.5` / `^29.5.0` | See `package-lock.json` | Jest covers the existing CommonJS ESLint rule tests. The application regression suite uses the Node test runner. |

### 1.2 Package Manager & Build Configuration

- **Package manager:** `npm` with a v3 `package-lock.json`.
- **`.npmrc`:** Peer checks are enabled. Use Node.js 22 (22.13 or newer) and `npm ci`.
- **Build:** Next.js uses the Webpack production compiler and locally vendored Inter and Plus Jakarta Sans font assets. See the Package 1F report for the execution results.

### 1.3 Required (Not Yet Adopted) & Proposed Future Dependencies

| Status | Dependency / Tooling | Purpose | Target Phase |
| :--- | :--- | :--- | :---: |
| **Adopted (Package 1D)** | `@supabase/ssr` (`0.10.3`), `server-only` (`0.0.1`) | Cookie-based SSR session handling & build-time server-only boundary | Phase 1 (1D) |
| **Required (not yet configured)** | Supabase CLI & local PostgreSQL test harness | Versioned SQL migrations, local RLS/JWT/command verification | Phase 2 |
| **Required (not yet selected)** | Server-side CSV/XLSX parser (e.g., streaming/bounded parser) | Validated server-side import ingestion (`PRD §22`, `Schema §14`) | Phase 3 |
| **Proposed future** | Browser E2E runner (e.g., Playwright) | End-to-end verification of auth, tenant isolation, and workflows | Phase 2–7 |
| **Conditional future** | Ed25519 signature verifier | Signed-export snapshot verification (`Schema §15`, conditional) | Phase 3+ / 8 |

---

### Engineering verification commands

Use `npm run typecheck`, `npm run lint`, and `npm test`. Use `npm run test:framework` for the real Next.js import boundary. Build with `npm run build` and verify the emitted server, browser files and loopback HTTP responses with `npm run test:production`. The [Package 1F report](./PACKAGE_1F.md) records configuration, evidence and known gates.

## 2. Application Architecture (Modular Monolith)

Per [Architecture v0.1 §4–§5](./ARCHITECTURE.md), the platform is a **modular monolith** consisting of one primary Next.js App Router application and one primary Supabase PostgreSQL database:

| Component | Authoritative Responsibility |
| :--- | :--- |
| **Next.js App Router (`src/app/`)** | Server-rendered/client UI presentation, route handlers / server actions, request validation, and session handling. Never enforces security solely via UI visibility. |
| **Server-Side Domain & Data Layer (`src/modules/`, `src/server/`)** | Pure domain rules (expiry, risk, FEFO, eligibility, financial calculations), Zod contracts, and typed data-access wrappers invoking PostgreSQL queries and restricted DB commands. |
| **Supabase Auth (`auth.users`)** | Sole identity authority (credentials, subject ID `auth.uid()`, session tokens). |
| **PostgreSQL (`supabase/migrations/`)** | Authoritative data store, composite foreign keys, `CHECK` constraints, immutable movement/posting ledgers, audit logs, and transactional `FOR UPDATE` locking. |
| **Row-Level Security (RLS)** | Mandatory database-layer tenant and branch isolation boundary evaluating live `organisation_memberships`, `location_memberships`, and `location_permission_denials`. |
| **Supabase Storage (Private)** | Private bucket storage for uploaded CSV/XLSX import files and `evidence_documents` metadata targets. Public URLs are prohibited. |
| **Selective Realtime** | Optional minimal invalidation signals for `notifications`; durable `notifications` rows remain the source of truth. |

---

## 3. Authentication and Authorisation Conventions

- **Single Auth Authority:** Supabase Auth is the sole identity authority. Legacy custom JWT (`src/lib/auth.ts`) and `localStorage` demo auth (`src/lib/demo-auth.ts`) must be retired.
- **SSR Session Integration:** Use `@supabase/ssr` for server-side cookie session verification and refresh. Remove legacy cookie checks in `src/proxy.ts`.
- **Metadata is Display-Only:** `user_metadata.role` (and similar JWT user metadata claims) must **never** be treated as authoritative authorisation.
- **Per-Action Permission Intersection:** Effective access is evaluated per action `a` at branch `b` via `P_effective(a, b) = P_organisation(a) ∩ P_branch(a, b)` against live membership tables (`Schema §8`), with explicit `DENY` overrides in `location_permission_denials` taking precedence.
- **No `service_role` in User Paths:** `SUPABASE_SERVICE_ROLE_KEY` must never be exposed to browser code and must not be used to bypass RLS for ordinary user requests.

*(Note: Target conventions above contrast with the current repository state documented in [REPOSITORY_AUDIT.md](./REPOSITORY_AUDIT.md).)*

---

## 4. Database Conventions

Derived strictly from [Architecture v0.1](./ARCHITECTURE.md) and [Schema v0.9](./SCHEMA.md):

- **Canonical Tenant Key:** Always use **`organisation_id`** (UK spelling) on every tenant-owned table, and **`branch_id`** (referencing `locations(organisation_id, id)`) on branch-scoped tables.
- **Tenant-Safe Composite Foreign Keys:** Reference parent records via composite `(organisation_id, <entity_id>)` (and `(organisation_id, branch_id, ...)` where branch-scoped) so PostgreSQL rejects cross-tenant or cross-branch links at the constraint layer.
- **Version-Controlled Migrations:** All schema, index, trigger, RLS, and command definitions live in version-controlled SQL migrations under `supabase/migrations/`. Never edit an already-applied migration.
- **Restricted Database Commands:** Invariant-sensitive multi-row mutations execute as named PostgreSQL commands (`Schema §27`) verifying `auth.uid()`, re-reading live memberships, validating idempotency keys, acquiring ordered `FOR UPDATE` locks (`Schema §28`), and committing movements, postings, projections, and `audit_logs` atomically.
- **Immutable Ledger & Projections:** `inventory_movements`, `inventory_movement_postings`, `inventory_portions`, `approvals`, `supplier_claim_events`, `financial_settlements`, `write_offs`, `recovery_allocations`, `financial_reversals`, and `audit_logs` are append-only. Derived projections (`inventory_balances`, `credit_notes` totals) are never directly writable by callers.
- **Numeric & Temporal Discipline:** Monetary values use `numeric(18,4)` (never floating point). System timestamps use UTC `timestamptz`; calendar dates (`interpreted_expiry_date`, `manufacturing_date`) use `date`.

---

## 5. Forbidden Patterns

Each pattern below was identified in [REPOSITORY_AUDIT.md](./REPOSITORY_AUDIT.md) and is **strictly prohibited** in new or refactored code:

| Forbidden Pattern | Legacy Source Identified in Audit | Required Replacement |
| :--- | :--- | :--- |
| Parallel custom JWT authentication | `src/lib/auth.ts`, `/api/auth/*`, `ProductionAuthProvider` | Unified Supabase Auth (`@supabase/ssr`) |
| Hardcoded demo credentials or secret fallbacks | `DEMO_USERS` & `JWT_SECRET` fallback in `src/lib/auth.ts`; `GMAIL_USER`/`GMAIL_PASS` fallback in `src/app/api/book-demo/route.ts` | Server-only env vars failing closed when absent; immediate credential rotation |
| Placeholder Supabase env fallbacks | `src/lib/supabase.ts` placeholder URL/key strings | Fail-closed server/client env validation |
| `localStorage`-based demo authentication | `src/lib/demo-auth.ts`, `NEXT_PUBLIC_FORCE_DEMO_MODE` | Verified Supabase Auth sessions only |
| In-memory mock DB for operational routes | `src/lib/db.ts` used by `/api/inventory`, `/api/admin`, `/api/rescue-actions`, `/api/stock-requests`, `/api/demand-forecasting` | PostgreSQL via RLS + restricted DB commands |
| Client-side authorisation as security boundary | UI-only role checks or trusting client-supplied `organisation_id` | Server-side session + DB membership + PostgreSQL RLS |
| Using `service_role` for ordinary user requests | — | Caller-authenticated Supabase request context + RLS |
| Unverified claims of tenant isolation | — | Automated local PostgreSQL + JWT + RLS isolation tests |

---

## 6. Coding Standards

- **TypeScript:** Maintain `strict: true` (`tsconfig.json`); prohibit `any`, `@ts-ignore`, and unvalidated type assertions on external/DB payloads.
- **Server-Side Validation:** Validate all API request bodies, query params, env vars, and CSV/XLSX import rows at runtime with Zod before domain execution.
- **API Route Contract:** Every protected route handler must follow: **(1)** validate input → **(2)** authenticate server session (`auth.uid()`) → **(3)** derive tenant/branch context from DB memberships (never trust client `organisation_id`) → **(4)** authorise action `a` at branch `b` → **(5)** delegate to domain service / DB command → **(6)** return typed JSON without leaking stack traces or secrets.
- **Error Handling & Logging:** Fail closed on missing config, invalid state transitions, or ambiguous permissions. Redact tokens, passwords, and PII from logs. Never log `process.env` secret values.
- **Environment Configuration:** Separate `NEXT_PUBLIC_*` browser-safe config from server-only secrets. Validate required variables at startup/entry points using `.env.example` as the canonical variable list.
- **Testing:** Write unit tests for pure domain rules (expiry, FEFO, risk, financial math) and integration/security tests against local Supabase for RLS, cross-tenant denial, cross-branch denial, and concurrency locks. Never report a check as passing unless executed after the final edit.
