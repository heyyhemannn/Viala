# Implementation Roadmap and Phase Checklist

> **Document:** Implementation Roadmap (`docs/TASKS.md`)  
> **Version:** `0.1`  
> **Status:** Aligned to Approved Baselines ([PRD v0.9](./PRD.md), [Architecture v0.1](./ARCHITECTURE.md), [Schema v0.9](./SCHEMA.md) — Design Baseline subject to implementation gates)  
> **Date:** 1 December 2026  
> **Scope:** Sequenced Phases 1–8 implementation tasks, gates, tests, and evidence requirements.

> **Status Notice:** Phase 1 is **In Progress** (Packages 1A–1E completed; Package 1F engineering work and hosted S07/S09/S10 verified with Extended S11 partial and external credential remediation open; Package 1G and pre-public-launch gates pending). Phases 2–8 are **Not Started**. Design approval of PRD v0.9, Architecture v0.1, and Schema v0.9 does **not** mark any implementation phase complete. Each phase requires explicit approval and verified completion evidence before the next phase begins.

---

## 1. Migration Design & Grouping Principles (Schema v0.9 — 54 Entities)

[Schema v0.9](./SCHEMA.md) defines **54 proposed entities**. Do **not** assume 54 entities equal 54 migrations or a fixed predetermined stage count. Exact SQL migration ordering must be finalised in a **dedicated Phase 2 migration-design review** derived from:

1. **Acyclic Foreign-Key Foundations:** Core tenancy (`organisations`, `profiles`, `organisation_memberships`, `locations`, `location_memberships`, `location_permission_denials`, `audit_logs`, `idempotency_records`, `evidence_documents`) before branch-operational tables.
2. **Cyclic / Mutual Dependencies:** E.g., `inventory_portions.origin_movement_id → inventory_movements` alongside `inventory_movement_postings.portion_id → inventory_portions` (requiring ordered DDL or `DEFERRABLE` / staged FK attachment), and optional provenance FKs (`product_batches.source_transfer_id` when transfer tables are introduced).
3. **Required Functions & Triggers:** Immutability triggers, `BEFORE` verification triggers, deferred paired-posting triggers, and restricted DB commands (`Schema §27`) created alongside or immediately before the tables/policies that depend on them.
4. **Constraints, Partial Unique Indexes & RLS:** Partial unique indexes (`uq_reservation_active_portion`, `uq_claim_active_portion`, `uq_posting_transfer_receipt_role`), RLS policies, and execution-role `REVOKE`/`GRANT` statements applied before any endpoint exposes the corresponding table.

---

## 2. Phase 1 — Engineering Foundation & Security Cleanup

- **Objective:** Establish a clean, fail-closed Next.js engineering foundation and disconnect/remove unsafe legacy authentication, credential fallbacks, and mock operational paths.
- **Scope:** Env validation, `@supabase/ssr` adoption, legacy auth removal, credential-rotation tracking, mock DB isolation, CSP/security header review, CI workflow (`.github/workflows/ci.yml`), and clean app shell.
- **Dependencies:** Phase 0 baselines approved (`PRD v0.9`, `Architecture v0.1`, `Schema v0.9`, `STACK.md`).
- **Tasks:**
  1. Install workspace dependencies (`npm install`) and verify `tsc --noEmit`, `eslint`, `jest`, and `next build`.
  2. Adopt `@supabase/ssr` for cookie-based Next.js App Router session handling; replace legacy cookie checks in `src/proxy.ts`.
  3. Retire `src/lib/auth.ts`, `src/lib/demo-auth.ts`, `ProductionAuthProvider`, and `/api/auth/*`; treat `user_metadata.role` as display-only.
  4. Remove placeholder fallbacks in `src/lib/supabase.ts` and hardcoded credential fallbacks (`JWT_SECRET` in `src/lib/auth.ts`, `GMAIL_USER`/`GMAIL_PASS` in `src/app/api/book-demo/route.ts`); implement Zod-backed fail-closed env validation.
  5. **Credential Rotation Gate:** Record a rotation plan for any exposed credentials (`GMAIL_*`, `JWT_SECRET` if ever used) and require **separate written confirmation/evidence that rotation actually occurred** before staging/pilot.
  6. Disconnect operational routes (`/api/inventory`, `/api/admin`, `/api/rescue-actions`, `/api/stock-requests`, `/api/demand-forecasting`) from `src/lib/db.ts` (return `501` / feature-gated fail-closed responses until their DB-backed phases) and remove unverified marketing claims.
  7. Tighten `next.config.ts` CSP headers against approved Supabase Auth/Storage origins; add `.github/workflows/ci.yml` running lint, typecheck, unit tests, and build.
- **Required Tests:** Env validation unit tests (missing/malformed vars fail closed); legacy auth/mock route disconnection tests; CI lint + typecheck + build pass.
- **Acceptance Criteria:** Zero hardcoded secrets or placeholder fallbacks in `src/`; zero operational routes reading `src/lib/db.ts`; `@supabase/ssr` session refresh verified; CI green.
- **Explicit Exclusions:** No operational Postgres tables, inventory imports, risk calculations, or resolution workflows yet.
- **Blocking Gates & Required Evidence:** Confirmed credential rotation evidence; clean `tsc`, `eslint`, `next build`, and CI run logs.

### Phase 1 Work-Package Gates (Packages 1D–1G & Pre-Public-Launch)

- **Package 1D — Supabase SSR & Authentication Gates (Completed — `374b52d`):**
  - Build-time `server-only` module protection.
  - Browser/server Supabase client separation.
  - Prohibited Client Component import verification.
  - Canonical `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` naming and controlled migration from `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
  - Privileged key rejection before client bundle generation.
  - Verified session refresh and cookie propagation in Next.js 16 `src/proxy.ts`.
  - Removal of legacy authentication (`src/lib/auth.ts`, `src/lib/demo-auth.ts`, `ProductionAuthProvider`, `/api/auth/*`) and metadata-based authorisation.
  - Authentication must not grant operational permissions before Phase 2.
- **Package 1E — Mock-Data Isolation Gates (Completed & Accepted — `4b72205`):**
  - See the [Package 1E report](./PACKAGE_1E.md) for mock-data disposition, the API boundary, and CSP origin decisions.
  - The shared production layout no longer mounts operational prototype providers. The reserved development diagnostic validates public configuration without requesting data, and the marketing navigation uses the existing authenticated sign-out controller.
  - Operational and chat routes fail closed (`401` unauthenticated, `503` authenticated before Phase 2).
- **Package 1F — Engineering Quality, Testing & CI Gates (In Closure Review — intermediate commit `f89307a` + working-tree delta):**
  - See the [Package 1F verification report](./PACKAGE_1F.md) for implementation evidence, controlled hosted verification, and open acceptance gates.
  - Portable, repository-relative regression test configuration (`36` application tests) and permanent test execution commands.
  - ESLint 9 flat-config and Jest CommonJS tooling remediation (`3` ESLint RuleTester cases).
  - Reproducible font loading, successful production `next build --webpack`, and actual Next.js framework-level `server-only` negative import test (`npm run test:framework`) plus production HTTP/CSP verification (`npm run test:production`).
  - Dependency security assessment (`0` npm audit findings in both scopes) and CI workflow (`.github/workflows/ci.yml`; remote GitHub Actions pending push authorisation).
  - Hosted auth verification carried forward from 1D-S: `S07` explicit hosted SDK refresh (`PASS`), `S09` live sign-out (`PASS`), `S10` post-logout denial (`PASS`); `Extended S11` remains `PARTIAL` and live `verify-ssr.cjs --live` (`task-2368`, 1 December 2026) passed `V01`–`V08` before failing at `V09` (`unexpected_navigation` during the 1-hour `about:blank` wait; `V10`–`V14` `NOT EXECUTED`). Automatic SSR refresh (`1F-R02`, `1F-R06`) and cookie-writing response cache protection remain `OPEN` awaiting separate owner authorisation.
  - **Mandatory auth integration gate (1E-R02):** Verified via stateful SDK mock across desktop and mobile navigation (`End session` recovery control, transient identity-verification failure, returned and thrown logout failures, and local mock-session clearance without granting operational permissions).
  - External credential disposition (1 December 2026): Gmail closed by owner verification. Independently observed Vercel All Deployments login protection, Git provider connection choices, and anonymous 302 redirects to Vercel SSO at production and three historical deployment roots. The live project environment list has four entries, superseding the earlier empty-list report. Historical JWT fallback use and historical Supabase privileged-key exposure remain unknown. See PACKAGE_1F.md for remaining trust and key-retirement checks.
  - The single-verifier signed-out Chrome preflight passed; the manual live leg remains pending. Exclude the untracked baseline lockfile copy from the archive and proposed commit.
  - Independent acceptance on hold pending the live automatic SSR capture and outstanding evidence detailed in PACKAGE_1F.md. Remote CI awaits separate authorisation.
- **Package 1G — Final Phase 1 Closure & Hygiene Review (Pending):**
  - Required before Phase 1 can be marked complete.
- **Mandatory Pre-Public-Launch Gates:**
  - Verified distributed abuse prevention for the public demo endpoint (`/api/book-demo`).
  - Verified streaming or upstream request-body size enforcement (beyond post-read 16 KB validation).
  - External email functionality (`BOOK_DEMO_EMAIL_ENABLED`) must remain disabled (`false`) until these controls are approved and verified.
  - Verify `demo_requests` database grants and RLS before exposing the public submission endpoint.
  - Remove or approve unsupported legal identity, branding, product capability, and onboarding claims in existing marketing templates (including `src/lib/email-templates.ts`).

---

## 3. Phase 2 — Database Architecture, Identity, Tenancy & RLS

- **Objective:** Implement the foundational Supabase PostgreSQL schema, Supabase Auth integration, live membership/permission evaluation, RLS policies, and restricted DB command execution model.
- **Scope:** Local Supabase CLI setup; dedicated migration-design review; tenancy, membership, branch, audit, idempotency, and evidence tables (`Schema §§7, 22–24, 26–27`); org/branch onboarding & role management; `action_catalogue` registry enforcement.
- **Dependencies:** Phase 1 complete; Open Decisions in `Schema §35` required before Phase 2 resolved (final action-permission matrix, restricted DB execution-role model, audit/evidence retention policy, emergency owner recovery process).
- **Tasks:**
  1. Complete **Phase 2 Migration-Design Review** and initialise versioned `supabase/migrations/`.
  2. Implement `organisations`, `profiles`, `organisation_memberships`, `organisation_invitations`, `locations`, `location_memberships`, `location_permission_denials`, `audit_logs`, `idempotency_records`, and `evidence_documents` with composite FKs.
  3. Implement `P_effective(a, b) = P_organisation(a) ∩ P_branch(a, b)` with explicit-deny precedence (`location_permission_denials`) and sole-`OWNER` protection.
  4. Implement restricted DB execution role (`Schema §27`) with `REVOKE ALL` / `GRANT EXECUTE` to `authenticated` and `fixed search_path`.
  5. Wire Supabase Auth onboarding/invitation acceptance and `audit_logs` failure/denial logging.
- **Required Tests:** Cross-organisation isolation denial tests (Org A vs. Org B); cross-branch access denial tests; multi-org user role isolation; explicit `DENY` overriding `OWNER`/`ADMIN`; deactivated membership immediate denial; direct Supabase Data API calls under authenticated JWT; `audit_logs` `UPDATE`/`DELETE` denial; `service_role` absence in normal user paths.
- **Acceptance Criteria:** All tenancy/RLS tests pass against local Supabase PostgreSQL with synthetic seed data (`Org Alpha`, `Org Beta`).
- **Explicit Exclusions:** No inventory batches, CSV/XLSX imports, risk engine, resolution cases, or financial tables yet.
- **Mandatory Blocking Gate & Required Evidence:** **Do not proceed beyond Phase 2** until local PostgreSQL test output proves: (1) RLS enabled and enforced on all tenant tables, (2) cross-tenant access denied, (3) cross-branch access follows the approved permission matrix, (4) restricted DB commands cannot bypass intended protections, and (5) ordinary app access never uses unrestricted `service_role`. Must also satisfy **Schema §35.1 Phase 2 Implementation Gates**:
  - **IG-03 (Deferred idempotency completeness):** Deferred trigger validates the final persisted state of each `idempotency_records` row (`FINALIZED` passes, unfinished `ACQUIRED` fails at commit).
  - **IG-04 (Immutable idempotency identity):** `ACQUIRED → FINALIZED` update prohibits changing `organisation_id`, `actor_id`, `command_name`, `idempotency_key`, `payload_hash`, or `recorded_at`.
  - **IG-05 (Sensitive disclosure completeness & FK/migration audit):** Complete fixed reader field allowlists and execution-role grants (`Schema §26.2`), including indirect disclosure via financial attribution, audit, risk, import, and relationship-access surfaces; prove raw Data API, views, embeds, and Realtime cannot bypass them; complete exhaustive FK-target, nullable-reference, and migration dependency audit before DB implementation approval.

---

## 4. Phase 3 — Core Inventory, Movement Ledger & Import Subsystem

- **Objective:** Implement organisation product catalogue, branch-scoped batches, immutable portions, organisation-scoped `inventory_movements`, branch/batch-scoped `inventory_movement_postings`, derived `inventory_balances`, and validated CSV/XLSX imports.
- **Scope:** `suppliers`, `supplier_terms`, `products`, `product_batches`, `inventory_portions`, `inventory_movements`, `inventory_movement_postings`, `inventory_balances`, `inventory_imports`, `inventory_import_rows`, `inventory_import_previews`, `inventory_import_preview_items`, `import_reconciliation_records` (`Schema §§9–14`).
- **Dependencies:** Phase 2 complete and RLS gate passed; Phase 3 Open Decisions resolved (`month_year_expiry_policy`, import parser row/size limits, integer vs. fractional quantity granularity).
- **Tasks:**
  1. Migrate master data, batch/portion/movement/posting ledger, and import tables with `uq_product_batches_canonical` and `RETIRED` immutability triggers.
  2. Implement server-side CSV/XLSX parser into private Supabase Storage (`evidence_documents`) with row-level intentional partial acceptance (`COMPLETED_WITH_REJECTIONS`) and `canonical_adjustment_hash`.
  3. Implement `INITIAL`, `SNAPSHOT` (with `USER_DECLARED` provenance, 5-minute future-timestamp rejection, stale/omitted reconciliation bound to sealed previews), and `ADJUSTMENT` import commands.
  4. Implement manual adjustment (`MANUAL_ADJUSTMENT`) with Manager+ SoD and `QUARANTINE` / `QUARANTINE_RELEASE` commands (`quality_flags`).
  5. Implement deterministic ledger replay verification rebuilding `inventory_balances` from `inventory_movement_postings`.
- **Required Tests:** Conservation equations (`INV-01`, `INV-10`); `INITIAL` duplicate rejection; `canonical_adjustment_hash` duplicate blocking; `RESERVED` protection against negative adjustments/snapshots; `USER_DECLARED` blocked from auto-clearance (`INV-08`); zero-physical-delta `QUARANTINE` postings; 10k-row import benchmark.
- **Acceptance Criteria:** All Phase 3 PRD §30 & §35 scenarios pass against local Postgres.
- **Explicit Exclusions:** No risk scoring/FEFO exposure engine, resolution cases, transfers, or financial claims; no signed-export Ed25519 verifier unless separately approved.
- **Blocking Gates & Required Evidence:** Verified ledger replay test output, import idempotency/stale-snapshot test logs, RLS branch-isolation proof on new tables, and **Schema §35.1 Phase 3 Implementation Gates**:
  - **IG-01 (Fail-closed expiry evaluation):** Missing or invalid interpreted expiry dates must never establish valid or saleable inventory.
  - **IG-02 (Business-date rollover under lock):** An expiry-sensitive command waiting for locks across organisation-local midnight must re-evaluate `org_local_business_date` after acquiring locks and must not authorise an invalid operation using an obsolete transaction-start date.
  - **IG-07 (Unconfigured month/year policy):** Prove unconfigured `MONTH_YEAR` expiry blocks new expiry-dependent supplier-return and other applicable actions, while preserving permitted physical custody close-out.

---

## 5. Phase 4 — Inventory Intelligence & Deterministic Risk Engine

- **Objective:** Implement versioned, reproducible risk rules, FEFO exhaustion calculations, and disjoint risk/exposure reporting (`Natural-Sale At-Risk`, `Pending-Resolution`, `Expired Unresolved`).
- **Scope:** `risk_rules`, `risk_assessments`, `risk_factors`, `risk_snapshots`, `resolution_options` (`Schema §§16, 17.2`).
- **Dependencies:** Phase 3 complete.
- **Tasks:**
  1. Migrate risk tables with composite FKs and append-only enforcement on `risk_assessments` / `risk_factors`.
  2. Implement pure-domain sequential FEFO recurrence (`PRD §18.3`) and `Saleable_Quantity` predicate (`INV-05`).
  3. Implement deterministic risk evaluation producing `risk_assessments`, `risk_factors` (explicit `data_gaps_json` when cost/velocity missing), `risk_snapshots`, and advisory `resolution_options`.
- **Required Tests:** Numerical FEFO worked examples (PRD §18.3 Examples A–F); missing cost stays `NULL` (never `0`); `MONTH_YEAR` unconfigured policy blocks assessment cleanly; zero collapsing of the three disjoint risk measures.
- **Acceptance Criteria:** Re-running `risk_rules` on identical `risk_factors` reproduces identical outputs.
- **Explicit Exclusions:** No ML demand forecasting or automated resolution case creation.
- **Blocking Gates & Required Evidence:** Unit & integration test outputs matching all PRD §18.3 worked examples.

---

## 6. Phase 5 — Resolution Workflows, Approvals & Internal Transfers

- **Objective:** Implement formal resolution cases, task assignments, SoD approvals, portion reservations, physical disposal, and dual-side atomic inter-branch transfers.
- **Scope:** `resolution_cases`, `resolution_tasks`, `approvals`, `reservation_allocations`, `notifications`, `internal_transfers`, `internal_transfer_lines`, `transfer_receipts`, `transfer_discrepancies` (`Schema §§13, 17–18, 23`).
- **Dependencies:** Phase 4 complete; country-specific regulatory workflow rules reviewed (`PRD §32`).
- **Tasks:**
  1. Migrate resolution and transfer tables with `uq_reservation_active_portion`, `uq_posting_transfer_receipt_role`, and deferred `TRANSFER_IN` paired-posting trigger.
  2. Implement `reserve_portions`, `release_reservation`, `decide_case_approval` (`approver_id <> opened_by` + `manager_approval_threshold`), and `record_disposal` (`DISPOSED`).
  3. Implement `dispatch_internal_transfer` (`TRANSFER_OUT`), `confirm_transfer_receipt` (`TRANSFER_IN` paired source-retire + destination-create preserving `origin_portion_id`, `supplier_id`, `purchase_cost_per_unit`), `TRANSFER_RETURN_OUT`/`IN`, `TRANSFER_IN_DISCREPANCY`, and `TRANSFER_LOSS_RECORDED` (`LOST_IN_TRANSIT`).
  4. Implement durable `notifications` inbox and `complete_resolution_case` guards (`INV-11`).
- **Required Tests:** `FOR UPDATE` concurrent reservation race (`INV-02`); SoD self-approval rejection; paired `TRANSFER_IN` completeness & partial receipt; disabled-branch close-out only; `INV-03`, `INV-05`, `INV-11` scenarios (`Schema §33`).
- **Acceptance Criteria:** Zero single-sided `TRANSFER_IN` commits possible; all custody and reservation invariants hold under concurrency tests.
- **Explicit Exclusions:** No supplier claims or financial settlements yet (supplier-return physical dispatch may be staged with Phase 6 if coupled to verified terms).
- **Blocking Gates & Required Evidence:** Concurrency race test logs (`40001`/lock ordering), full transfer conservation test outputs, and **Schema §35.1 Phase 5 Implementation Gate**:
  - **IG-06 (Mixed discrepancy outcomes):** Define and verify the final aggregate outcome for `transfer_discrepancies` resolved through a mixture of late receipts, source returns, and confirmed loss, preserving exact posting-level attribution (`Schema §18`) and keeping the discrepancy open until `Q_unresolved = 0`.

---

## 7. Phase 6 — Supplier-Return Custody, Claims & Financial Reconciliation

- **Objective:** Implement supplier-return custody tracking, independent supplier claims with exact-portion allocations, credit notes, settlements, write-offs, recovery attributions, and lineage-aware reversals.
- **Scope:** `supplier_returns`, `supplier_return_lines`, `supplier_return_discrepancies`, `supplier_claims`, `supplier_claim_allocations`, `supplier_claim_events`, `credit_notes`, `financial_settlements`, `write_offs`, `write_off_portions`, `write_off_claim_attributions`, `settlement_portions`, `recovery_allocations`, `financial_reversals` (`Schema §§19–21`).
- **Dependencies:** Phase 5 complete; Phase 6 Open Decisions resolved (monetary rounding, dual Finance confirmation policy, supplier-terms verification workflow).
- **Tasks:**
  1. Migrate supplier-return, claim, and finance tables with `uq_claim_active_portion` (`ACTIVE`, `CONSUMED`) and canonical financial lock ordering (`Schema §28.1`).
  2. Implement `dispatch_supplier_return` and `reconcile_supplier_return` (`SUPPLIER_RETURN_IN_TRANSIT`, `SUPPLIER_RETURN_PENDING_DISCREPANCY`, `RETURNED`, `SUPPLIER_RETURN_REJECTED_RETURN_TO_BRANCH`, `LOST_IN_TRANSIT`).
  3. Implement `allocate_supplier_claim` (`INV-06` disjoint portion entitlement & `RELEASED` reuse only after physical branch return) and claim lifecycle events (`PREPARED` → `FULLY_RECOVERED` / `CLOSED_PARTIAL`).
  4. Implement `record_credit_note` (derived status), `confirm_financial_settlement` (`CREDIT_APPLIED`, `AGAINST_CREDIT_NOTE`, `DIRECT_CLAIM`), `record_write_off`, `write_off_portions`, `write_off_claim_attributions`, `settlement_portions`, `allocate_recovery_to_write_off` (`INV-07` dual caps), and `record_financial_reversal` (typed FKs, non-bypassable nullability, transactional aggregate cap).
- **Required Tests:** PRD §21.2 ₹10,000 credit/cash example; PRD §21.3 multiple write-offs `RE-2` cap; claimless write-off attribution audit; `record_financial_reversal` concurrency & dependent `recovery_allocations` block; `INV-04`, `INV-06`, `INV-07`, `INV-11` (`Schema §33`).
- **Acceptance Criteria:** Exact arithmetic reconciliation across all financial events and zero bypass of reversal/recovery caps under concurrent races.
- **Explicit Exclusions:** No autonomous supplier negotiation or external accounting ERP sync.
- **Blocking Gates & Required Evidence:** Financial concurrency race logs and exact reconciliation test outputs.

---

## 8. Phase 7 — Analytics, Reporting & Pilot Readiness

- **Objective:** Deliver operational and financial reporting views (preserving distinct denominators and non-collapsed metrics), performance hardening, and pilot operational readiness.
- **Scope:** Management/branch dashboards, recovery rate reporting (`Submitted` vs. `Approved`), audit export, backup/PITR verification, observability.
- **Dependencies:** Phase 6 complete; Supabase paid PITR, region/residency, and pilot cohort decisions confirmed (`Schema §35`).
- **Tasks:**
  1. Implement branch-scoped operational & financial reporting queries (`Schema §30`) with exact PRD §21.2 / §31 denominators.
  2. Verify backup/restore & PITR procedures on dedicated pilot Supabase project; remove any remaining marketing/unverified claims.
  3. Run full E2E suite (auth → org/branch → import → risk → case/transfer → claim/finance → audit).
- **Required Tests:** E2E workflow suite; 10k-row performance & query index verification; backup/restore drill.
- **Acceptance Criteria:** All Phase 1–7 acceptance criteria verified with zero P0/P1 security or data-integrity defects.
- **Explicit Exclusions:** No live POS/ERP replacement or ML forecasting without validated pilot dataset.
- **Blocking Gates & Required Evidence:** Signed security/RLS review, backup/restore drill log, and E2E pass report.

---

## 9. Phase 8 — External Integrations & Conditional Capabilities

- **Objective:** Evaluate and implement separately approved external ERP/POS integrations, `SALE` movement ingestion, conditional signed-export Ed25519 verification (`Schema §15`), and future intelligence capabilities only after validated pilot data exists.
- **Scope:** `signed_export_issuers`, `signed_export_issuer_keys`, `import_verification_evidence`, `verify_signed_import_snapshot`, `SALE` ledger ingestion, and separately scoped ERP connectors.
- **Dependencies:** Phase 7 complete, pilot validated, and explicit product approval per integration (`PRD §28`, `Schema §35`).
- **Tasks / Tests / Acceptance:** Defined per approved Phase 8 specification; key rotation/revocation and `verify_signed_import_snapshot` trust-boundary tests mandatory before enabling `VERIFIED_SOURCE_METADATA`.
- **Explicit Exclusions:** Any clinical decision support, patient-facing messaging, or autonomous financial/regulatory execution remains excluded unless `PRD.md` is formally amended.
