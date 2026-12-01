# Historical Repository Audit Baseline

> **Document:** Repository Audit Baseline (`docs/REPOSITORY_AUDIT.md`)  
> **Version:** `0.1`  
> **Status:** Historical Baseline Reference *(audited at commit `d24e6f2b6be53fedf80736f8d85837cefa16d8f7`)*  
> **Date:** 1 December 2026  
> **Scope:** Standalone preservation of the Phase 0 source-code audit findings.

> **Important Limitation:** This document records a **historical source-code audit** of branch `main` at commit `d24e6f2b6be53fedf80736f8d85837cefa16d8f7`. It is **not** a live penetration test, runtime verification, or proof of deployed security. Findings must be re-verified against the current working tree before remediation in Phases 1–2.

---

## 1. Audit Scope & Baseline Context

- **Repository:** `Viala` (temporary working repository name; commercial brand undecided)
- **Audited Git Commit:** `d24e6f2b6be53fedf80736f8d85837cefa16d8f7` (branch `main`)
- **Tooling & Dependencies Observed:** Next.js `16.0.10`, React `19.2.1`, TypeScript `^5.9.3` (`strict: true`), Tailwind CSS `^4`, `@supabase/supabase-js` `^2.108.2`, `zod` `^4.2.1`, `npm` with `package-lock.json` and `.npmrc` (`legacy-peer-deps=true`). `@supabase/ssr` was absent from the lockfile.
- **Verification Environment Limitation:** `node_modules` was not installed in the audited workspace, so `tsc`, `eslint`, `jest`, `next build`, and live database/RLS tests could not be executed.

---

## 2. Files & Components Examined

| Area | Examined Files / Paths |
| :--- | :--- |
| **Auth & Providers** | `src/components/providers/app-providers.tsx`, `src/components/providers/auth-provider.tsx`, `src/components/providers/production-auth-provider.tsx`, `src/lib/auth.ts`, `src/lib/demo-auth.ts`, `src/app/api/auth/signin/route.ts`, `src/proxy.ts`, `src/app/(marketing)/login/page.tsx` |
| **Supabase & Config** | `src/lib/supabase.ts`, `src/lib/config-validator.ts`, `next.config.ts`, `supabase-setup-demo.sql` |
| **API Routes & Persistence** | `src/app/api/inventory/route.ts`, `src/app/api/admin/route.ts`, `src/app/api/rescue-actions/route.ts`, `src/app/api/stock-requests/route.ts`, `src/app/api/demand-forecasting/route.ts`, `src/app/api/chat/route.ts`, `src/app/api/book-demo/route.ts`, `src/lib/db.ts`, `src/types/db.ts` |
| **UI & Upload Components** | `src/components/dashboard/`, `inventory/`, `rescue/`, `billing/`, `quarantine/`, `pos/`, `patients/`, `operations/`, `advanced/`, `src/components/data/excel-upload.tsx`, `src/lib/dataset-processor.ts` |
| **Marketing & Docs** | `src/app/(marketing)/page.tsx`, `outcomes/page.tsx`, `README.md`, legacy `docs/*.md` |

---

## 3. Verified Audit Findings & Security Implications

| ID | Finding | Security / Operational Implication | Recommended Remediation Phase |
| :--- | :--- | :--- | :---: |
| **AUD-01** | **Parallel authentication implementations:** Mounted `AuthProvider` uses Supabase Auth (reading `user_metadata.role`), while `ProductionAuthProvider`, `src/lib/auth.ts`, and `/api/auth/*` implement a separate custom JWT system, and `src/lib/demo-auth.ts` uses `localStorage`. | Split identity authority; `user_metadata.role` and `localStorage` state are not trustworthy authorisation boundaries. | Phase 1–2 |
| **AUD-02** | **Hardcoded demo credentials & secret fallbacks:** `src/lib/auth.ts` embeds `DEMO_USERS` with plaintext passwords and a fallback `JWT_SECRET` literal. `src/app/api/book-demo/route.ts` embeds hardcoded fallback `GMAIL_USER` and `GMAIL_PASS` credentials. | Exposed credentials in source control; predictable JWT signing fallback allows token forgery if reachable. **Affected credentials require immediate revocation/rotation.** | Phase 1 |
| **AUD-03** | **Placeholder Supabase configuration:** `src/lib/supabase.ts` falls back to placeholder URL/key strings when env vars are absent. | Silent misconfiguration instead of failing closed when environment variables are missing. | Phase 1 |
| **AUD-04** | **Proxy authentication limitations:** `src/proxy.ts` checks only the presence of a legacy cookie for `/dashboard` and `/admin` in production and skips the check in development; no server-side OAuth callback exists. | No real server-side session verification or membership enforcement at route boundaries. | Phase 1–2 |
| **AUD-05** | **In-memory mock database in operational APIs:** `/api/inventory`, `/api/rescue-actions`, `/api/stock-requests`, `/api/demand-forecasting`, and `/api/admin` query `src/lib/db.ts` (in-memory mock) without tenant-scoped PostgreSQL persistence or membership checks; `/api/chat` returns hardcoded keyword replies. | Operational data is non-persistent, unisolated across tenants, and unsuitable for production use. | Phase 1 (disconnect) / Phases 2–6 (Postgres) |
| **AUD-06** | **Minimal database schema:** Only `supabase-setup-demo.sql` (`public.demo_requests`) existed; no production migrations for organisations, branches, batches, ledger, claims, or audit logs. | Core operational domain has no database backing yet. | Phase 2–6 |
| **AUD-07** | **Unmounted operational UI & missing routes:** Operational UI components exist under `src/components/`, while `/dashboard` and `/admin` App Router pages referenced by `src/proxy.ts` and `login/page.tsx` do not exist. | Dead redirects and disconnected UI components. | Phase 1–3 |
| **AUD-08** | **Client-side demo upload substitution:** `src/components/data/excel-upload.tsx` and `src/lib/dataset-processor.ts` substitute values for missing inputs rather than preserving nulls and rejecting invalid rows. | Violates PRD §22 data-integrity and medicine-safety rules. | Phase 3 |
| **AUD-09** | **Simulated marketing claims & permissive CSP:** Marketing pages contain simulated financial metrics/testimonials; `next.config.ts` includes permissive `script-src` (`'unsafe-eval'`, `'unsafe-inline'`) and legacy AI origins. | Public claims must be reconciled with verified capabilities; CSP must be tightened to approved origins. | Phase 1 / Pre-Pilot |
| **AUD-10** | **Documentation vs. implementation mismatch:** Pre-Phase-0 docs described features as complete/production-ready despite mock persistence and missing routes. | Misleading onboarding and readiness claims (legacy docs archived to `docs/legacy-pre-phase0/`). | Phase 0 (resolved by baselines) |
