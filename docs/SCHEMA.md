# Database Schema Specification

## 1. Document Control

| Item | Record |
| :--- | :--- |
| **Document** | Database Schema Specification (`docs/SCHEMA.md`) |
| **Version** | `0.9` |
| **Status** | **Approved Design Baseline** *(subject to §§35–35.1 implementation gates — not yet implemented in PostgreSQL)* |
| **Date** | 1 December 2026 |
| **Product brand** | Undecided (`Viala` is a temporary repository label only) |
| **Source baselines** | 1. [PRD v0.9 — Approved 1 December 2026](./PRD.md)<br>2. [System Architecture v0.1 — Approved by Project Owner 1 December 2026](./ARCHITECTURE.md) *(note: `ARCHITECTURE.md` file header is approved baseline; commit `7dbd6a1`)* |
| **Scope** | Logical and physical PostgreSQL database design for MVP and controlled pilot (Phases 2–7) |
| **Intended audience** | Backend engineers, database/security reviewers, product owner, and AI coding agents |
| **Change history** | `v0.1`–`v0.8` (1 Dec 2026): Iterative schema specifications and review passes through `v0.8` (`P1-01`..`P1-05`, transfer direction/rerouting, discrepancy opening & attribution, `idempotency_records`, 54-entity RLS matrix).<br>`v0.9` (1 Dec 2026): Targeted specification closure resolving v0.8 review findings (`P1-01`–`P1-04`, `P2-02`–`P2-06`). **Conditionally approved as the Phase 0 database design baseline** following independent review, subject to `§§35–35.1` implementation acceptance gates (`IG-01`–`IG-07`) and Phase 2 PostgreSQL/RLS verification. |

> **Important:** This document is a **proposed database schema specification**, not an implemented database. No SQL migrations have been generated, no tables or RLS policies have been created, and no runtime tests have been executed.

---

## 2. Purpose and Design Objectives

This schema translates the approved product rules in PRD v0.9 and modular monolith boundaries in Architecture v0.1 into a coherent PostgreSQL data model hosted on Supabase.

### 2.1 Supported Capabilities
- **Multi-tenant isolation:** Strict `organisation_id` scoping on every tenant-owned table, enforced via composite foreign keys, Row-Level Security (RLS), and restricted database commands.
- **Organisation & branch access control:** Users can belong to multiple organisations with distinct organisation-level roles and branch-level narrowing overrides (`P_effective(a, b) = P_organisation(a) ∩ P_branch(a, b)`).
- **Immutable quantity lineage:** Exact `inventory_portions`, append-only `inventory_movements`, and replayable `inventory_movement_postings` preserve origin, supplier, cost attribution, splits, transfers, reservations, custody/quality transitions (including zero-physical-delta postings), and terminal dispositions.
- **Inventory imports:** Staged `INITIAL`, `SNAPSHOT`, and `ADJUSTMENT` imports with `file_content_hash`, `canonical_adjustment_hash`, `idempotency_key`, `USER_DECLARED` vs. restricted server-verified `VERIFIED_SOURCE_METADATA` provenance (`import_verification_evidence`), and `COMPLETED_WITH_REJECTIONS`.
- **Deterministic risk assessment:** Versioned, reproducible `risk_rules`, `risk_assessments`, `risk_factors`, and `risk_snapshots` preserving `Natural-Sale At-Risk`, `Pending-Resolution`, and `Expired Unresolved` without collapsing them.
- **Resolution workflows:** Multiple non-overlapping `resolution_cases` per batch, `resolution_options`, `resolution_tasks`, immutable `approvals`, and disjoint `reservation_allocations`.
- **Internal transfers:** `internal_transfers`, `internal_transfer_lines`, `transfer_receipts`, and `transfer_discrepancies` supporting partial receipts, `TRANSFER_RETURN_OUT`/`IN`, and `TRANSFER_LOSS_RECORDED` (`LOST_IN_TRANSIT`).
- **Supplier-return custody:** `supplier_returns`, `supplier_return_lines`, `supplier_return_discrepancies` separating `SUPPLIER_RETURN_IN_TRANSIT`, `SUPPLIER_RETURN_PENDING_DISCREPANCY`, `RETURNED`, `SUPPLIER_RETURN_REJECTED_RETURN_TO_BRANCH`, and `LOST_IN_TRANSIT`.
- **Supplier claims & financial reconciliation:** Independent `supplier_claims`, exact-portion `supplier_claim_allocations`, `credit_notes` (derived status), `financial_settlements` (`CREDIT_APPLIED`, `AGAINST_CREDIT_NOTE`, `DIRECT_CLAIM`), `write_offs`, and bounded `recovery_allocations`.
- **Auditability & notifications:** Append-only `audit_logs`, durable `notifications`, `idempotency_records`, and private Storage `evidence_documents`.

### 2.2 Explicitly Excluded from Schema (MVP)
- Patient-identifiable records, prescriptions, clinical histories, or patient notifications.
- POS/billing ledgers, automated supplier payments, or open medicine/NGO marketplaces.
- Machine learning feature stores, predictive demand-loss tables, or unapproved ERP live-sync connectors.

---

## 3. Source-of-Truth Hierarchy

Every quantity, workflow state, and financial balance has a single authoritative source. Derived projections must never be updated independently of their authoritative events.

| Data Category | Authoritative Source | Derived / Projected / Snapshot Records | Update Rule |
| :--- | :--- | :--- | :--- |
| **User identity** | Supabase Auth (`auth.users`) | `profiles` (display metadata) | Auth owns subject/credentials; `profiles` mirrors display info only. |
| **Tenancy & permissions** | `organisations`, `organisation_memberships`, `locations`, `location_memberships`, `location_permission_denials` | Session capability views | Server & RLS evaluate live membership tables on every request. |
| **Master data** | `suppliers`, `supplier_terms`, `products`, `product_batches` (metadata/expiry/flags) | — | Modified only by authorised commands; source expiry strings preserved. |
| **Inventory quantities & custody** | `inventory_movements`, `inventory_movement_postings`, `inventory_portions` (immutable ledger & postings) | `inventory_balances` (physical, off-branch and terminal quantities). `Saleable_Quantity` is computed on read (§12.2). | `inventory_balances` updated **only** inside the same atomic transaction as `inventory_movements` and `inventory_movement_postings`. |
| **Active reservations** | `reservation_allocations` (event-backed holds) | `inventory_balances.reserved_qty` | Atomic lock + movement/posting (`RESERVE` / `RESERVE_RELEASE`). |
| **Imports** | `inventory_imports`, `inventory_import_rows`, immutable previews, items and decisions (§14), `import_verification_evidence` | Job summary counts | Immutable once `COMPLETED` / `COMPLETED_WITH_REJECTIONS`; verification evidence immutable on creation. |
| **Risk assessments** | `risk_assessments`, `risk_factors`, `risk_rules` | `risk_snapshots` (latest pointer per batch) | Append-only per evaluation; `risk_snapshots` points to latest. |
| **Resolution workflow** | `resolution_cases`, `resolution_tasks`, `approvals` | Case summary views | `approvals` immutable; `resolution_cases` transitions guarded by state machine. |
| **Transfers & supplier returns** | `internal_transfers`, `transfer_receipts`, `supplier_returns`, `supplier_return_discrepancies` + linked `inventory_movements` | Open transit/discrepancy balances | Custody changes only via movement-backed commands. |
| **Supplier claims & allocations** | `supplier_claims`, `supplier_claim_events`, `supplier_claim_allocations` | Claim aggregate status & allocated totals | Allocation changes commit with claim version/custody checks. |
| **Financial reconciliation** | `credit_notes`, `financial_settlements`, `write_offs`, exact portion attributions (§21.3), `recovery_allocations`, `financial_reversals` | Derived `credit_note` status, `outstanding_approved_amount`, recovery rates | Append-only financial events; reversals are new compensating rows. |
| **Audit & notifications** | `audit_logs` (append-only), `notifications` (durable inbox) | Unread counts | `audit_logs` never updated/deleted; notification failure never rolls back business tx. |

---

## 4. Database Design Conventions

| Convention | Standard |
| :--- | :--- |
| **Primary keys** | `uuid` (`gen_random_uuid()`) for all entity and event tables; `profiles.id` matches `auth.users.id` (`uuid`). |
| **Foreign keys** | Explicit `REFERENCES` with `ON DELETE RESTRICT` by default on operational/financial/audit tables. Composite FKs `(organisation_id, <entity_id>)` enforce same-tenant integrity. |
| **Organisation & branch keys** | `organisation_id uuid NOT NULL` on every tenant-owned table; `branch_id uuid NOT NULL` on every branch-scoped table (referencing `locations(organisation_id, id)`). |
| **Timestamps** | `timestamptz NOT NULL DEFAULT now()` stored in UTC for all system/audit/movement/import timestamps (`created_at`, `occurred_at`, `uploaded_at`). |
| **Calendar dates** | `date` (no time component, never converted via UTC clock) for `interpreted_expiry_date`, `manufacturing_date`, `effective_from`, `effective_to`. Original label preserved in `expiry_source_value text`. |
| **Month/year expiry** | `expiry_precision` (`EXACT_DATE` \| `MONTH_YEAR`) + `expiry_source_value` stored always; `interpreted_expiry_date` remains `NULL` (holding assessments/sales) until org policy is configured (Open Decision — PRD §17.3). |
| **Numeric precision** | Quantities: `integer` or `numeric(14, 4)` (exact integer units in MVP `integer CHECK (>= 0)` unless fractional units are approved — see §35 Open Decisions). Monetary values: `numeric(18, 4)` (exact decimal, **never** `float`/`double precision`). |
| **Booleans** | `boolean NOT NULL DEFAULT false` (avoid tri-state nullable booleans). |
| **Nullability** | Required business attributes are `NOT NULL`. Missing optional/unknown data (e.g., `purchase_cost_per_unit`, `interpreted_expiry_date` when unconfigured) is explicitly `NULL` — never defaulted to `0`. |
| **Soft delete vs. immutable** | Master data (`products`, `suppliers`, `locations`) uses `is_active boolean` / `deactivated_at timestamptz`. Movements, portions, approvals, financial events, and audit logs are **append-only** (never deleted). |
| **Status & enums** | PostgreSQL `CREATE TYPE` enums or constrained `text CHECK (col IN (...))` matching exact PRD v0.9 uppercase identifiers (`AVAILABLE`, `COMPLETED_WITH_REJECTIONS`, `LOST_IN_TRANSIT`, etc.). `text + CHECK` is preferred where future phases add values without lock-heavy `ALTER TYPE`. |
| **Naming** | `snake_case`, plural table names (`organisations`, `product_batches`), `<singular>_id` FKs. |
| **Index naming** | `idx_<table>_<columns>`, `uq_<table>_<columns>` (unique), `chk_<table>_<rule>` (check), `fk_<table>_<ref>` (foreign key). |

---

## 5. Entity Relationship Overview

The current schema baseline defines **54 proposed entities** across 10 domains (`P2-02`, `P2-05`). The `Scope` column distinguishes **direct** ownership columns (`Org`, `Org + Branch`, `Org + User`, `Global / Org`) from **inherited** scope (`via parent`).

| Domain | Table | Purpose | Scope | Authority | Lifecycle / Mutability |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Identity & Tenancy** | `organisations` | Tenant root, timezone, currency, thresholds | Org | Authoritative | Mutable settings; soft-deactivated |
| | `profiles` | User display profile linked 1:1 to `auth.users` | Global / User | Projection of Auth + display | Mutable display fields |
| | `organisation_memberships` | User-to-org membership & org-level role | Org | Authoritative | Mutable status/role; never hard-deleted |
| | `organisation_invitations` | Pending email invitations with org/branch scope | Org | Authoritative | `PENDING` → `ACCEPTED` / `REVOKED` / `EXPIRED` |
| | `locations` | Pharmacy branches/locations within an org | Org (Branch) | Authoritative | Mutable; `ACTIVE` / `DISABLED` |
| | `location_memberships` | Explicit branch assignments & narrowing roles | Org + Branch | Authoritative | Mutable status/role |
| | `location_permission_denials` | Explicit `DENY` overrides on `(user, branch, action?)` | Org + Branch | Authoritative | Mutable (revoked/added with audit) |
| **Master Data** | `suppliers` | Supplier master records per organisation | Org | Authoritative | Mutable; soft-deactivated |
| | `supplier_terms` | Documented return policies, windows, verification | Org | Authoritative | Versioned / effective-dated |
| | `products` | Medicine product catalogue per organisation | Org | Authoritative | Mutable; soft-deleted if referenced |
| **Inventory & Lineage** | `product_batches` | Branch-scoped batch metadata, expiry & quality flags | Org + Branch | Authoritative metadata | Mutable whole-batch restrictions and expiry metadata; projections derived |
| | `inventory_portions` | Immutable origin/split quantity portions & cost lineage | Org + Branch | **Authoritative lineage** | Immutable identity and lineage; current custody from postings and condition from postings/audited changes |
| | `inventory_movements` | Immutable organisation-scoped business movements and technical split events | Org | **Authoritative ledger** | **Append-only** |
| | `inventory_movement_postings` | Branch/batch/portion-scoped replayable posting legs (paired for `TRANSFER_IN`) | Org + Branch | **Authoritative postings** | **Append-only** |
| | `inventory_balances` | Current physical, off-branch and terminal quantities | Org + Branch | **Derived projection** | Updated atomically by ledger commands only |
| **Imports** | `inventory_imports` | Import job metadata, mode, hashes, provenance, status | Org + Branch | Authoritative | State machine → terminal |
| | `inventory_import_rows` | Row-level parsed data, validation status & errors | Org + Branch | Authoritative | Append-only per job |
| | `inventory_import_previews` | Exact review baseline, scope and reconciliation report | Org + Branch | Authoritative review evidence | Append-only versions |
| | `inventory_import_preview_items` | Exact reviewed batch, baseline quantities and proposed delta | Org + Branch | Authoritative review evidence | Append-only |
| | `import_reconciliation_records` | Per-batch Administrator decisions bound to one preview item | Org + Branch | Authoritative decision | Append-only |
| | `signed_export_issuers` | Conditional registry of trusted ERP export issuers | Org | Authoritative | Mutable issuer status |
| | `signed_export_issuer_keys` | Versioned Ed25519 public keys per issuer (rotation/revocation) | Org | Authoritative | Append-only key versions + status |
| | `import_verification_evidence` | Immutable cryptographic verification records for signed imports | Org + Branch | **Authoritative evidence** | **Append-only** (restricted server verifier only) |
| **Risk** | `risk_rules` | Versioned deterministic risk & FEFO rule definitions | Global | Authoritative | **Append-only** versions |
| | `risk_assessments` | Point-in-time batch risk & option evaluation records | Org + Branch | Authoritative | **Append-only** |
| | `risk_factors` | Ordered inputs, velocity gaps & calculation trace | Org + Branch | Authoritative | **Append-only** |
| | `risk_snapshots` | Pointer to latest assessment per batch | Org + Branch | **Derived pointer** | Updated on new assessment |
| **Resolution** | `resolution_cases` | Formal human-initiated resolution cases | Org + Branch | Authoritative | `DRAFT` → ... → `COMPLETED` / `CANCELLED` |
| | `resolution_options` | Evaluated resolution pathways per assessment/case | Org + Branch | Authoritative | **Append-only** per assessment |
| | `resolution_tasks` | Actionable tasks assigned within a case | Org + Branch | Authoritative | Mutable task lifecycle |
| | `approvals` | Immutable approval/rejection decisions | Org + Branch | Authoritative | **Append-only** |
| | `reservation_allocations` | Disjoint portion-level holds for active cases | Org + Branch | Authoritative | Active → Released / Consumed |
| **Transfers** | `internal_transfers` | Inter-branch transfer header & lifecycle state | Org | Authoritative | `PROPOSED` → ... → `COMPLETED` / `PARTIAL_RECEIPT` |
| | `internal_transfer_lines` | Exact portion lines dispatched per transfer | Org | Authoritative | Immutable once dispatched |
| | `transfer_receipts` | Destination receipt confirmation & linked batch refs | Org | Authoritative | **Append-only** |
| | `transfer_discrepancies` | Shortage/damage/loss investigation & close-out | Org | Authoritative | `PENDING_DISCREPANCY_RECONCILIATION` → `LATE_RECEIPT` / `RETURNED_TO_SOURCE` / `LOST_IN_TRANSIT` |
| **Supplier Returns & Claims** | `supplier_returns` | Supplier-return dispatch header & custody state | Org + Branch | Authoritative | Dispatched → Reconciled |
| | `supplier_return_lines` | Exact portion lines dispatched to supplier | Org + Branch | Authoritative | Immutable once dispatched |
| | `supplier_return_discrepancies` | Supplier-return shortage/damage/rejection custody | Org + Branch | Authoritative | `PENDING` → `RETURNED` / `RETURNED_TO_BRANCH` / `LOST` |
| | `supplier_claims` | Supplier claim header & aggregate lifecycle | Org + Branch | Authoritative | `CLAIM_PREPARED` → ... → `FULLY_RECOVERED` / `CLOSED_PARTIAL` |
| | `supplier_claim_allocations` | Disjoint portion-level claim holds & lineage | Org + Branch | Authoritative | Active → Released / Consumed |
| | `supplier_claim_events` | Immutable claim submission, ack, approval, dispute | Org + Branch | Authoritative | **Append-only** |
| **Finance** | `credit_notes` | Issued supplier credit notes (status derived) | Org + Branch | Authoritative | **Append-only** + void/totals |
| | `financial_settlements` | `CREDIT_APPLIED` & `CASH_SETTLED` events | Org + Branch | Authoritative | **Append-only** |
| | `write_offs` | Finance-recorded inventory loss write-offs | Org + Branch | Authoritative | **Append-only** |
| | `write_off_portions` | Exact original quantity and money written off by portion | Org + Branch | Authoritative | Append-only |
| | `write_off_claim_attributions` | Finance-approved claim and exact portion association for write-off recovery | Org + Branch | Authoritative evidence | Append-only |
| | `settlement_portions` | Evidenced exact portion and monetary share of a confirmed recovery | Org + Branch | Authoritative evidence | Append-only |
| | `recovery_allocations` | Bounded allocation of recovery events to `write_offs` | Org + Branch | Authoritative | **Append-only** |
| | `financial_reversals` | Compensating reversals for credit notes, settlements, or recovery allocations | Org + Branch | Authoritative | **Append-only** |
| **Governance & Support** | `audit_logs` | Immutable accountability log for all material events | Org / Global | Authoritative | **Append-only** |
| | `notifications` | Durable in-app notification inbox | Org + User | Derived | Read state mutable |
| | `idempotency_records` | Command-level idempotency key + payload hash + result | Org | Authoritative | Transaction-local acquire (`ACQUIRED`) → single pre-commit finalize (`FINALIZED`); immutable once finalized |
| | `evidence_documents` | Metadata for private Supabase Storage objects | Org + Branch | Authoritative | Immutable once referenced; incident-deletable |

---

## 6. Logical ER Diagrams

### 6.1 Identity and Tenancy

```mermaid
erDiagram
    organisations ||--o{ organisation_memberships : "has"
    profiles ||--o{ organisation_memberships : "holds"
    organisations ||--o{ organisation_invitations : "issues"
    organisations ||--o{ locations : "owns"
    locations ||--o{ location_memberships : "assigns"
    organisation_memberships ||--o{ location_memberships : "narrows"
    organisation_memberships ||--o{ location_permission_denials : "restricts"
    locations ||--o{ location_permission_denials : "scopes"
```

### 6.2 Inventory and Lineage

```mermaid
erDiagram
    organisations ||--o{ suppliers : "registers"
    suppliers ||--o{ supplier_terms : "defines"
    organisations ||--o{ products : "catalogues"
    locations ||--o{ product_batches : "holds"
    products ||--o{ product_batches : "instantiates"
    product_batches ||--o{ inventory_portions : "contains"
    inventory_portions ||--o{ inventory_portions : "derives_portion"
    product_batches ||--|| inventory_balances : "projects"
    product_batches ||--o{ inventory_movement_postings : "posts_for_batch"
    inventory_movements ||--o{ inventory_movement_postings : "posts"
    inventory_portions ||--o{ inventory_movement_postings : "tracks"
```

### 6.3 Imports and Risk

```mermaid
erDiagram
    locations ||--o{ inventory_imports : "stages"
    organisations ||--o{ signed_export_issuers : "trusts"
    signed_export_issuers ||--o{ signed_export_issuer_keys : "rotates"
    signed_export_issuer_keys ||--o{ import_verification_evidence : "verifies"
    inventory_imports ||--o| import_verification_evidence : "evidenced_by"
    signed_export_issuers ||--o{ import_verification_evidence : "attests"
    inventory_imports ||--o{ inventory_import_rows : "parses"
    inventory_imports ||--o{ inventory_import_previews : "versions"
    inventory_import_previews ||--o{ inventory_import_preview_items : "seals"
    inventory_import_preview_items ||--o| import_reconciliation_records : "binds_decision"
    risk_rules ||--o{ risk_assessments : "governs"
    product_batches ||--o{ risk_assessments : "evaluates"
    risk_assessments ||--o{ risk_factors : "details"
    product_batches ||--o| risk_snapshots : "points_latest"
    risk_assessments ||--o{ risk_snapshots : "referenced_by"
```

### 6.4 Resolution and Transfers

```mermaid
erDiagram
    product_batches ||--o{ resolution_cases : "addresses"
    risk_assessments ||--o{ resolution_cases : "informs"
    risk_assessments ||--o{ resolution_options : "evaluates"
    resolution_cases ||--o{ resolution_tasks : "assigns"
    resolution_cases ||--o{ approvals : "decides"
    resolution_cases ||--o{ reservation_allocations : "holds"
    inventory_portions ||--o| reservation_allocations : "reserved_by"
    resolution_cases ||--o{ internal_transfers : "fixes_source_branch_batch"
    internal_transfers ||--o{ internal_transfer_lines : "binds_source_batch"
    inventory_portions ||--o{ internal_transfer_lines : "moves"
    internal_transfers ||--o{ transfer_receipts : "confirms"
    transfer_receipts o|--o| product_batches : "binds_creation_provenance"
    internal_transfer_lines ||--o{ transfer_receipts : "confirms_line_and_source_batch"
    inventory_portions ||--o{ transfer_receipts : "consumes_source_portion"
    inventory_portions ||--o{ transfer_receipts : "creates_destination_portion"
    transfer_receipts o|--o{ inventory_movement_postings : "posts_receipt"
    internal_transfer_lines o|--o{ inventory_movement_postings : "scopes_source_posting"
    internal_transfers ||--o{ transfer_discrepancies : "investigates"
    internal_transfer_lines ||--o{ transfer_discrepancies : "scopes_investigation"
    inventory_movement_postings ||--o| transfer_discrepancies : "opens_for_exact_portion"
    transfer_discrepancies o|--o{ inventory_movement_postings : "supports_confirmed_loss"
```

### 6.5 Supplier Returns, Claims, and Finance

```mermaid
erDiagram
    resolution_cases ||--o{ supplier_returns : "dispatches_same_batch"
    resolution_cases o|--o{ supplier_claims : "informs_same_batch"
    supplier_terms ||--o{ supplier_returns : "governs_supplier"
    supplier_terms ||--o{ supplier_claims : "governs_supplier"
    supplier_returns ||--o{ supplier_return_lines : "ships"
    inventory_portions ||--o{ supplier_return_lines : "tracks"
    supplier_returns ||--o{ supplier_return_discrepancies : "scopes_return"
    supplier_return_lines ||--o{ supplier_return_discrepancies : "binds_line_and_batch"
    inventory_portions ||--o{ supplier_return_discrepancies : "binds_pending_batch_portion"
    product_batches ||--o{ supplier_claims : "claims"
    supplier_claims ||--o{ supplier_claim_allocations : "allocates"
    inventory_portions ||--o{ supplier_claim_allocations : "held_by"
    supplier_return_lines o|--o{ supplier_claim_allocations : "ties_dispatch_line"
    supplier_claims ||--o{ supplier_claim_events : "logs"
    supplier_claims ||--o{ credit_notes : "issues"
    supplier_claims ||--o{ financial_settlements : "recovers"
    credit_notes ||--o{ financial_settlements : "applies_or_settles"
    product_batches ||--o{ write_offs : "recognises_loss"
    write_offs ||--o{ write_off_portions : "records_quantity"
    write_off_portions ||--o{ write_off_claim_attributions : "attributes_claim"
    supplier_claim_allocations ||--o{ write_off_claim_attributions : "supports_write_off"
    supplier_claim_allocations ||--o{ settlement_portions : "supports_recovery"
    financial_settlements ||--o{ settlement_portions : "attributes_quantity"
    write_off_claim_attributions ||--o{ recovery_allocations : "matches_loss_portion"
    settlement_portions ||--o{ recovery_allocations : "matches_recovery_portion"
    financial_settlements ||--o{ recovery_allocations : "offsets"
    write_offs ||--o{ recovery_allocations : "reduces"
    credit_notes ||--o{ financial_reversals : "reverses_note"
    financial_settlements ||--o{ financial_reversals : "reverses_settlement"
    recovery_allocations ||--o{ financial_reversals : "reverses_allocation"
    write_offs ||--o{ financial_reversals : "lineage_wo"
    supplier_claims ||--o{ financial_reversals : "lineage_claim"
```

### 6.6 Audit and Supporting Entities

```mermaid
erDiagram
    organisations ||--o{ audit_logs : "audits"
    organisations ||--o{ notifications : "notifies"
    profiles ||--o{ notifications : "receives"
    organisations ||--o{ idempotency_records : "deduplicates"
    organisations ||--o{ evidence_documents : "secures"
```

---

## 7. Identity and Tenancy Schema

- **Supabase Auth relationship:** `auth.users.id` is the sole identity authority. `profiles.id` is a 1:1 primary/foreign key matching `auth.users.id`.
- **No global/metadata role authority:** `user_metadata.role` is never trusted for authorisation. All permissions derive from `organisation_memberships`, `location_memberships`, and `location_permission_denials`.
- **Multi-org & branch uniqueness:** `UNIQUE (organisation_id, user_id)` on `organisation_memberships`; `UNIQUE (organisation_id, location_id, user_id)` on `location_memberships`. Deactivating a membership in Org A immediately revokes Org A access via RLS and server checks while leaving Org B unaffected.

### 7.1 `organisations`
| Field | Type | Nullable | Default | Constraints | Description |
| :--- | :--- | :---: | :--- | :--- | :--- |
| `id` | `uuid` | No | `gen_random_uuid()` | `PK` | Unique tenant identifier |
| `name` | `text` | No | — | `CHECK (length(trim(name)) > 0)` | Organisation display name |
| `country_code` | `text` | No | — | `CHECK (length(country_code) = 2)` | ISO-3166 alpha-2 country code |
| `timezone` | `text` | No | — | — | IANA timezone (e.g. `Asia/Kolkata`); never inferred from browser |
| `currency_code` | `text` | No | — | `CHECK (length(currency_code) = 3)` | ISO-4217 currency code (single currency for MVP) |
| `near_expiry_threshold_days` | `integer` | No | `90` | `CHECK (BETWEEN 14 AND 180)` | Configurable near-expiry threshold |
| `warning_window_days` | `integer` | No | `180` | `CHECK (warning_window_days > near_expiry_threshold_days AND warning_window_days <= 365)` | Non-overlapping warning window |
| `return_window_alert_days` | `integer` | No | `14` | `CHECK (BETWEEN 7 AND 60)` | Alert window before supplier return closes |
| `month_year_expiry_policy` | `text` | Yes | `NULL` | `CHECK (IN ('END_OF_MONTH', 'START_OF_MONTH'))` | Null until configured; blocks `MONTH_YEAR` assessments if null |
| `manager_approval_threshold` | `numeric(18,4)` | Yes | `NULL` | `CHECK (manager_approval_threshold >= 0)` | Inclusive threshold; null requires Admin+ for all cases |
| `valuation_basis` | `text` | No | `'BATCH_PURCHASE_COST'` | `CHECK (IN ('BATCH_PURCHASE_COST'))` | Fixed MVP basis |
| `escalation_hours` | `integer` | No | `48` | `CHECK (escalation_hours > 0)` | Hours before pending approval escalates |
| `status` | `text` | No | `'ACTIVE'` | `CHECK (IN ('ACTIVE', 'DEACTIVATED'))` | Organisation lifecycle state |
| `created_at` | `timestamptz` | No | `now()` | — | Creation timestamp (UTC) |
| `updated_at` | `timestamptz` | No | `now()` | — | Last update timestamp (UTC) |

### 7.2 `profiles`
| Field | Type | Nullable | Default | Constraints | Description |
| :--- | :--- | :---: | :--- | :--- | :--- |
| `id` | `uuid` | No | — | `PK, FK → auth.users(id)` | Matches Supabase Auth subject ID |
| `email` | `text` | No | — | `UNIQUE` | Verified user email |
| `full_name` | `text` | No | — | — | Display name captured in audit events |
| `created_at` | `timestamptz` | No | `now()` | — | Profile creation timestamp |
| `updated_at` | `timestamptz` | No | `now()` | — | Last profile update |

### 7.3 `organisation_memberships`
| Field | Type | Nullable | Default | Constraints | Description |
| :--- | :--- | :---: | :--- | :--- | :--- |
| `id` | `uuid` | No | `gen_random_uuid()` | `PK, UQ(organisation_id, id)` | Membership record ID |
| `organisation_id` | `uuid` | No | — | `FK → organisations(id), UQ(organisation_id, user_id)` | Tenant scope |
| `user_id` | `uuid` | No | — | `FK → profiles(id)` | Authenticated user |
| `org_role` | `text` | No | — | `CHECK (IN ('OWNER', 'ADMIN', 'MANAGER', 'PHARMACIST', 'PROCUREMENT', 'FINANCE', 'VIEWER'))` | Maximum permission ceiling in this org |
| `status` | `text` | No | `'ACTIVE'` | `CHECK (IN ('ACTIVE', 'SUSPENDED', 'REMOVED'))` | Immediate access gate |
| `deactivated_at` | `timestamptz` | Yes | `NULL` | — | When suspended/removed |
| `created_at` | `timestamptz` | No | `now()` | — | Joined timestamp |
| `updated_at` | `timestamptz` | No | `now()` | — | Last role/status change |

*(Invariant: At least one active `OWNER` per `ACTIVE` organisation is enforced by a transactional command/trigger.)*

### 7.4 `organisation_invitations`
| Field | Type | Nullable | Default | Constraints | Description |
| :--- | :--- | :---: | :--- | :--- | :--- |
| `id` | `uuid` | No | `gen_random_uuid()` | `PK, UQ(organisation_id, id)` | Invitation ID |
| `organisation_id` | `uuid` | No | — | `FK → organisations(id)` | Target tenant |
| `email` | `text` | No | — | — | Invited email address |
| `org_role` | `text` | No | — | `CHECK (IN ('ADMIN', 'MANAGER', 'PHARMACIST', 'PROCUREMENT', 'FINANCE', 'VIEWER'))` | Proposed org role |
| `branch_assignments_json` | `jsonb` | No | `'[]'` | — | Proposed branch IDs & narrowing roles |
| `token_hash` | `text` | No | — | `UNIQUE` | Hashed single-use acceptance token |
| `status` | `text` | No | `'PENDING'` | `CHECK (IN ('PENDING', 'ACCEPTED', 'REVOKED', 'EXPIRED'))` | Invitation lifecycle |
| `invited_by` | `uuid` | No | — | `FK(organisation_id, invited_by) → organisation_memberships(organisation_id, user_id)` | Inviting Admin/Owner |
| `expires_at` | `timestamptz` | No | — | — | Expiry timestamp |
| `accepted_at` | `timestamptz` | Yes | `NULL` | — | Acceptance timestamp |

### 7.5 `locations` (Branches)
| Field | Type | Nullable | Default | Constraints | Description |
| :--- | :--- | :---: | :--- | :--- | :--- |
| `id` | `uuid` | No | `gen_random_uuid()` | `PK, UQ(organisation_id, id)` | Branch ID (composite UQ supports tenant-safe FKs) |
| `organisation_id` | `uuid` | No | — | `FK → organisations(id)` | Owning organisation |
| `code` | `text` | No | — | `UQ(organisation_id, code)` | Branch identifier used in CSV/XLSX imports |
| `name` | `text` | No | — | — | Branch display name |
| `address` | `text` | Yes | `NULL` | — | Physical address |
| `status` | `text` | No | `'ACTIVE'` | `CHECK (IN ('ACTIVE', 'DISABLED'))` | Disabled preserves authorised history and applicable existing transfer/supplier-return close-out. |
| `inventory_scope_version` | `bigint` | No | `0` | Nonnegative | Increment under branch guard for every committed preview-relevant mutation, including claim-only changes or new batches. |
| `disabled_at` | `timestamptz` | Yes | `NULL` | — | When disabled |
| `created_at` | `timestamptz` | No | `now()` | — | Creation timestamp |

### 7.6 `location_memberships` & `location_permission_denials`
| Table | Key Fields | Constraints | Purpose |
| :--- | :--- | :--- | :--- |
| `location_memberships` | `id`, `organisation_id`, `location_id`, `user_id`, `branch_role` (`MANAGER`..`VIEWER`), `status` (`ACTIVE`/`SUSPENDED`/`REMOVED`) | `FK(organisation_id, location_id) → locations`, `FK(organisation_id, user_id) → organisation_memberships`, `UQ(organisation_id, location_id, user_id)` | Grants explicit branch access to non-admin roles and narrows `P_branch(a, b)` |
| `location_permission_denials` | `id`, `organisation_id`, `location_id`, `user_id`, `action_code` (`NULL` = whole branch, or specific action), `reason`, `created_by` | `FK(organisation_id, location_id) → locations`, `FK(organisation_id, user_id) → organisation_memberships` | Explicit `DENY` overrides for any role including `OWNER`/`ADMIN` |

---

## 8. Permission and Authorisation Model

Per PRD §7.5 & Architecture §7: `P_effective(a, b) = P_organisation(a) ∩ P_branch(a, b)`, with explicit `DENY` taking precedence. Absence of a `location_memberships` row grants implicit access to `OWNER`/`ADMIN` (unless denied in `location_permission_denials`) and denies all access to non-admin roles.

> **Approval Status [PROPOSED — Phase 2 Approval Gate]:** PRD §7.3 is a planning draft. Actions established by PRD §§7.3–7.5 are shown below; actions marked `[PROPOSED]` are proposed schema mappings requiring explicit product-owner approval before Phase 2 implementation. Final restricted database execution-role grants (`SECURITY DEFINER` vs. `SECURITY INVOKER`) and direct Data API RLS proofs are mandatory Phase 2 gates (§27, §35).

### 8.1 Proposed Action-Level Permission Matrix — Organisation-Scoped Actions

| Action Code (`a`) | Action | `OWNER` | `ADMIN` | `MANAGER` | `PHARMACIST` | `PROCUREMENT` | `FINANCE` | `VIEWER` | Notes / SoD / Gate |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| `org.settings.view` | View organisation settings & thresholds | ✅ | ✅ | — | — | — | — | 👁 | PRD §7.3 (`VIEWER` read `[PROPOSED]`) |
| `org.settings.manage` | Manage org settings, expiry policy & thresholds | ✅ | ✅ | — | — | — | — | — | PRD §7.3 |
| `org.ownership.transfer` | Transfer organisation ownership | ✅ | — | — | — | — | — | — | Sole active `OWNER` guard |
| `org.members.manage` | Invite, assign roles, suspend/remove members | ✅ | ✅ | — | — | — | — | — | Cannot deactivate sole `OWNER` |
| `org.branches.manage` | Create, update, disable branches (`locations`) | ✅ | ✅ | — | — | — | — | — | Disabled branch allows close-out only |
| `org.products.manage` | Create/update/soft-delete `products` catalogue | ✅ | ✅ | ✅ `[PROPOSED]` | — | ✅ `[PROPOSED]` | — | — | **Approval gate:** confirm Manager/Procurement write scope |
| `org.suppliers.manage` | Create/update `suppliers` & `supplier_terms` | ✅ | ✅ | ✅ | — | ✅ | — | — | PRD §7.3 |
| `org.risk_rules.configure` | Configure org risk thresholds (`risk_rules` policy) | ✅ | ✅ | — | — | — | — | — | **Approval gate:** global vs. org rule overrides (`[PROPOSED]`) |
| `org.reports.view` | View org-wide reports & analytics | ✅ | ✅ | ✅ (assigned) | — | ✅ (assigned) | ✅ | 👁 | Branch-filtered for branch roles |

### 8.2 Proposed Action-Level Permission Matrix — Branch-Scoped Actions (`P_effective(a, b)`)

| Action Code (`a`) | Action | `OWNER` | `ADMIN` | `MANAGER` | `PHARMACIST` | `PROCUREMENT` | `FINANCE` | `VIEWER` | Notes / SoD / Gate |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| `branch.inventory.view` | View branch batches, balances & portions | ✅ | ✅ | ✅ | ✅ | ✅ | 👁 | 👁 | PRD §7.3 |
| `branch.risk.view` | View branch risk assessments & snapshots | ✅ | ✅ | ✅ | ✅ | ✅ | 👁 | 👁 | PRD §7.3 |
| `branch.import.execute` | Upload, preview & confirm `INITIAL`/`SNAPSHOT`/`ADJUSTMENT` | ✅ | ✅ | ✅ | ✅ | ✅ | — | — | PRD §7.3 |
| `branch.import.reconcile_override` | Override stale/unverified `SNAPSHOT` reconciliation | ✅ | ✅ | — | — | — | — | — | PRD §22.10 requires `ADMIN`+ |
| `branch.inventory.adjust` | Record manual inventory adjustment | ✅ | ✅ | ✅ | — | — | — | — | SoD: recorder ≠ Manager+ reviewer |
| `branch.case.open` | Open `resolution_case` & assign tasks | ✅ | ✅ | ✅ | — | — | — | — | Active branch required |
| `branch.case.task_complete` | Complete assigned `resolution_tasks` | ✅ | ✅ | ✅ | ✅ | ✅ | — | — | PRD §7.3 |
| `branch.reservation.manage` | Reserve & release `inventory_portions` | ✅ | ✅ | ✅ `[PROPOSED]` | — | — | — | — | Coupled to case lifecycle (`[PROPOSED]`) |
| `branch.case.approve_below_threshold` | Approve case / disposal below `manager_approval_threshold` | ✅ | ✅ | ✅ | — | — | — | — | SoD: `approver_id <> opened_by` |
| `branch.case.approve_above_threshold` | Approve case / disposal at or above threshold (or if null) | ✅ | ✅ | — | — | — | — | — | SoD: `approver_id <> opened_by` |
| `branch.transfer.dispatch_receive` | Dispatch/receive/return `internal_transfers` | ✅ | ✅ | ✅ | ✅ `[PROPOSED]` | — | — | — | Source & dest evaluated independently; **Approval gate** on Pharmacist |
| `branch.supplier_return.dispatch` | Dispatch `supplier_returns` | ✅ | ✅ | ✅ | ✅ `[PROPOSED]` | ✅ `[PROPOSED]` | — | — | Requires approved case & verified terms |
| `branch.supplier_return.reconcile` | Reconcile supplier-return receipt, discrepancy & loss | ✅ | ✅ | ✅ `[PROPOSED]` | — | ✅ `[PROPOSED]` | — | — | Evidence required for `RETURNED` / `LOST_IN_TRANSIT` |
| `branch.claim.prepare_submit` | Prepare, submit, acknowledge & amend `supplier_claims` | ✅ | ✅ | ✅ | — | ✅ | — | — | Branch-scoped |
| `branch.claim.record_outcome` | Record supplier claim approval / partial / rejection | ✅ | ✅ | — | — | — | ✅ | — | SoD: preparer/submitter ≠ outcome recorder |
| `branch.finance.record_settlement` | Record `credit_notes`, `CREDIT_APPLIED` & `CASH_SETTLED` | ✅ | ✅ | — | — | — | ✅ | — | SoD: dual Finance gate (`§35`) |
| `branch.finance.write_off_allocate` | Record `write_offs`, `recovery_allocations` & partial closure | ✅ | ✅ | — | — | — | ✅ | — | Mandatory lineage & reason |
| `branch.finance.reverse` | Record compensating `financial_reversals` | ✅ | ✅ | — | — | — | ✅ `[PROPOSED]` | — | **Approval gate:** confirm Finance vs. Admin+ only |
| `branch.audit_evidence.view` | View `audit_logs` & download `evidence_documents` | ✅ | ✅ | ✅ | — | — | ✅ | 👁 | Strictly read-only; branch-scoped |

### 8.3 Static Action Registry (`action_catalogue` Resolution — P1-06)
- **Not a database table:** `action_catalogue` is a **static, version-controlled application-level action registry** (canonical TypeScript enum + mirrored SQL `CHECK` constraint on `location_permission_denials.action_code` listing all valid `org.*` and `branch.*` action codes above, plus `NULL` for whole-branch denial). It is intentionally **not** stored as a mutable database table.
- **Maintenance & unknown/retired codes:** Adding a new action code requires an explicit schema migration updating the `CHECK` constraint and corresponding `P_organisation`/`P_branch` mapping. Per PRD §7.5 #8 (conservative conflict handling), any unrecognised, deprecated, or unmapped `action_code` evaluates to **`DENY`** at runtime and is rejected at configuration time.

---

## 9. Supplier and Product Master Data

### 9.1 `suppliers`
| Field | Type | Nullable | Default | Constraints | Description |
| :--- | :--- | :---: | :--- | :--- | :--- |
| `id` | `uuid` | No | `gen_random_uuid()` | `PK, UQ(organisation_id, id)` | Supplier ID |
| `organisation_id` | `uuid` | No | — | `FK → organisations(id)` | Tenant scope |
| `vendor_code` | `text` | No | — | `UQ(organisation_id, vendor_code)` | External vendor / registration ID |
| `name` | `text` | No | — | `UQ(organisation_id, lower(name))` | Unique supplier name within org |
| `contact_details_json` | `jsonb` | Yes | `NULL` | — | Phone, email, address |
| `is_active` | `boolean` | No | `true` | — | Soft deactivation flag |
| `created_at` | `timestamptz` | No | `now()` | — | Creation timestamp |

### 9.2 `supplier_terms`
| Field | Type | Nullable | Default | Constraints | Description |
| :--- | :--- | :---: | :--- | :--- | :--- |
| `id` | `uuid` | No | `gen_random_uuid()` | `PK, UQ(organisation_id, id), UQ(organisation_id, supplier_id, id)` | Supplier-scoped terms version ID |
| `organisation_id` | `uuid` | No | — | `FK → organisations(id)` | Tenant scope |
| `supplier_id` | `uuid` | No | — | `FK(organisation_id, supplier_id) → suppliers` | Linked supplier |
| `covered_categories_json` | `jsonb` | No | — | — | Covered product categories/products |
| `return_window_days` | `integer` | Yes | `NULL` | `CHECK (return_window_days >= 0)` | Documented return window |
| `allows_expired_return` | `boolean` | No | `false` | — | True only if contract explicitly permits expired returns |
| `return_credit_pct` | `numeric(5,2)` | Yes | `NULL` | `CHECK (BETWEEN 0 AND 100)` | Expected credit percentage |
| `return_process_type` | `text` | No | — | `CHECK (IN ('SELF_AUTHORISED', 'REQUIRES_RA_NUMBER'))` | Supplier return authorisation rule |
| `source_document_id` | `uuid` | Yes | `NULL` | `FK(organisation_id, source_document_id) → evidence_documents` | Contract/term sheet in private Storage |
| `verification_status` | `text` | No | `'UNVERIFIED'` | `CHECK (IN ('VERIFIED', 'UNVERIFIED', 'EXPIRED'))` | Only `VERIFIED` enables return eligibility |
| `effective_from` | `date` | No | — | — | Start date |
| `effective_to` | `date` | Yes | `NULL` | `CHECK (effective_to IS NULL OR effective_to >= effective_from)` | End date |
| `verified_at` | `timestamptz` | Yes | `NULL` | — | Last verification timestamp |

### 9.3 `products`
| Field | Type | Nullable | Default | Constraints | Description |
| :--- | :--- | :---: | :--- | :--- | :--- |
| `id` | `uuid` | No | `gen_random_uuid()` | `PK, UQ(organisation_id, id)` | Product ID |
| `organisation_id` | `uuid` | No | — | `FK → organisations(id)` | Tenant scope |
| `sku_code` | `text` | Yes | `NULL` | `UQ(organisation_id, sku_code) WHERE sku_code IS NOT NULL` | Optional external SKU/ERP code |
| `generic_name` | `text` | No | — | — | Generic medicine name |
| `brand_names` | `text[]` | No | `'{}'` | — | Brand name(s) |
| `dosage_form` | `text` | No | — | — | Tablet, capsule, injection, etc. |
| `strength` | `text` | No | — | — | Strength (e.g. `500mg`) |
| `unit_of_measure` | `text` | No | — | — | Canonical unit (strip, vial, tablet) |
| `therapeutic_category` | `text` | Yes | `NULL` | — | Optional category for supplier terms matching |
| `is_controlled_substance` | `boolean` | No | `false` | — | Operational handling flag |
| `is_active` | `boolean` | No | `true` | — | Soft delete only when referenced by batches |
| `created_at` | `timestamptz` | No | `now()` | — | Creation timestamp |

---

## 10. Product Batches and Inventory Portions

- **Product (`products`):** Organisation-wide medicine catalogue definition (`organisation_id`).
- **Batch (`product_batches`):** Per PRD §10.2 & Architecture §8, batches are **branch-scoped** (`(organisation_id, branch_id)`), holding branch-local label metadata, expiry condition, `quality_flags`, and transfer provenance (`source_batch_id`, `source_transfer_id`, `source_transfer_receipt_id`). Supplier identity and `purchase_cost_per_unit` are **not** part of batch uniqueness; they are preserved per-portion in `inventory_portions` so a single destination branch batch can hold transferred portions from multiple cost/supplier origins without averaging.
- **Canonical batch identity (`P1-01`):** `UQ(organisation_id, branch_id, product_id, normalised_batch_number, expiry_precision, normalised_expiry_key)` (`uq_product_batches_canonical`), where:
  - `normalised_batch_number = upper(trim(batch_number))` (generated/maintained column).
  - `normalised_expiry_key` equals `interpreted_expiry_date::text` (`YYYY-MM-DD`) when `expiry_precision = 'EXACT_DATE'`, or canonical `YYYY-MM` (derived from `expiry_source_value`) when `expiry_precision = 'MONTH_YEAR'` — guaranteeing deterministic uniqueness even when `interpreted_expiry_date IS NULL` (unconfigured org policy).
  - Concurrent duplicate creation during `INITIAL` import or `TRANSFER_IN` is prevented by locking the parent `locations` branch row (`FOR UPDATE`) before batch lookup/insert, backed by `uq_product_batches_canonical`.
- **Inventory portion (`inventory_portions`):** Immutable-origin quantity slice inside a batch, preserving `origin_portion_id`, `parent_portion_id`, `origin_movement_id`, `supplier_id`, and exact `purchase_cost_per_unit`.
- **Physical balance (`inventory_balances`):** Transactional projection derived from `inventory_movements` and `inventory_movement_postings`.

### 10.1 `product_batches`
| Field | Type | Nullable | Default | Constraints | Description |
| :--- | :--- | :---: | :--- | :--- | :--- |
| `id` | `uuid` | No | `gen_random_uuid()` | `PK, UQ(organisation_id, id), UQ(organisation_id, branch_id, id)` | Batch ID |
| `organisation_id` | `uuid` | No | — | `FK → organisations(id)` | Tenant scope |
| `branch_id` | `uuid` | No | — | `FK(organisation_id, branch_id) → locations` | Branch custody |
| `product_id` | `uuid` | No | — | `FK(organisation_id, product_id) → products` | Catalogue reference |
| `batch_number` | `text` | No | — | `CHECK (length(trim(batch_number)) > 0)` | Raw manufacturer batch number |
| `normalised_batch_number` | `text` | No | — | `GENERATED ALWAYS AS (upper(trim(batch_number))) STORED` | Canonical batch key component |
| `manufacturing_date` | `date` | Yes | `NULL` | — | Optional manufacturing date |
| `expiry_source_value` | `text` | No | — | — | Preserved original label/import string |
| `expiry_precision` | `text` | No | — | `CHECK (IN ('EXACT_DATE', 'MONTH_YEAR'))` | Label precision |
| `normalised_expiry_key` | `text` | No | — | Part of `UQ(organisation_id, branch_id, product_id, normalised_batch_number, expiry_precision, normalised_expiry_key)` | `YYYY-MM-DD` or canonical `YYYY-MM` (handles null `interpreted_expiry_date`) |
| `interpreted_expiry_date` | `date` | Yes | `NULL` | `CHECK (manufacturing_date IS NULL OR interpreted_expiry_date IS NULL OR interpreted_expiry_date >= manufacturing_date)` | Null only if `MONTH_YEAR` and org policy unconfigured |
| `expiry_condition` | `text` | No | — | `CHECK (IN ('VALID', 'NEAR_EXPIRY', 'EXPIRED', 'UNCONFIGURED'))` | **Non-authoritative cached projection only (`P1-01`).** Must never independently establish sale or transfer eligibility; authoritative condition is always evaluated live from `interpreted_expiry_date`, `organisations.timezone` local business date, `near_expiry_threshold_days`, and `month_year_expiry_policy`. |
| `quality_flags` | `text[]` | No | `'{}'` | `CHECK (quality_flags <@ ARRAY['QUARANTINED','RECALLED','DAMAGED','AWAITING_INSPECTION'])` | Whole-batch Dimension 2 restrictions. Combine with portion flags for a receipt or targeted restriction. |
| `shelf_location` | `text` | Yes | `NULL` | — | Aisle/rack/bin |
| `source_batch_id` | `uuid` | Yes | `NULL` | `FK(organisation_id, source_batch_id) → product_batches` | Linked source batch when created by `TRANSFER_IN`. Null for batches created independently of a transfer. |
| `source_transfer_id` | `uuid` | Yes | `NULL` | `FK(organisation_id, source_transfer_id, source_batch_id) → internal_transfers(organisation_id, id, source_batch_id)`. All three transfer provenance IDs are null or all present. | Immutable original transfer of a batch created by `TRANSFER_IN`. |
| `source_transfer_receipt_id` | `uuid` | Yes | `NULL` | Deferred `FK(organisation_id, source_transfer_id, source_batch_id, branch_id, id, source_transfer_receipt_id) → transfer_receipts(organisation_id, transfer_id, source_batch_id, destination_branch_id, destination_batch_id, id)`. | Exact first receipt that created the batch, including at a rerouted branch. Allocate its ID before inserting the batch and commit both atomically. Creation provenance is immutable. Existing batches retain their original provenance. |
| `created_import_id` | `uuid` | Yes | `NULL` | `FK(organisation_id, branch_id, created_import_id) → inventory_imports(organisation_id, branch_id, id)` | Optional import origin in the same branch |
| `org_lifecycle_status` | `text` | No | `'ACTIVE'` | `CHECK (IN ('ACTIVE', 'ZERO_BALANCE'))` | `ZERO_BALANCE` iff all physical & off-branch balances = 0 |
| `created_at` | `timestamptz` | No | `now()` | — | System creation timestamp |
| `updated_at` | `timestamptz` | No | `now()` | — | Last metadata update |

### 10.2 `inventory_portions`
| Field | Type | Nullable | Default | Constraints | Description |
| :--- | :--- | :---: | :--- | :--- | :--- |
| `id` | `uuid` | No | `gen_random_uuid()` | `PK, UQ(organisation_id, id), UQ(organisation_id, branch_id, id), UQ(organisation_id, branch_id, batch_id, id)` | Exact portion ID |
| `organisation_id` | `uuid` | No | — | `FK → organisations(id)` | Tenant scope |
| `branch_id` | `uuid` | No | — | `FK(organisation_id, branch_id) → locations` | Owning/dispatching branch |
| `batch_id` | `uuid` | No | — | `FK(organisation_id, branch_id, batch_id) → product_batches` | Current branch batch |
| `origin_portion_id` | `uuid` | No | — | `FK(organisation_id, origin_portion_id) → inventory_portions` | Self-ref at root (`parent_portion_id IS NULL ⇒ origin_portion_id = id`) |
| `parent_portion_id` | `uuid` | Yes | `NULL` | `FK(organisation_id, parent_portion_id) → inventory_portions, CHECK (parent_portion_id IS DISTINCT FROM id)` | Immediate parent if split or transferred-in |
| `origin_movement_id` | `uuid` | No | — | `FK(organisation_id, origin_movement_id) → inventory_movements` | Genuine acquisition event inherited by splits, transfers and restorations |
| `creation_event_id` | `uuid` | No | — | `FK(organisation_id, creation_event_id) → inventory_movements` | Exact event that first placed this identity on the ledger |
| `supplier_id` | `uuid` | Yes | `NULL` | `FK(organisation_id, supplier_id) → suppliers` | Preserved supplier attribution |
| `purchase_cost_per_unit` | `numeric(18,4)` | Yes | `NULL` | `CHECK (purchase_cost_per_unit IS NULL OR purchase_cost_per_unit >= 0)` | Preserved cost attribution; null if missing |
| `quantity` | `integer` | No | — | `CHECK (quantity > 0)` | Exact immutable unit count of this portion |
| `custody_state` | `text` | No | `'AVAILABLE'` | `CHECK (IN ('AVAILABLE','RESERVED','IN_TRANSIT','SUPPLIER_RETURN_IN_TRANSIT','SUPPLIER_RETURN_PENDING_DISCREPANCY','RETIRED'))` | Exactly one active custody bucket (or `RETIRED`) |
| `transit_direction` | `text` | Yes | `NULL` | Non-null iff `custody_state = 'IN_TRANSIT'`. Allowed values are `OUTBOUND_TO_DESTINATION` and `RETURN_TO_SOURCE`. | **Derived current-state projection** updated atomically from authoritative movement postings (`TRANSFER_OUT`, `TRANSFER_RETURN_OUT`) and inherited on `SPLIT` (§18). |
| `transit_target_branch_id` | `uuid` | Yes | `NULL` | Non-null iff `custody_state = 'IN_TRANSIT'`. Tenant/location FK. Equals `branch_id` on return and differs on outbound. | Current receiving branch for these exact units. |
| `transit_route_event_id` | `uuid` | Yes | `NULL` | Tenant/audit FK to `audit_logs(organisation_id, id)`. Null outside `IN_TRANSIT` and on return-to-source. | Latest outbound reroute event, if any. Inherited on split. Commands validate the event type, scope and ancestry (§18). |
| `retirement_reason` | `text` | Yes | `NULL` | `CHECK (retirement_reason IN ('SPLIT','TERMINAL_DISPOSITION'))` | Distinguishes split retirement from terminal disposition |
| `terminal_disposition` | `text` | Yes | `NULL` | `CHECK (IN ('RETURNED','DISPOSED','LOST_IN_TRANSIT','TRANSFERRED_OUT','SOLD','ADJUSTED_OUT'))` | Non-null iff `custody_state = 'RETIRED' AND retirement_reason = 'TERMINAL_DISPOSITION'` |
| `quality_flags` | `text[]` | No | Empty array | Canonical flag set, no duplicate or null elements | Current portion restriction projection from ordered posting effects and separately audited condition changes. Combine with whole-batch restrictions. |
| `retired_at` | `timestamptz` | Yes | `NULL` | Active requires retired_at and retirement_reason both null. Retired requires both present. | Retirement timestamp |
| `created_at` | `timestamptz` | No | `now()` | — | Creation timestamp |

**Portion identity and retirement rules**

- Genuine additions create roots whose origin and creation event are the current business movement. Split children inherit the original root, acquisition movement, supplier, and documented cost. A transfer creates a destination child of the exact dispatched portion. A correction may create a restoration child of an `ADJUSTED_OUT` portion, with the same origin. A new identity always records its own creation event. A retired portion remains in history and cannot be reopened.
- A command selecting fewer than all units first records an immutable split event as specified in §11.2. Parent retirement and insertion of children are committed with the parent and child postings. Move live reservations, claim allocations and unresolved dispatch responsibility onto the exact children in the same transaction. Transit children also inherit direction, target and route-event pointer. Clear all three transit fields on the retired parent. If a protected allocation cannot be partitioned consistently, reject the split. Do not give a child new entitlement or erase the parent's historical association.

---

## 11. Inventory Movement and Quantity-Posting Ledger

An append-only organisation-scoped header and its branch/batch postings are committed atomically with workflow changes, current portion state, balance projections, idempotency result and audit. A business event uses one of the 21 canonical movement types in PRD §10.3. A split is an internal lineage event on the same ledger. It adds no business movement type.

### 11.1 `inventory_movements` — organisation-scoped ledger events

| Field | Type | Nullable | Constraints and meaning |
| --- | --- | --- | --- |
| `id`, `organisation_id` | UUID | No | Primary key on ID, unique tenant/ID pair and organisation FK. Header has no branch. |
| `event_kind`, `movement_type` | Text | Movement type only | Row check permits exactly `BUSINESS_MOVEMENT` with a non-null canonical movement type, or `PORTION_SPLIT` with null movement type. |
| `affected_quantity` | Integer | No | Positive. Equals total standard business quantity, total receipt quantity on **one** side of paired transfer postings, or retired parent quantity for a split. |
| `command_id`, `event_no` | Text, integer | No | Unique `(organisation_id, command_id, event_no)` with event numbers starting at 1. A command can append several splits and movements of the same type. Command-level idempotency is checked in §28. |
| `reference_type`, `reference_id` | Text, UUID | Yes, as a pair | Workflow link. Command validates scope and existence. Typed workflow relationships in §§18–19 and posting references supply database-enforced lineage. |
| `evidence_document_id`, `reason` | UUID, text | Yes | Tenant/FK and command-level evidence scope checks. Required when the business action calls for them. |
| `actor_id`, `occurred_at` | UUID, timestamptz | No | Membership FK and server-recorded UTC event time. Time is evidence, not replay order. |

Header read access is determined through visible postings. Shared header responses disclose only the safe fields in §26.

### 11.2 `inventory_movement_postings` — exact portions and deterministic replay

| Field | Type | Nullable | Constraints and meaning |
| --- | --- | --- | --- |
| `id`, `organisation_id`, `movement_id` | UUID | No | Posting PK. Tenant/movement FK and `UQ(organisation_id, id, transfer_line_id)` for the discrepancy opening reference in §18. |
| `branch_id`, `batch_id`, `portion_id` | UUID | No | Composite FKs enforce tenant, branch, batch and exact portion. |
| `posting_role` | Text | No | One of `STANDARD`, `TRANSFER_SOURCE_RETIRE`, `TRANSFER_DEST_RECEIPT`, `SPLIT_PARENT_RETIRE`, `SPLIT_CHILD_CREATE`. |
| `transfer_line_id`, `transfer_receipt_id` | UUID | Yes | `TRANSFER_SOURCE_RETIRE` and `TRANSFER_DEST_RECEIPT` require both IDs, with `FK(organisation_id, transfer_receipt_id, transfer_line_id) → transfer_receipts(organisation_id, id, transfer_line_id)`. The paired-posting check compares each side with its exact receipt portion. For `STANDARD`, the insert trigger requires the line only on `TRANSFER_OUT`, `TRANSFER_RETURN_OUT`, `TRANSFER_RETURN_IN`, `TRANSFER_IN_DISCREPANCY` and `TRANSFER_LOSS_RECORDED`, and requires the receipt ID null. All other `STANDARD` and all split postings leave both IDs null. |
| `source_transfer_line_id` | UUID, stored generated | Yes | Equals `transfer_line_id` for `STANDARD` and `TRANSFER_SOURCE_RETIRE`, and is null for all other roles. `MATCH SIMPLE FK(organisation_id, branch_id, batch_id, source_transfer_line_id) → internal_transfer_lines(organisation_id, source_branch_id, source_batch_id, id)`. This FK applies only to source postings with a line. The destination receipt leg retains its own branch, batch and portion from the exact receipt. |
| `transfer_discrepancy_id` | UUID | Yes | **Authoritative discrepancy attribution (`P1-05`):** Required non-null on `TRANSFER_LOSS_RECORDED`; permitted (and required whenever resolving units covered by an open discrepancy) on `TRANSFER_SOURCE_RETIRE` (never on `TRANSFER_DEST_RECEIPT`, so paired `TRANSFER_IN` receipts count **once**) and `TRANSFER_RETURN_IN`; required null elsewhere. `FK(organisation_id, transfer_line_id, transfer_discrepancy_id) → transfer_discrepancies(organisation_id, transfer_line_id, id)`. |
| `supplier_return_line_id` | UUID | Yes | Required on standard supplier-return movements, with composite FK `(organisation_id, branch_id, batch_id, supplier_return_line_id)` to the exact dispatch line key. A split derives dispatch association from the parent portion. |
| `sequence_no` | Integer | No | Positive, unique within the movement header. Orders legs within the event. |
| `batch_posting_seq` | Bigint | No | Positive, unique `(organisation_id, branch_id, batch_id, batch_posting_seq)`. Authoritative order within each batch. |
| `source_bucket`, `destination_bucket` | Text | No | Only transitions in §§11.2–11.3. Accounting endpoints `ORIGIN`, `ORIGIN_TRANSFER`, `SPLIT_ORIGIN`, `SPLIT_RETIRED` are never active custody. |
| `posted_quantity` | Integer | No | Positive. Each leg addresses a whole current or newly created portion. Partial actions first split the portion. |
| `physical_on_hand_delta`, `off_branch_custody_delta`, `reserved_delta` | Integer | No | Each value must equal quantity multiplied by the difference between destination and source membership in its bucket set. See below. |
| `quality_flags_before`, `quality_flags_after` | Text array | No | Canonical portion flags, no null or duplicate entries. Rules below specify the change and how inherited flags are preserved. |

The row-level delta checks use three sets. Physical = `AVAILABLE, RESERVED`. Off-branch = `IN_TRANSIT, SUPPLIER_RETURN_IN_TRANSIT, SUPPLIER_RETURN_PENDING_DISCREPANCY`. Reserved = `RESERVED`. For each set, require `delta = q × (destination_in_set − source_in_set)`, with membership represented as 1 or 0. All origin, retire and terminal endpoints are outside these sets. A partial unique index on tenant and portion for `SPLIT_PARENT_RETIRE` also prevents a second split of a retired identity. Bucket-specific totals use the actual source and destination even when the three deltas are zero.

**Split event.** One `PORTION_SPLIT` header has exactly one `SPLIT_PARENT_RETIRE` leg first and at least two `SPLIT_CHILD_CREATE` legs after it. For parent custody bucket B, the parent posts B → `SPLIT_RETIRED` for its full q, and each child posts `SPLIT_ORIGIN` → B for its own positive quantity. The parent becomes `RETIRED/SPLIT` with no terminal disposition. The children are new identities in the same organisation, branch and batch with the parent ID, original root/acquisition, supplier, cost and flags. A deferred event-completeness trigger checks role counts, same-batch scope, distinct new child IDs, parent link, parent retirement, quantity sum, inherited fields (including the pre-split handoff) and zero net effect on **each** active custody bucket and all three deltas. A partial business operation in the same command posts only after the split and can address one or more children. Every active hold and dispatch association is transferred to the correct child quantities or the transaction fails. A split can also support a claim allocation without a subsequent business movement. Commit the split and resulting claim change together.

**Transfer receipt event.** `TRANSFER_IN` uses only `TRANSFER_SOURCE_RETIRE` and `TRANSFER_DEST_RECEIPT`. Each referenced receipt/line has exactly one of each role for equal q under the same header. A unique partial index on tenant, receipt, line and role prevents duplicate legs. The deferred event trigger rejects any standard leg, missing side, different receipt/line, branch mismatch or quantity mismatch. It checks against the receipt's exact source and destination portions, the source retirement as `TRANSFERRED_OUT`, and inherited origin, supplier and cost on the destination child. `ORIGIN_TRANSFER` denotes the inbound accounting leg only. The paired event decreases source off-branch custody and increases destination physical stock equally. The command first splits the live transit portion if the receipt is partial. A receipt replay creates neither new portions nor a second pair.

**Ordering and reconstruction.** Hold the branch scope guard and batch lock in §28 before assigning numbers. Use the locked `inventory_balances.ledger_version` as the last committed posting sequence, initially zero. Assign the next contiguous range in each affected batch, ordered by command event number then by leg sequence, and record the final sequence and balances in the same transaction. The deferred validation checks that the inserted batch suffix has no duplicate or missing sequence and that the committed projection cursor matches its final sequence. A failed command rolls back both postings and allocation of numbers. Writers for the same batch serialize even when event timestamps match. Replay each batch in ascending `batch_posting_seq`, starting with no active portions. Add or retire the exact identity on creation or retirement legs and apply custody changes in order. Posting flag snapshots record state at the movement. Reconstruct other condition changes from their separately versioned audit history when rebuilding condition projections. Split events replace a parent by its children as one unit for published results. Read a consistent committed snapshot of both branch streams for organisation-wide reconstruction and verify paired events through the shared header. Never infer receipt order from client times or event timestamps.

**Worked replay.** Start with P100 in `AVAILABLE` at sequence 1. Sequence 2 retires P100 as a split for −100 physical. Sequences 3 and 4 create P40 and P60 in `AVAILABLE` for +40 and +60. The split contributes zero physical, off-branch and reserved delta. Sequence 5 reserves P40, moving 40 from available to reserved without changing physical. The committed state is P60 available and P40 reserved. P100 remains in history with no live or terminal quantity. Rebuilding the balance yields 60 available, 40 reserved and 100 physical.

### 11.3 Canonical movement enforcement

The posting shape in each row below is mandatory. `S` means `STANDARD`. `IR` means `IN_TRANSIT`. `SR` means `SUPPLIER_RETURN_IN_TRANSIT`. `PD` means `SUPPLIER_RETURN_PENDING_DISCREPANCY`. `A` and `R` mean `AVAILABLE` and `RESERVED`. These are table abbreviations only, not stored values. Deltas are **physical / off-branch / reserved** for q units.

**Database checks for every row:** Row checks enforce exact deltas and the role/reference shape in §11.2. Composite FKs tie postings to the exact portion and required workflow references. An insert trigger reads the immutable header and rejects any role, bucket pair or flag effect outside its matrix row. A deferred constraint trigger checks each inserted header and its complete posting set, including zero or missing postings, shape, leg count where prescribed, summed affected quantity and valid posting transitions. Validate intermediate portion state at each posting sequence, using the locked pre-command state and ordered transitions. Compare mutable projections only with the final state of the command. A split child may already be reserved, transferred or retired by a later posting in the same transaction. It is queued by header and posting inserts to cover headers with no legs. Append-only grants protect headers/postings, and a portion trigger prevents identity edits or post-retirement transitions. Resulting balance rows also have nonnegative checks. Database rules do not replace command checks under lock. All listed operations are atomic. See [PostgreSQL constraints](https://www.postgresql.org/docs/current/ddl-constraints.html) and [constraint triggers](https://www.postgresql.org/docs/current/sql-createtrigger.html).

| Canonical type | Role and required transition | Exact deltas | Custody, flag and database-specific check | Additional restricted command validation |
| --- | --- | --- | --- | --- |
| `IMPORT_INITIAL` | S: `ORIGIN → A` | +q / 0 / 0 | New root with no inherited portion flags. Canonical batch uniqueness applies. | Validate initial mode, job, accepted row, scope, quantity and replay. |
| `IMPORT_SNAPSHOT_RECONCILE` | S: positive `ORIGIN → A`, negative `A → ADJUSTED_OUT` | +q or −q / 0 / 0 | Positive creates root or evidenced restoration child. Negative retires active portion. No flag clearance. Direction must match approved signed row delta. | Validate current preview, authority/provenance, exact per-batch decision and protected quantities. |
| `IMPORT_ADJUSTMENT_DELTA` | S: positive `ORIGIN → A`, negative `A → ADJUSTED_OUT` | +q or −q / 0 / 0 | Same inflow and retirement shape as snapshot, with signed nonzero adjustment linkage. | Validate reason, canonical semantic duplicate rules and reductions free of protected commitments. |
| `MANUAL_ADJUSTMENT` | S: positive `ORIGIN → A`, negative `A → ADJUSTED_OUT` | +q or −q / 0 / 0 | Same inflow and retirement shape as snapshot. Requires reason. | Apply documented adjustment review/actor separation. A restoration cannot exceed the un-restored erroneous reduction or reopen a terminal custody outcome. |
| `RESERVE` | S: `A → R` | 0 / 0 / +q | Same portion and flags. Result requires one active reservation tied to exact portion. | Check approved case, compatible claim only, eligibility and uniqueness under lock. |
| `RESERVE_RELEASE` | S: `R → A` | 0 / 0 / −q | Same portion and flags. Close matching live reservation. | Validate case/release authority and preserve any independent claim hold. |
| `TRANSFER_OUT` | S: `R → IR` | −q / +q / −q | Same source portion and flags. `source_transfer_line_id` FK binds posting to `internal_transfer_lines(organisation_id, source_branch_id, source_batch_id, id)` and consumes matching reservation. | Confirm source approval, destination confirmation, live sale/transfer safety and physical dispatch. |
| `TRANSFER_IN` | `TRANSFER_SOURCE_RETIRE`: `IR → TRANSFERRED_OUT`. `TRANSFER_DEST_RECEIPT`: `ORIGIN_TRANSFER → A`. | Source 0 / −q / 0. Destination +q / 0 / 0. | Exact paired legs, source terminal and destination new identity. Source leg binds `internal_transfer_lines(source_branch_id, source_batch_id)`; destination leg binds `transfer_receipts(destination_branch_id, destination_batch_id)`. Reject non-paired roles. | Under lock, verify the exact outbound handoff, receiving branch, current route-event pointer, receipt evidence, remaining transit lineage, idempotency and PRD §12.8 condition rules. |
| `TRANSFER_RETURN_OUT` | S: `IR → IR` | 0 / 0 / 0 | Preserve custody and flags. `source_transfer_line_id` FK binds posting to `internal_transfer_lines(organisation_id, source_branch_id, source_batch_id, id)`. | Under ordered locks, verify refusal at the current outbound target, exact dispatched portion or verified split descendant from that line, sufficient remaining `IN_TRANSIT` custody, and idempotency key. |
| `TRANSFER_RETURN_IN` | S: `IR → A` | +q / −q / 0 | Same portion at source branch; preserve and add applicable receipt flags. `source_transfer_line_id` FK binds posting to `internal_transfer_lines(organisation_id, source_branch_id, source_batch_id, id)`. | Under ordered locks, verify authorised source receipt against the recorded reversal for the exact portion or its verified descendant, remaining `IN_TRANSIT` custody, and idempotency key. |
| `TRANSFER_IN_DISCREPANCY` | S: `IR → IR` | 0 / 0 / 0 | Preserve custody and flags. `source_transfer_line_id` FK binds posting to `internal_transfer_lines(organisation_id, source_branch_id, source_batch_id, id)`; links `transfer_discrepancies`. | Under ordered locks, verify exact dispatched portion or verified descendant, sufficient remaining `IN_TRANSIT` custody, discrepancy evidence, and idempotency key. |
| `TRANSFER_LOSS_RECORDED` | S: `IR → LOST_IN_TRANSIT` | 0 / −q / 0 | Retire the exact transit portion with terminal loss. No clearance of flags. `source_transfer_line_id` FK binds posting to `internal_transfer_lines(organisation_id, source_branch_id, source_batch_id, id)`. | Under ordered locks, verify authorised investigation, confirmed loss evidence, an open discrepancy covering the exact selected portion, verified dispatch ancestry, remaining `IN_TRANSIT` custody, and idempotency key. |
| `SUPPLIER_RETURN_DISPATCH` | S: `R → SR` | −q / +q / −q | Same portion and flags, exact supplier dispatch line and consumed reservation. | Validate approved case, verified terms, applicable eligibility and physical handover. |
| `SUPPLIER_RETURN_RECEIPT_CONFIRMED` | S: `SR → RETURNED` or `PD → RETURNED` | 0 / −q / 0 | Terminal supplier receipt. Preserve flags and record condition of accepted stock as evidence. | Confirm supplier custody acceptance and reconcile existing claim allocation on exact portions. |
| `SUPPLIER_RETURN_DISCREPANCY` | S: `SR → PD` | 0 / 0 / 0 | Shift custody bucket with flags unchanged. | Identify affected dispatch portions and open investigation. Known rejection or case notes alone remain zero-delta workflow/audit events. |
| `SUPPLIER_RETURN_REJECTED_RETURN_TO_BRANCH` | S: `SR → A` or `PD → A` | +q / −q / 0 | Restore the same branch portion. Require `AWAITING_INSPECTION`, preserve existing flags and add applicable damage/quarantine. | Verify actual branch receipt, inspect condition and apply custody-specific claim release rules. |
| `SUPPLIER_RETURN_LOSS_RECORDED` | S: `PD → LOST_IN_TRANSIT` | 0 / −q / 0 | Retire as terminal loss, preserving flags. | Require confirmed loss evidence and authorised pending-discrepancy resolution. |
| `DISPOSAL` | S: `R → DISPOSED` | −q / 0 / −q | Terminal physical disposal of exact reserved portion. No flag clearance. | Require approved disposal case, distinct approval and recording actors, procedure and physical execution evidence. |
| `QUARANTINE` | S: `A → A` or `R → R` | 0 / 0 / 0 | Flag transition adds exactly `QUARANTINED`, preserving all other flags. | Verify Manager+ authority, exact restricted portions and reason. |
| `QUARANTINE_RELEASE` | S: `A → A` or `R → R` | 0 / 0 / 0 | Flag transition removes exactly `QUARANTINED`, preserving all other flags. | Verify authorised investigation closure and any other independent restrictions. |
| `SALE` (future integration) | S: `A → SOLD` | −q / 0 / 0 | Terminal sale, unchanged flags. No MVP execution grant. | Before any future activation, check current exact-portion eligibility and authorised integration. |

For inflows, supplier and cost are documented evidence. An adjustment restoration inherits rather than re-estimates origin/cost and keeps the old reduction intact. For internal transfer receipts, retain inherited restrictions and apply the expiry, damage, recall and inspection rules in PRD §12.8, including quarantine where required. For a supplier return received at the branch, preserve existing restrictions and apply `AWAITING_INSPECTION` and applicable damage/quarantine under PRD §19.4. The command determines real-world evidence and condition. The trigger verifies the required additions against the evidence-backed condition recorded for the receipt or return. For a new transfer destination identity the source leg supplies inherited flags. Quality-only changes outside the canonical movement list follow the audited condition history. They do not create quantity or extra canonical movement types.

---

## 12. Quantity Conservation and Balance Projections

`inventory_balances` is a **transactional projection** maintained exclusively inside the same PostgreSQL transaction as `inventory_movements` and `inventory_movement_postings` (never updated directly by callers), and deterministically rebuildable per `(branch_id, batch_id)` by replaying `inventory_movement_postings` in ascending `batch_posting_seq` within each batch, as in §11.2.

### 12.1 `inventory_balances`
| Field | Type | Nullable | Default | Constraints | Description |
| :--- | :--- | :---: | :--- | :--- | :--- |
| `batch_id` | `uuid` | No | — | `PK, FK(organisation_id, branch_id, batch_id) → product_batches` | 1:1 projection per branch batch |
| `organisation_id` | `uuid` | No | — | `FK → organisations(id)` | Tenant scope |
| `branch_id` | `uuid` | No | — | `FK(organisation_id, branch_id) → locations` | Branch scope |
| `available_qty` | `integer` | No | `0` | `CHECK (available_qty >= 0)` | Sum of `AVAILABLE` portions |
| `reserved_qty` | `integer` | No | `0` | `CHECK (reserved_qty >= 0)` | Sum of `RESERVED` portions |
| `in_transit_qty` | `integer` | No | `0` | `CHECK (in_transit_qty >= 0)` | Sum of `IN_TRANSIT` portions attributed to this batch |
| `supplier_return_in_transit_qty` | `integer` | No | `0` | `CHECK (supplier_return_in_transit_qty >= 0)` | Sum of `SUPPLIER_RETURN_IN_TRANSIT` portions |
| `supplier_return_pending_discrepancy_qty` | `integer` | No | `0` | `CHECK (supplier_return_pending_discrepancy_qty >= 0)` | Sum of `SUPPLIER_RETURN_PENDING_DISCREPANCY` portions |
| `returned_qty` | `integer` | No | `0` | `CHECK (returned_qty >= 0)` | Cumulative terminal `RETURNED` |
| `disposed_qty` | `integer` | No | `0` | `CHECK (disposed_qty >= 0)` | Cumulative terminal `DISPOSED` |
| `lost_in_transit_qty` | `integer` | No | `0` | `CHECK (lost_in_transit_qty >= 0)` | Cumulative terminal `LOST_IN_TRANSIT` |
| `transferred_out_qty` | `integer` | No | `0` | `CHECK (transferred_out_qty >= 0)` | Cumulative historical `TRANSFERRED_OUT` |
| `branch_status` | `text` | No | `'ACTIVE'` | `CHECK (IN ('ACTIVE', 'BRANCH_DEPLETED'))` | `BRANCH_DEPLETED` when `available_qty + reserved_qty = 0` |
| `ledger_version` | `bigint` | No | `0` | `CHECK (ledger_version >= 0)` | Last committed batch posting sequence. Snapshot guards also check branch scope and claim/reservation versions. |
| `updated_at` | `timestamptz` | No | `now()` | — | Last movement commit time |

### 12.2 Conservation Equations
1. **Branch Physical On-Hand:** `Physical_On_Hand = available_qty + reserved_qty` from replayed live portions. Reconcile it as initial quantity + positive adjustments + transfer receipts + returns to source + supplier returns to branch − transfer dispatch − supplier dispatch − disposal − sale − negative adjustments. Splits and reservation changes have zero net physical effect.
2. **Saleable Quantity & Authoritative Expiry Evaluation (`P1-01`):** Define `eval_expiry_condition(expiry_precision, interpreted_expiry_date, org_local_business_date, near_expiry_threshold_days, month_year_expiry_policy)` where `org_local_business_date = (now() AT TIME ZONE organisations.timezone)::date` (evaluated strictly in the organisation's configured IANA timezone):
   - `'UNCONFIGURED'` if `expiry_precision = 'MONTH_YEAR'` AND (`month_year_expiry_policy IS NULL` OR `interpreted_expiry_date IS NULL`);
   - `'EXPIRED'` iff `interpreted_expiry_date < org_local_business_date` (i.e., `org_local_business_date` is strictly **after** `interpreted_expiry_date` per PRD §17.4; an item expiring on `2026-11-30` is still `'NEAR_EXPIRY'` on `2026-11-30` and becomes `'EXPIRED'` on `2026-12-01`);
   - `'NEAR_EXPIRY'` if `interpreted_expiry_date >= org_local_business_date` AND `interpreted_expiry_date <= org_local_business_date + near_expiry_threshold_days`;
   - `'VALID'` otherwise.
   Compute `Saleable_Quantity` on read as the sum of quantities of exact `AVAILABLE` portions where `eval_expiry_condition(...) IN ('VALID', 'NEAR_EXPIRY')`, no portion or whole-batch restrictions, active branch, and no incompatible claim or other hold. `product_batches.expiry_condition` is a **non-authoritative cached projection** and must never independently establish eligibility. Re-evaluate `eval_expiry_condition(...)` live under lock in all safety-sensitive commands (`risk_assessments`, FEFO, `reserve_portions`, `dispatch_internal_transfer` for sale, `confirm_transfer_receipt`, `dispatch_supplier_return` eligibility against `allows_expired_return`, and future `SALE`), while preserving PRD §12.8/§19.4 physical close-out of already-dispatched off-branch custody with required restrictions.
3. **Organisation-Owned Quantity:** `Org_Owned = Σ (available_qty + reserved_qty + in_transit_qty + supplier_return_in_transit_qty + supplier_return_pending_discrepancy_qty)` across all branch batches of the org. Each live portion occupies exactly one active custody state. Retired parents and terminal dispositions are excluded. Apply documented cost to each live portion and disclose missing cost instead of estimating it.
4. **Inter-Branch Dispatch Conservation:** `TRANSFER_OUT = TRANSFER_IN + TRANSFER_RETURN_IN + active_IN_TRANSIT + inter_branch_LOST_IN_TRANSIT`.
5. **Supplier-Return Dispatch Conservation:** `SUPPLIER_RETURN_DISPATCH = RETURNED + SUPPLIER_RETURN_REJECTED_RETURN_TO_BRANCH + active_SUPPLIER_RETURN_IN_TRANSIT + active_SUPPLIER_RETURN_PENDING_DISCREPANCY + return_LOST_IN_TRANSIT`.

---

## 13. Reservations and Allocation Constraints

- **Why `CHECK` constraints are insufficient:** Row-level `CHECK` constraints cannot prevent two concurrent transactions from reserving the same `AVAILABLE` portion or claiming the same `claimable_entitlement`.
- **Actual enforcement mechanism:**
  1. **Portion-level partial unique indexes:**
     - `uq_reservation_active_portion`: `UNIQUE (portion_id) WHERE status = 'ACTIVE'` on `reservation_allocations` — guarantees a portion can be reserved by at most **one** active resolution case.
     - `uq_claim_active_portion`: `UNIQUE (portion_id) WHERE allocation_status IN ('ACTIVE', 'CONSUMED')` on `supplier_claim_allocations` — guarantees a portion can be held or consumed by at most **one** supplier claim (`ACTIVE` blocks overlapping claims; `CONSUMED` upon `RETURNED` receipt permanently blocks any *new* claim while preserving amendments/disputes on the same `claim_id`; `RELEASED` permits reuse only when physical custody is not `RETURNED` and, if previously dispatched, physical branch return `SUPPLIER_RETURN_REJECTED_RETURN_TO_BRANCH` has restored the portion to `AVAILABLE`).
  2. **Split continuity:** Preserve allocation history by closing the live parent allocation with an explicit split reference and creating quantity-conserving child links. Retain the original case and claim/version lineage. Use internal allocation state `SPLIT` on the historical parent and link the children and parent to the split event. The deferred trigger verifies an exact partition for each affected active hold, with no extra hold on a child outside that partition. A split is not a release of entitlement. Carry live transit responsibility forward by dispatch-line ancestry. No reallocation merely because a new ID was created.
  3. **Transactional locking:** Every reservation, import reduction, adjustment, dispatch, or claim allocation runs inside a single database transaction that acquires `FOR UPDATE` row locks in deterministic order (`locations` branch guard → `product_batches` → `inventory_portions` ordered by `id`), splits portions if a partial quantity is requested, re-checks `custody_state` and `RESERVED` invariants, and commits atomically.

---

## 14. Import Subsystem

### 14.1 `inventory_imports`
| Field | Type | Nullable | Default | Constraints | Description |
| :--- | :--- | :---: | :--- | :--- | :--- |
| `id` | `uuid` | No | `gen_random_uuid()` | `PK, UQ(organisation_id, id), UQ(organisation_id, branch_id, id)` | `import_job_id` |
| `organisation_id` | `uuid` | No | — | `FK → organisations(id)` | Tenant scope |
| `branch_id` | `uuid` | No | — | `FK(organisation_id, branch_id) → locations` | Target branch |
| `import_mode` | `text` | No | — | `CHECK (IN ('INITIAL', 'SNAPSHOT', 'ADJUSTMENT'))` | Job-level mode (never per-row) |
| `snapshot_scope` | `text` | Yes | `NULL` | `CHECK (IN ('FULL_BRANCH', 'PRODUCT_SET'))` | Declared scope for `SNAPSHOT` |
| `storage_document_id` | `uuid` | No | — | `FK(organisation_id, storage_document_id) → evidence_documents` | Private Storage file reference |
| `original_filename` | `text` | No | — | — | Uploaded filename |
| `file_content_hash` | `text` | No | — | — | SHA-256 of raw file bytes |
| `canonical_adjustment_hash` | `text` | Yes | `NULL` | — | Canonical hash over normalised scope + sorted `ADJUSTMENT` rows |
| `idempotency_key` | `text` | No | — | `UQ(organisation_id, idempotency_key)` | Execution idempotency key |
| `source_snapshot_effective_at` | `timestamptz` | Yes | `NULL` | `CHECK (import_mode <> 'SNAPSHOT' OR source_snapshot_effective_at IS NOT NULL)` | Mandatory for `SNAPSHOT`; rejected if `> uploaded_at + 5 min` |
| `timestamp_provenance` | `text` | Yes | `NULL` | `CHECK (timestamp_provenance IN ('VERIFIED_SOURCE_METADATA', 'USER_DECLARED')), CHECK (import_mode <> 'SNAPSHOT' OR timestamp_provenance IS NOT NULL)` | Non-null for `SNAPSHOT` (`USER_DECLARED` for manual CSV/XLSX; `NULL` allowed only for `INITIAL`/`ADJUSTMENT`) |
| `verification_evidence_id` | `uuid` | Yes | `NULL` | `FK(organisation_id, verification_evidence_id, id) → import_verification_evidence(organisation_id, id, import_id), CHECK (timestamp_provenance IS NULL OR ((timestamp_provenance = 'VERIFIED_SOURCE_METADATA') = (verification_evidence_id IS NOT NULL)))` | Binds verified snapshot to immutable evidence for **that exact `import_id`**; always `NULL` for manual CSV/XLSX |
| `current_preview_id` | `uuid` | Yes | `NULL` | Composite FK `(organisation_id, branch_id, id, current_preview_id)` to the preview's tenant, branch, import and ID | Expiring pointer. Approval does not attach to this mutable pointer. |
| `applied_preview_id` | `uuid` | Yes | `NULL` | Same scoped FK | Set once on successful snapshot confirmation. Save the exact applied preview and decision IDs in the committed result and audit. |
| `status` | `text` | No | `'PENDING'` | `CHECK (IN ('PENDING','PROCESSING','PREVIEW_READY','CONFIRMED','COMPLETED','COMPLETED_WITH_REJECTIONS','FAILED','CANCELLED'))` | Authoritative PRD v0.9 import status list |
| `total_rows` | `integer` | No | `0` | `CHECK (total_rows >= 0)` | Parsed row count |
| `accepted_rows` | `integer` | No | `0` | `CHECK (accepted_rows >= 0)` | Validated/applied row count |
| `rejected_rows` | `integer` | No | `0` | `CHECK (rejected_rows >= 0)` | Rejected row count |
| `uploaded_by` | `uuid` | No | — | `FK(organisation_id, uploaded_by) → organisation_memberships(organisation_id, user_id)` | Uploader |
| `uploaded_at` | `timestamptz` | No | `now()` | — | Server upload timestamp |
| `applied_at` | `timestamptz` | Yes | `NULL` | — | Commit timestamp |

### 14.2 Staging and immutable snapshot previews

- **`inventory_import_rows`** keeps parsed values and rejects under the existing tenant/import FK and `UQ(organisation_id, import_id, row_index)`. The preview copies the exact staged input and decision-relevant results it uses. Editing or restaging inputs requires a new preview.
- **`inventory_import_previews`** has a UUID PK and unique keys `(organisation_id, branch_id, import_id, id)` and `(organisation_id, import_id, preview_version)`. Non-null tenant, branch and import use the composite import FK. Store positive `preview_version`, server creation and baseline timestamps, `branch_scope_version`, exact scope mode and sorted product IDs (for `PRODUCT_SET`), original file digest, effective time, provenance and exact-import verification evidence reference if verified. Store the immutable canonical report payload and SHA-256 digest using a versioned canonical encoding. Scope product IDs must belong to the tenant. Compare the exact normalised product set, not merely the scope mode. The report binds accepted inputs, rejects, candidate creations, existing and omitted batches, held/ledger state, reviewed quantities and proposed deltas. Include the required newer movements for verified stale data or the complete scoped history for `USER_DECLARED`. Check the payload against the exact item rows before sealing. Insert header and items together under the branch guard. Once sealed, block further item insertions, updates and deletions. Only the job's current-preview pointer moves when a new version is generated.
- **`inventory_import_preview_items`** has a UUID PK, non-null tenant, branch, import and preview, with unique key `(organisation_id, branch_id, import_id, preview_id, id)`. Composite FKs bind the exact preview and its batch or candidate as specified below. Store reported physical quantity (nullable for omissions), live physical and protected quantities, ledger version, signed proposed physical delta, and decision requirement/reason. Each item covers an existing batch or a proposed creation. A proposed creation is identified by its stable accepted row and frozen canonical identity until the batch exists. Do not create stock during preview.
- **`import_reconciliation_records`** has a UUID PK, non-null tenant, branch, import, preview and exact review item reference, and a composite FK to the preview item key. Store `decided_by` with tenant membership FK, `decided_at`, mandatory reason and decision. Use `KEEP_LIVE` for zero delta or `APPLY_ADJUSTMENT` for the exact signed proposed delta. The stored authorised delta must satisfy that choice. `UQ(organisation_id, branch_id, import_id, preview_id, preview_item_id)`, with `preview_item_id` as the exact review item reference. One immutable decision per required item/version. The same scoped item key covers approved candidate creations. Changing a choice, delta or review context requires a new sealed preview and new decisions.

For proposed creations, the preview item has a nullable existing `batch_id` and nullable `source_row_index`, with exactly one identity path present. Use the scoped existing-batch FK in the first path and a tenant/import/row FK in the second. Enforce uniqueness per preview separately for non-null batch and candidate row. Store the resolved canonical batch identity for a candidate. The same scoped preview-item FK applies to all decisions. At confirmation resolve the candidate again under the branch guard. A new live match or changed eligibility invalidates the reviewed version.

### 14.3 Approval and confirmation boundary

Administrator+ records decisions through the restricted approval command under live scope checks. Show the exact sealed report and record the preview ID/version, report digest, actor, reason and per-item choices in audit. The server computes and verifies the digest over the canonical representation. Client-supplied digests, scopes, deltas and provenance never establish authority.

Confirmation locks the branch and import, verifies the nominated sealed version is still current, and compares its baseline, accepted inputs, known custody/holds, precise scope, source file and provenance to live authorised data. Recheck freshness, verifier status when applicable, and the scope of every affected or omitted batch. Read decisions by the same composite preview/item key. Missing decisions, evidence changes, a new preview or a changed proposal invalidate approval and require review of the new version. Recheck current authorisation and reservations under lock. Reject an unapproved attempt to substitute a different delta. `KEEP_LIVE` makes no stock change. An omitted batch stays unchanged absent an explicit approved adjustment. `ZERO_BALANCE` is derived from custody, never set by an import decision.

Commit approved deltas, ledger changes, applied preview and exact decisions, job result, idempotency record and audit together. Bind the effective execution key to the preview and decision set. For an already committed request, reauthorise and return its immutable result with zero new writes. Changed payload under the same key is a conflict.

---

## 15. Snapshot Provenance and Verification Trust Boundary (`P0-03`)

*(Note: Signed-export verification is a **conditional future capability** not assumed or implemented in the MVP. Manual CSV/XLSX imports always use `USER_DECLARED`.)*

### 15.1 `signed_export_issuers` & `signed_export_issuer_keys` *(Conditional Future Capability)*
| Table | Key Fields | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `signed_export_issuers` | `id`, `organisation_id`, `issuer_name`, `status ('ACTIVE'\|'SUSPENDED'\|'REVOKED')`, `created_at` | `PK, UQ(organisation_id, id), FK → organisations(id)` | Registered ERP/POS export issuer per organisation |
| `signed_export_issuer_keys` | `id`, `organisation_id`, `issuer_id`, `key_version` (`integer >= 1`), `public_key_ed25519`, `key_fingerprint`, `status ('ACTIVE'\|'ROTATING'\|'REVOKED')`, `valid_from`, `valid_to`, `revoked_at` | `PK, UQ(organisation_id, id), UQ(organisation_id, issuer_id, id), UQ(organisation_id, issuer_id, key_version), UQ(organisation_id, key_fingerprint), FK(organisation_id, issuer_id) → signed_export_issuers` | Versioned Ed25519 public keys supporting rotation and immediate revocation |

### 15.2 `import_verification_evidence` *(Conditional Future Capability — Immutable)*
| Field | Type | Nullable | Default | Constraints | Description |
| :--- | :--- | :---: | :--- | :--- | :--- |
| `id` | `uuid` | No | `gen_random_uuid()` | `PK, UQ(organisation_id, id), UQ(organisation_id, id, import_id)` | Verification evidence ID |
| `organisation_id` | `uuid` | No | — | `FK → organisations(id)` | Tenant scope |
| `import_id` | `uuid` | No | — | `UQ(organisation_id, import_id), FK(organisation_id, import_id) → inventory_imports` | Bound import job |
| `issuer_id` | `uuid` | No | — | `FK(organisation_id, issuer_id) → signed_export_issuers` | Registered issuer |
| `issuer_key_id` | `uuid` | No | — | `FK(organisation_id, issuer_id, issuer_key_id) → signed_export_issuer_keys(organisation_id, issuer_id, id)` | Exact key version verified |
| `signature_digest` | `text` | No | — | — | SHA-256 digest of detached Ed25519 signature |
| `verified_payload_hash` | `text` | No | — | — | Exact `file_content_hash` verified (invalidated if payload changes) |
| `verified_scope` | `text` | No | — | — | Canonical signed tenant, branch, scope mode and exact product set if scoped to products |
| `verified_source_snapshot_effective_at` | `timestamptz` | No | — | — | Capture timestamp from the signed manifest, compared to the sealed preview and live job |
| `verification_result` | `text` | No | — | `CHECK (IN ('VERIFIED', 'REJECTED'))` | Verifier outcome |
| `verifier_version` | `text` | No | — | — | Server verifier build/algorithm version |
| `evidence_document_id` | `uuid` | No | — | `FK(organisation_id, evidence_document_id) → evidence_documents` | Stored detached signature/manifest |
| `verified_at` | `timestamptz` | No | `now()` | — | Server verification timestamp |

**Provenance Trust-Boundary Rules:**
- **MVP manual CSV/XLSX path:** `timestamp_provenance` is strictly `'USER_DECLARED'` and `verification_evidence_id` is `NULL`. Ordinary CSV/XLSX headers, claimed ERP names, authenticated uploader identity, or file hashes can **never** establish `VERIFIED_SOURCE_METADATA`. Unverified/stale snapshots remain blocked from automatic stale clearance (`UNVERIFIED_SNAPSHOT_TIMESTAMP`) and require Administrator+ review of the sealed report and bound decisions in §§14.2–14.3.
- **Restricted write boundary (permissions + trigger, not just `CHECK`):** Ordinary authenticated users and import upload routes have **no** `INSERT` or `UPDATE` privileges on `import_verification_evidence`, `inventory_imports.timestamp_provenance`, or `inventory_imports.verification_evidence_id`. Only the designated trusted server-side verification command (`verify_signed_import_snapshot`) may write an immutable `import_verification_evidence` row and set `VERIFIED_SOURCE_METADATA`. A `BEFORE INSERT OR UPDATE` trigger on `inventory_imports` additionally rejects setting `timestamp_provenance = 'VERIFIED_SOURCE_METADATA'` unless the referenced `import_verification_evidence` row belongs to `inventory_imports.id` and has `verification_result = 'VERIFIED'`.
- **Preview & confirmation re-verification:** At both preview and confirmation, the server verifier re-checks that `issuer.status = 'ACTIVE'`, `key.status IN ('ACTIVE','ROTATING')` (never `'REVOKED'`), the current server verification time is within the issuer manifest and key validity windows, `verified_payload_hash = inventory_imports.file_content_hash`, and `verified_scope` matches the job and sealed preview including the exact product set, and the signed effective timestamp matches both. Any payload change or key revocation invalidates verification and forces fallback/rejection. Confirmation rechecks protected evidence and serializes the registry check against revocation under §28. A previously committed import remains immutable.

---

## 16. Risk Assessment Schema

- **`risk_rules`**: `(id, rule_version, rule_name, rule_definition_json, created_at)` — immutable global baseline rule versions (explicit global-table exception; not tenant-owned).
- **`risk_assessments`**: `(id, organisation_id, branch_id, batch_id, risk_rule_id, assessed_at, risk_category, natural_sale_at_risk_qty, pending_resolution_qty, expired_unresolved_qty, branch_physical_exposure, branch_reserved_exposure, org_in_transit_exposure, confidence_level, data_gaps_json)` — `UQ(organisation_id, id)`, `UQ(organisation_id, branch_id, batch_id, id)`, `FK(organisation_id, branch_id, batch_id) → product_batches`, `FK → risk_rules(id)`. All scope columns are non-null. Always evaluates live `eval_expiry_condition(...)` (`§12.2`) against `org_local_business_date` (never relying on cached `product_batches.expiry_condition`). Append-only; never collapses the three disjoint risk quantities into one field.
- **`risk_factors`**: `(id, organisation_id, assessment_id, factor_name, input_value_text, missing_flag, notes)` — `FK(organisation_id, assessment_id) → risk_assessments`. Exact inputs (velocity, days horizon, cost) for reproducibility.
- **`risk_snapshots`**: `(batch_id PK, organisation_id, branch_id, latest_assessment_id, updated_at)` — `FK(organisation_id, branch_id, batch_id) → product_batches`, `FK(organisation_id, branch_id, batch_id, latest_assessment_id) → risk_assessments(organisation_id, branch_id, batch_id, id)`. All key columns are non-null. Current pointer only.

---

## 17. Resolution Workflow Schema

### 17.1 `resolution_cases`
| Field | Type | Nullable | Default | Constraints | Description |
| :--- | :--- | :---: | :--- | :--- | :--- |
| `id` | `uuid` | No | `gen_random_uuid()` | `PK, UQ(organisation_id, id), UQ(organisation_id, branch_id, id), UQ(organisation_id, branch_id, batch_id, id)` | Case ID and composite scope keys |
| `organisation_id` | `uuid` | No | — | `FK → organisations(id)` | Tenant scope |
| `branch_id` | `uuid` | No | — | `FK(organisation_id, branch_id) → locations` | Branch scope |
| `batch_id` | `uuid` | No | — | `FK(organisation_id, branch_id, batch_id) → product_batches` | Target batch |
| `risk_assessment_id` | `uuid` | No | — | `FK(organisation_id, branch_id, batch_id, risk_assessment_id) → risk_assessments(organisation_id, branch_id, batch_id, id)` | Informing assessment of this exact branch batch |
| `proposed_action` | `text` | No | — | `CHECK (IN ('SUPPLIER_RETURN','RECALL_RETURN','INTERNAL_TRANSFER','QUARANTINE','DISPOSAL','ADJUSTMENT'))` | Action type |
| `quantity_in_scope` | `integer` | No | — | `CHECK (quantity_in_scope > 0)` | Scoped units |
| `action_value_basis` | `numeric(18,4)` | Yes | `NULL` | — | Computed per PRD §20.1; null requires Admin+ |
| `status` | `text` | No | `'DRAFT'` | `CHECK (IN ('DRAFT','PENDING_APPROVAL','APPROVED','REJECTED','IN_PROGRESS','COMPLETED','CANCELLED'))` | `COMPLETED` & `CANCELLED` strictly terminal; only `REJECTED` reopens to `DRAFT` |
| `outcome_category` | `text` | Yes | `NULL` | `CHECK (IN ('TRANSFERRED_INTERNALLY','RETURNED_TO_SUPPLIER','QUARANTINED','DISPOSED','PARTIALLY_RESOLVED','RETURN_REJECTED_AND_RECOVERED','RETURN_TRANSIT_LOSS_CONFIRMED','NO_ACTION_TAKEN','UNRESOLVED_EXPIRED'))` | Exact PRD v0.9 §12.5 physical outcome (never `CLAIM_INITIATED`) |
| `opened_by` | `uuid` | No | — | `FK(organisation_id, opened_by) → organisation_memberships(organisation_id, user_id)` | Case opener (SoD: cannot self-approve) |
| `version` | `integer` | No | `1` | — | Optimistic concurrency version |
| `created_at` | `timestamptz` | No | `now()` | — | Opened timestamp |
| `completed_at` | `timestamptz` | Yes | `NULL` | — | Terminal completion timestamp |

### 17.2 Supporting Resolution Tables
- **`resolution_options`**: `(id, organisation_id, assessment_id, proposed_action, eligibility_status ('ELIGIBLE'|'INELIGIBLE'|'UNKNOWN'), reason, missing_info_json, estimated_qty, estimated_financial_impact, rule_version, evaluated_at)` — `FK(organisation_id, assessment_id) → risk_assessments`; advisory only.
- **`resolution_tasks`**: `(id, organisation_id, case_id, assigned_to, description, due_at, status ('OPEN'|'IN_PROGRESS'|'COMPLETED'|'BLOCKED'|'CANCELLED'), blocked_reason, completed_at)` — `FK(organisation_id, case_id) → resolution_cases`, `FK(organisation_id, assigned_to) → organisation_memberships(organisation_id, user_id)`.
- **`approvals`**: `(id, organisation_id, case_id, approver_id, decision ('APPROVED'|'REJECTED'), action_value_snapshot, threshold_snapshot, notes, decided_at)` — `FK(organisation_id, case_id) → resolution_cases`, `FK(organisation_id, approver_id) → organisation_memberships(organisation_id, user_id)`; append-only; `CHECK (approver_id <> case_opened_by)` enforced in command + table/trigger.
- **`reservation_allocations`**: `(id, organisation_id, branch_id, batch_id, case_id, portion_id, reservation_type ('ORDINARY'|'SUPPLIER_RETURN'|'RECALL'|'DISPOSAL'), quantity, status ('ACTIVE'|'RELEASED'|'CONSUMED'|'SPLIT'), parent_allocation_id, split_event_id, superseded_by_split_event_id, created_at, released_at)` — `UQ(organisation_id, id)`, composite FKs `(organisation_id, branch_id, batch_id, case_id)` to the case and `(organisation_id, branch_id, batch_id, portion_id)` to the portion. The parent allocation and split event use tenant-scoped FKs. Use `UQ(portion_id) WHERE status = 'ACTIVE'`. `SPLIT` requires `superseded_by_split_event_id`. Children record the parent and creating split event. An active hold matches the whole current portion. Close the parent and create children under §13 without recording a release.

---

## 18. Internal Transfer Schema (`P1-02`, `P1-03`)

All identifiers participating in the required scope FKs below are non-null. The transfer header records `source_batch_id` from its source case. The line and receipt carry that same column. A destination batch is a separate branch-scoped identity. The header’s destination is the original confirmed branch and stays fixed after dispatch. Each receipt records the authorised destination at the time of receipt. For a new destination batch, §10.1 defers the exact creation-receipt FK so the batch and receipt can be inserted in one transaction. Optional movement/evidence links remain subject to their workflow conditions.

| Table | Identity and composite relationships |
| --- | --- |
| `internal_transfers` | PK ID and tenant/ID UQ. UQs on `(organisation_id, id, source_branch_id, source_batch_id)` and `(organisation_id, id, source_batch_id)`. Each branch references its tenant location. `FK(organisation_id, source_branch_id, source_batch_id, case_id) → resolution_cases(organisation_id, branch_id, batch_id, id)`. The source differs from the original destination. Keep the original destination immutable after dispatch and retain the PRD §12.8 lifecycle and timestamps. |
| `internal_transfer_lines` | PK ID and tenant/ID UQ. UQs on `(organisation_id, transfer_id, id)`, `(organisation_id, transfer_id, id, source_branch_id, source_batch_id)`, and `(organisation_id, source_branch_id, source_batch_id, id)`. `FK(organisation_id, transfer_id, source_branch_id, source_batch_id) → internal_transfers(organisation_id, id, source_branch_id, source_batch_id)`. `FK(organisation_id, source_branch_id, source_batch_id, source_portion_id) → inventory_portions(organisation_id, branch_id, batch_id, id)`. The source case is inherited through the header. Record positive dispatched quantity, documented cost and tenant-scoped dispatch movement. Use the original line ID across descendant splits. |
| `transfer_receipts` | PK ID, tenant/idempotency UQ, `UQ(organisation_id, id, transfer_line_id)` and `UQ(organisation_id, transfer_id, source_batch_id, destination_branch_id, destination_batch_id, id)`. Retain `FK(organisation_id, transfer_id, transfer_line_id, source_branch_id, source_batch_id) → internal_transfer_lines(organisation_id, transfer_id, id, source_branch_id, source_batch_id)`. `FK(organisation_id, source_branch_id, source_batch_id, source_portion_id) → inventory_portions(organisation_id, branch_id, batch_id, id)` ties the consumed portion to the original source batch. `FK(organisation_id, destination_branch_id, destination_batch_id, destination_portion_id) → inventory_portions(organisation_id, branch_id, batch_id, id)` ties the new portion to the receiving batch. Require different source and destination branches. Preserve immutable receipt quantity, observed condition, evidence, confirmed actor/time and tenant-scoped receipt movement. Optional `transit_route_event_id` has a tenant/audit FK to `audit_logs(organisation_id, id)` and records the outbound reroute event at receipt. For null, require the original confirmed destination. For a non-null event, validate the typed reroute event’s original transfer, line, target and exact portion or verified split ancestry. Require the destination and route event to match the exact pre-receipt portion state under lock. |
| `transfer_discrepancies` | PK ID, tenant/ID UQ and `UQ(organisation_id, transfer_line_id, id)`. `FK(organisation_id, transfer_id, transfer_line_id) → internal_transfer_lines(organisation_id, transfer_id, id)`. Require an immutable, non-null `opening_posting_id` with `UQ(organisation_id, opening_posting_id)` and `FK(organisation_id, opening_posting_id, transfer_line_id) → inventory_movement_postings(organisation_id, id, transfer_line_id)`, plus `opened_quantity` (`integer > 0`, equal to the opening posting's `posted_quantity`). Insert the `TRANSFER_IN_DISCREPANCY` posting first, then its discrepancy row in the same transaction. A deferred event check requires exactly one discrepancy per opening posting. An insert trigger verifies that the referenced posting is a `TRANSFER_IN_DISCREPANCY` posting and that its quantity equals `opened_quantity`. The posting establishes the investigated portion, branch and batch. Preserve scoped evidence, authorisation and resolution history. **Authoritative attribution (`P1-05`):** `Q_unresolved = opened_quantity − Q_received − Q_returned − Q_lost ≥ 0`, where `Q_received`, `Q_returned`, and `Q_lost` sum `posted_quantity` across `inventory_movement_postings` referencing `transfer_discrepancy_id` for `TRANSFER_SOURCE_RETIRE`, `TRANSFER_RETURN_IN`, and `TRANSFER_LOSS_RECORDED` respectively (`TRANSFER_DEST_RECEIPT` never carries `transfer_discrepancy_id`, preventing double-counting). `resolution_status` remains `PENDING_DISCREPANCY_RECONCILIATION` while `Q_unresolved > 0` and closes only when `Q_unresolved = 0`. |

The FKs enforce source-case batch identity through the header, line and receipt. Dispatch rechecks approved case scope, destination confirmation, the exact reservation, supplier and documented cost provenance where applicable, and live eligibility. Under the ordered branch and portion locks, receipt and paired-posting validation require the exact dispatched portion or an evidenced split descendant from that line, still in eligible unresolved transit. After locking, require `OUTBOUND_TO_DESTINATION`, a current target equal to the receiving branch, and the expected route-event pointer carried by the request. Verify the recorded handoff and current destination authority. Reject a stale route, the old destination after a reroute, or units on the return-to-source path. The paired-posting validator checks the same handoff against the locked pre-receipt state, before the source retirement clears it. Reject unrelated portions even in the same batch or transfer. Check positive quantity against the selected unresolved portion and the line’s remaining custody after prior receipts, returns and confirmed losses. A split preserves the original dispatched identity and cannot create a second receipt entitlement. Reject a duplicate consumption under a new instruction. An exact authorised replay of a committed request returns its prior result, and a changed payload under the same key is rejected. Recorded condition remains independent of receipt quantity and can contain coexisting flags.

**Dual-Side Transfer Portion Lineage, Destination Batch Identity & Idempotency:**
1. **Dispatch (`TRANSFER_OUT`):** Source `RESERVED` portion at `source_branch_id` is locked `FOR UPDATE` (split if partial) and moved to `custody_state = 'IN_TRANSIT'` with `OUTBOUND_TO_DESTINATION`, the original destination as target, and a null reroute event (`physical_on_hand_delta = -q`, `off_branch_custody_delta = +q`, `reserved_delta = -q`).
2. **Destination batch identity (`confirm_transfer_receipt`):** Destination batches are branch-scoped (`product_batches`) and resolved at the validated current target recorded as receipt `destination_branch_id`, using the canonical batch key `(organisation_id, destination_branch_id, source_batch.product_id, source_batch.normalised_batch_number, source_batch.expiry_precision, source_batch.normalised_expiry_key)`:
   - **Existing destination batch:** If a `product_batches` row with that canonical key already exists at `destination_branch_id`, `confirm_transfer_receipt` locks it `FOR UPDATE`, verifies `product_id`, `normalised_batch_number`, `expiry_precision`, and `expiry_source_value` match the source batch, and links `destination_batch_id` to it.
   - **New destination batch:** Otherwise, `confirm_transfer_receipt` creates a new `product_batches` row at `destination_branch_id` copying `product_id`, `batch_number`, `manufacturing_date`, `expiry_source_value`, `expiry_precision`, `normalised_expiry_key`, and `interpreted_expiry_date`, evaluating `eval_expiry_condition(...)` against the current org-local business date (`P1-01` — never blindly trusting source `expiry_condition`, applying `EXPIRED` + `QUARANTINED` receipt restrictions per PRD §12.8 if now expired), with `source_batch_id = source_batch.id`, `source_transfer_id = transfer.id` and the preallocated `source_transfer_receipt_id`.
3. **Paired atomic receipt (`TRANSFER_IN`):** Inside one transaction locking the source and current destination guards in §28 order:
   - Source `IN_TRANSIT` portion (split if partial receipt) transitions to `custody_state = 'RETIRED'`, `retirement_reason = 'TERMINAL_DISPOSITION'`, `terminal_disposition = 'TRANSFERRED_OUT'`, clearing its live transit fields and emitting posting leg `TRANSFER_SOURCE_RETIRE` (`IN_TRANSIT → TRANSFERRED_OUT`, `off_branch_custody_delta = -q`) on `(source_branch_id, source_batch_id, source_portion_id)`.
   - A new destination `inventory_portions` row (`destination_portion_id`) is created under `(destination_branch_id, destination_batch_id)` with `parent_portion_id = source_portion_id`, `origin_portion_id = source_portion.origin_portion_id`, `origin_movement_id = source_portion.origin_movement_id, creation_event_id = receipt_movement_id`, preserving `supplier_id` and `purchase_cost_per_unit`, and `custody_state = 'AVAILABLE'` (with applicable receipt flags on the new portion and any whole-batch restrictions preserved), emitting posting leg `TRANSFER_DEST_RECEIPT` (`ORIGIN_TRANSFER → AVAILABLE`, `physical_on_hand_delta = +q`) on `(destination_branch_id, destination_batch_id, destination_portion_id)`.
   - Both postings link to the same `movement_id`, `transfer_line_id`, and `transfer_receipt_id`, and update both `inventory_balances` rows atomically.
4. **Idempotency & retry (`confirm_transfer_receipt`):** `idempotency_records(organisation_id, idempotency_key)` is checked before acquiring locks; duplicate requests with the same `idempotency_key` return the stored prior `transfer_receipts` outcome without writing a new movement or posting pair. Retries after an aborted transaction see zero committed rows and re-run safely; `uq_posting_transfer_receipt_role` (`UNIQUE (organisation_id, transfer_receipt_id, transfer_line_id, posting_role)`) and tenant-scoped event ordinals and receipt idempotency guard against duplicate pairs. Recheck effective permission and payload before returning a prior receipt.
5. **Transfer exception commands.** Take the branch scope guards, batch, balance, portion and transfer workflow locks in §28 order. Recheck current handoff permissions and the PRD §12.8 close-out rules for disabled branches. Require the exact dispatched portion or its verified split descendant with live `IN_TRANSIT` custody attributed to that line. A matching batch or acquisition root alone is insufficient. Split before posting a partial quantity. Require positive q within both the selected live portion and the line's remaining custody (`dispatched − received − returned − lost`). Apply the following evidence and lifecycle checks under the same locks.
   - **Discrepancy.** `TRANSFER_IN_DISCREPANCY` leaves custody unchanged and opens an investigation tied to the exact posting. Reject overlapping open investigations on the same live units. Additional evidence for those units goes on the existing investigation without another opening posting.
   - **Return-to-source.** `TRANSFER_RETURN_OUT` records refusal and reverses direction at zero delta for the exact selected units. Require the live outbound handoff at its current target. Set `RETURN_TO_SOURCE` and the original source as target, clearing the outbound route pointer while preserving audit history. Reject a second reversal of units already on the reverse path. `TRANSFER_RETURN_IN` requires the recorded reversal on the same original line and actual source receipt of those units or verified descendants. Verify `RETURN_TO_SOURCE` and that the live target is the original source. Clear all transit fields and restore `AVAILABLE` with applicable restrictions.
   - **Confirmed loss & partial discrepancy resolution (`P1-05`):** `TRANSFER_LOSS_RECORDED` retires the selected portion to `LOST_IN_TRANSIT` and clears its live transit fields. Every late receipt (`TRANSFER_SOURCE_RETIRE` leg of `TRANSFER_IN`), actual source return (`TRANSFER_RETURN_IN`), or confirmed loss (`TRANSFER_LOSS_RECORDED`) resolving units covered by an open discrepancy must carry `transfer_discrepancy_id` (validated against the covered `opening_posting_id` portion or its verified split descendants under the portion and discrepancy locks in §28 order) and satisfy `Q_unresolved = opened_quantity − Q_received − Q_returned − Q_lost ≥ 0`. Reject sibling portions even on the same line, prevent concurrent receipt-vs-loss double resolution, keep `resolution_status = 'PENDING_DISCREPANCY_RECONCILIATION'` while `Q_unresolved > 0`, and close only when `Q_unresolved = 0`.
   - **Atomicity and replay.** Commit related workflow and evidence links, postings, balance changes, audit and replay result together. Recheck current authority and the canonical payload for the replay key. An authorised exact replay returns the committed result without reposting, and a changed payload under the same key is rejected. Reject already consumed or duplicate live allocations even under a new key. The line must always satisfy `TRANSFER_OUT = TRANSFER_IN + TRANSFER_RETURN_IN + open IN_TRANSIT + LOST_IN_TRANSIT`.
6. **Administrator+ rerouting (`reroute_internal_transfer`).** Apply the PRD §§9.4 and 12.8 disabled-branch close-out exception only to already-dispatched, unresolved outbound units when the source or the selected units’ current destination is disabled. Require current Administrator+ authority and effective `branch.transfer.dispatch_receive` permission on the participating branches under the disabled-branch close-out exception, respect explicit branch denials, and obtain recorded acceptance by an authorised actor at the replacement branch before changing the route. The new branch must be active, same-tenant, and different from the original source and current target. Require a reason and authorised handoff evidence.
   - Resolve the original source, old target and new target before taking distinct branch guards in ascending ID order, followed by batch, balance, portion and workflow locks (§28). Revalidate the branch set, exact line and portion ancestry, direction, expected route event, remaining quantity, permissions and acceptance under lock. If the discovered branch set or route changed, abort without acquiring a new out-of-order guard. Reject received, returned, lost or return-bound units. A request addresses one original line and one live portion, splitting first for a partial reroute. Unselected units retain their routes.
   - Append a typed, immutable `TRANSFER_REROUTED` audit event (§22.1) and set only the selected live portion’s target and route-event pointer. Keep the direction outbound. Commit the event, any split, the updated handoff and the replay result atomically. Rerouting records neither a new dispatch nor a new canonical movement type and changes no quantity, disposition or earlier receipt. An exact authorised retry returns the prior result. A stale or changed request requires re-evaluation under §28, and a changed payload under the same key is rejected.
   - The route pointer starts null on dispatch. Each reroute records the previous pointer, and a split inherits the pointer. Rebuild direction from the ordered dispatch, split, return and terminal postings. Apply reroute audit events after their recorded source-batch posting cursor and before the next posting, following the predecessor chain for the same live portion at an equal cursor. Only the exact rerouted portion and its later split descendants use that new target. Past receipts and creation provenance keep their original event and destination.

---

## 19. Supplier-Return Custody Schema

This subsystem preserves the PRD v0.9 distinction between physical dispatch, supplier/carrier custody (`SUPPLIER_RETURN_IN_TRANSIT`), pending discrepancy (`SUPPLIER_RETURN_PENDING_DISCREPANCY`), confirmed supplier receipt (`RETURNED`), confirmed loss (`LOST_IN_TRANSIT`), and physical branch return (`SUPPLIER_RETURN_REJECTED_RETURN_TO_BRANCH`).

- **Dispatch never implies supplier receipt:** `SUPPLIER_RETURN_DISPATCH` leaves the case `IN_PROGRESS`, re-evaluates live `eval_expiry_condition(...)` (`§12.2`) against `supplier_terms.allows_expired_return` before dispatch, and moves exact `RESERVED` portions to `SUPPLIER_RETURN_IN_TRANSIT`. Physical close-out of already-dispatched custody remains permitted under PRD §19.4.
- **Rejected return never implies branch recovery:** A supplier rejection with known custodian keeps portions in `SUPPLIER_RETURN_IN_TRANSIT` (zero quantity delta) until `SUPPLIER_RETURN_REJECTED_RETURN_TO_BRANCH` records actual physical receipt back at the branch.
- **Case completion guard (`INV-11`):** A `resolution_case` with any supplier-return dispatch can reach `COMPLETED` only when every dispatched line has zero open custody (`SUPPLIER_RETURN_IN_TRANSIT = 0` and `SUPPLIER_RETURN_PENDING_DISCREPANCY = 0`), remaining undispatched `RESERVED` units are released, and `outcome_category` matches the PRD v0.9 §12.5 rules (`RETURNED_TO_SUPPLIER` requires 100% confirmed supplier receipt; `RETURN_REJECTED_AND_RECOVERED`, `RETURN_TRANSIT_LOSS_CONFIRMED`, or `PARTIALLY_RESOLVED` for other final mixes).

### 19.1 `supplier_returns`, `supplier_return_lines`, and `supplier_return_discrepancies`

The dispatch header, line and discrepancy identity fields are non-null, including the discrepancy’s `batch_id`. The line inherits batch and supplier from the return header. Both the discrepancy’s line and portion must match its branch batch. The line FK also preserves the exact supplier return.

| Table | Key Fields | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `supplier_returns` | `id`, `organisation_id`, `branch_id`, `batch_id`, `case_id`, `supplier_id`, `supplier_terms_id`, `ra_number`, `custodian_name`, `custody_status ('DISPATCHED'\|'PARTIALLY_RECONCILED'\|'REJECTED_KNOWN_CUSTODY'\|'RECONCILED')`, `dispatch_movement_id`, `dispatched_by`, `dispatched_at` | `PK, UQ(organisation_id, id), UQ(organisation_id, branch_id, id), UQ(organisation_id, branch_id, batch_id, supplier_id, id)`, `FK(organisation_id, branch_id) → locations`, `FK(organisation_id, branch_id, batch_id, case_id) → resolution_cases(organisation_id, branch_id, batch_id, id)`, `FK(organisation_id, supplier_id) → suppliers`, `FK(organisation_id, supplier_id, supplier_terms_id) → supplier_terms(organisation_id, supplier_id, id)`, `FK(organisation_id, dispatch_movement_id) → inventory_movements` | Dispatch custody header |
| `supplier_return_lines` | `id`, `organisation_id`, `branch_id`, `batch_id`, `supplier_id`, `supplier_return_id`, `portion_id`, `quantity`, `evidence_document_id` | `PK, UQ(organisation_id, id), UQ(organisation_id, branch_id, id), UQ(organisation_id, branch_id, batch_id, supplier_return_id, id), UQ(organisation_id, branch_id, batch_id, supplier_id, id), UQ(organisation_id, branch_id, batch_id, id)`, `FK(organisation_id, branch_id, batch_id, supplier_id, supplier_return_id) → supplier_returns(organisation_id, branch_id, batch_id, supplier_id, id)`, `FK(organisation_id, branch_id, batch_id, portion_id) → inventory_portions(organisation_id, branch_id, batch_id, id)`, `FK(organisation_id, evidence_document_id) → evidence_documents`, `CHECK (quantity > 0)` | Immutable dispatch portion and quantity. Partial outcomes derive from postings on the line and its live descendants. |
| `supplier_return_discrepancies` | `id`, `organisation_id`, `branch_id`, `batch_id`, `supplier_return_id`, `return_line_id`, `portion_id`, `discrepancy_qty`, `discrepancy_type ('SHORTAGE'\|'UNRECEIVED_DAMAGE'\|'UNCERTAIN_CUSTODY')`, `custodian_notes` | `PK`, `FK(organisation_id, branch_id, supplier_return_id) → supplier_returns(organisation_id, branch_id, id)`, `FK(organisation_id, branch_id, batch_id, supplier_return_id, return_line_id) → supplier_return_lines(organisation_id, branch_id, batch_id, supplier_return_id, id)`, `FK(organisation_id, branch_id, batch_id, portion_id) → inventory_portions(organisation_id, branch_id, batch_id, id)`, `CHECK (discrepancy_qty > 0)` | Opened on the exact pending portion. Derive outstanding and distinct close-out outcomes from the ledger on that portion and its split descendants. Resolution actor/time is retained on the relevant events. |

**Discrepancy command boundary.** Lock the dispatch lineage and affected live portions in the existing order. Recheck current authority, matching return, line, supplier and case scope, and a permitted lifecycle state. Open a discrepancy only against the exact unresolved `SUPPLIER_RETURN_IN_TRANSIT` portion on that dispatch line or an evidenced same-batch split descendant. Split a partial quantity first and post the custody movement and discrepancy against the exact selected child atomically. Recompute unresolved quantity after receipts, returns, confirmed losses and existing pending discrepancies. An unrelated split tree, a duplicate pending allocation or a quantity beyond the selected live portion or unresolved line is rejected. Follow-up evidence on already pending stock updates the existing discrepancy history without a second custody allocation. Known-custodian rejection remains a zero-delta outcome under PRD §19.4.

---

## 20. Supplier Claims and Claim Allocation

Supplier claims are **independent** of physical case completion (`INV-11`) and physical return timing. Claim allocations lock exact `inventory_portions` so the same physical units or entitlement can never be claimed twice (`INV-06`).

### 20.1 `supplier_claims`
| Field | Type | Nullable | Default | Constraints | Description |
| :--- | :--- | :---: | :--- | :--- | :--- |
| `id` | `uuid` | No | `gen_random_uuid()` | `PK, UQ(organisation_id, id), UQ(organisation_id, id, batch_id), UQ(organisation_id, branch_id, batch_id, id), UQ(organisation_id, branch_id, batch_id, supplier_id, id)` | Claim ID and composite keys for financial and supplier lineage |
| `organisation_id` | `uuid` | No | — | `FK → organisations(id)` | Tenant scope |
| `branch_id` | `uuid` | No | — | `FK(organisation_id, branch_id) → locations` | Branch scope |
| `batch_id` | `uuid` | No | — | `FK(organisation_id, branch_id, batch_id) → product_batches` | Target batch |
| `resolution_case_id` | `uuid` | Yes | `NULL` | `FK(organisation_id, branch_id, batch_id, resolution_case_id) → resolution_cases(organisation_id, branch_id, batch_id, id)` | Optional same-branch, same-batch case. A missing case is permitted. A supplied ID must match the full scope. |
| `supplier_id` | `uuid` | No | — | `FK(organisation_id, supplier_id) → suppliers` | Supplier |
| `supplier_terms_id` | `uuid` | No | — | `FK(organisation_id, supplier_id, supplier_terms_id) → supplier_terms(organisation_id, supplier_id, id)` | Verified terms snapshot for this supplier |
| `claim_number` | `text` | No | — | `UQ(organisation_id, claim_number)` | Human-readable claim reference |
| `status` | `text` | No | `'CLAIM_PREPARED'` | `CHECK (IN ('ELIGIBLE_IDENTIFIED','CLAIM_PREPARED','CLAIM_SUBMITTED','CLAIM_ACKNOWLEDGED','CLAIM_APPROVED','CLAIM_PARTIALLY_APPROVED','CLAIM_REJECTED','CREDIT_PENDING','PARTIALLY_RECOVERED','FULLY_RECOVERED','CLOSED_PARTIAL','DISPUTED','AMENDED','ABANDONED'))` | Aggregate claim lifecycle (PRD §13.2) |
| `claimed_quantity` | `integer` | No | — | `CHECK (claimed_quantity > 0)` | Sum of active allocated portions |
| `total_value_submitted` | `numeric(18,4)` | No | — | `CHECK (total_value_submitted >= 0)` | `Σ (portion.qty × portion.purchase_cost_per_unit)` |
| `expected_credit_amount` | `numeric(18,4)` | Yes | `NULL` | — | Calculated from terms (advisory only) |
| `supplier_approved_quantity` | `integer` | Yes | `NULL` | `CHECK (supplier_approved_quantity IS NULL OR supplier_approved_quantity >= 0)` | Recorded by Finance/Admin+ only |
| `supplier_approved_amount` | `numeric(18,4)` | Yes | `NULL` | `CHECK (supplier_approved_amount IS NULL OR supplier_approved_amount >= 0)` | Recorded by Finance/Admin+ only |
| `version` | `integer` | No | `1` | — | Claim amendment/optimistic version |
| `prepared_by` | `uuid` | No | — | `FK(organisation_id, prepared_by) → organisation_memberships(organisation_id, user_id)` | Preparer (SoD: cannot record outcome) |
| `submitted_at` | `timestamptz` | Yes | `NULL` | — | Submission timestamp |

### 20.2 `supplier_claim_allocations` & `supplier_claim_events` (`P1-02`)
- **`supplier_claim_allocations`**: `(id, organisation_id, branch_id, batch_id, supplier_id, claim_id, claim_version, portion_id, supplier_return_line_id, quantity, allocation_status ('ACTIVE'|'CONSUMED'|'RELEASED'|'SPLIT'), parent_allocation_id, split_event_id, superseded_by_split_event_id, release_reason, released_by, released_at)` — `UQ(organisation_id, id)`, `FK(organisation_id, branch_id, batch_id, supplier_id, claim_id) → supplier_claims(organisation_id, branch_id, batch_id, supplier_id, id)`, `FK(organisation_id, branch_id, batch_id, portion_id) → inventory_portions`, `FK(organisation_id, branch_id, batch_id, supplier_id, supplier_return_line_id) → supplier_return_lines(organisation_id, branch_id, batch_id, supplier_id, id)`. All identity components except the optional dispatch line and split references are non-null. A supplied line is bound to the exact supplier and batch. The command verifies its dispatch ancestry. Use tenant-scoped FKs for parent allocation and creation/superseding split events. `SPLIT` requires a superseding split event and non-releasing child holds matching the original claim and quantity. Use partial unique index **`uq_claim_active_portion`: `UNIQUE (portion_id) WHERE allocation_status IN ('ACTIVE', 'CONSUMED')`**.
  - **`ACTIVE`:** Holds claim entitlement while claim is prepared, submitted, acknowledged, approved, or disputed; blocks any other claim on `portion_id`.
  - **`CONSUMED`:** Set upon `SUPPLIER_RETURN_RECEIPT_CONFIRMED` (`RETURNED`); permanently blocks any *new* claim on `portion_id` while permitting amendments, disputes, and settlements on the *same* `claim_id`.
  - **`RELEASED`:** Before dispatch, apply PRD §13.4 to finally rejected, abandoned or removed unapproved/unrecovered portions. After dispatch keep the hold until actual branch receipt **and** final qualifying close-out with zero effective approval and zero net confirmed recovery. An accepted or lost portion cannot be allocated to a new claim. Preserve the historical claim association and all release evidence.
  - **`SPLIT`:** Technical supersession of an active parent, with no entitlement release. Children retain the original claim/version and exact quantity attribution. Do not split retired or consumed identities to create reusable units.
- **`supplier_claim_events`**: `(id, organisation_id, claim_id, claim_version, event_type, actor_id, previous_status, new_status, notes, evidence_document_id, occurred_at)` — `FK(organisation_id, claim_id) → supplier_claims`, `FK(organisation_id, evidence_document_id) → evidence_documents`; append-only.

**Related identity checks.** Assessment factors, options and case tasks inherit branch and batch from their single scoped parent. They do not accept a separate scope from the caller. Optional claim-case and batch-import FKs use default null matching only on the optional reference: tenant, branch and batch columns remain non-null wherever present. Transfer origin and parent portion references intentionally preserve cross-branch ancestry within a tenant. Their exact transfer receipt and source/destination posting keys are enforced in §§11.2 and 18. A transfer origin must not be forced into the receiving branch by a local-origin FK.

---

## 21. Financial Reconciliation Schema (`P0-02`, `P1-08`)

Every monetary column uses `numeric(18,4)` (exact decimal, never floating point) in the organisation's `currency_code`. **Submitted ≠ Approved ≠ Applied ≠ Cash Settled.**

### 21.1 Authoritative Events vs. Derived Projections (`P1-08`)

No client or ordinary application route may directly mutate derived financial projections. Projections update **only** inside the restricted financial command transactions:

| Entity | Authority Role | Derived Projection / Fields | Permitted Write Command | Concurrency Lock |
| :--- | :--- | :--- | :--- | :--- |
| `credit_notes` | Authoritative issuance event | `amount_applied`, `amount_cash_settled`, `derived_status`, `is_voided` | `record_credit_note`, `confirm_financial_settlement`, `record_financial_reversal` | Canonical order in §28 |
| `financial_settlements` | **Authoritative immutable event** | `net_settlement_amount` (via `financial_reversals`) | `confirm_financial_settlement` (append-only) | Canonical order in §28 |
| `write_offs` | **Authoritative immutable event** | `net_written_off_amount` (via `recovery_allocations`) | `record_write_off` (append-only) | Canonical order in §28 |
| `recovery_allocations` | **Authoritative immutable event** | Linked net write-off reduction | `allocate_recovery_to_write_off` (append-only) | Canonical order in §28 |
| `financial_reversals` | **Authoritative compensating event** | Updates `credit_notes` projections; never mutates original rows | `record_financial_reversal` (append-only) | Canonical order in §28 |

### 21.2 `credit_notes`
| Field | Type | Nullable | Default | Constraints | Description |
| :--- | :--- | :---: | :--- | :--- | :--- |
| `id` | `uuid` | No | `gen_random_uuid()` | `PK, UQ(organisation_id, id), UQ(organisation_id, claim_id, id)` | Credit note ID |
| `organisation_id` | `uuid` | No | — | `FK → organisations(id)` | Tenant scope |
| `claim_id` | `uuid` | No | — | `FK(organisation_id, claim_id) → supplier_claims` | Parent claim |
| `credit_note_number` | `text` | No | — | `UQ(organisation_id, claim_id, credit_note_number)` | Supplier credit note reference |
| `issue_date` | `date` | No | — | — | Date issued by supplier |
| `currency_code` | `text` | No | — | `CHECK (length(currency_code) = 3)` | Must match `organisations.currency_code` |
| `credit_note_value` | `numeric(18,4)` | No | — | `CHECK (credit_note_value > 0)` | Face value (not recovery by itself) |
| `amount_applied` | `numeric(18,4)` | No | `0` | `CHECK (amount_applied >= 0)` | Derived projection from `CREDIT_APPLIED` settlements minus reversals |
| `amount_cash_settled` | `numeric(18,4)` | No | `0` | `CHECK (amount_cash_settled >= 0)` | Derived projection from `AGAINST_CREDIT_NOTE` cash settlements minus reversals |
| `is_voided` | `boolean` | No | `false` | `CHECK (NOT is_voided OR (amount_applied + amount_cash_settled = 0))` | Voiding blocked unless net recovery = 0 |
| `derived_status` | `text` | No | `'ISSUED'` | `CHECK (IN ('ISSUED','PARTIALLY_RECOVERED','FULLY_RECOVERED','VOIDED'))` | Derived from net `amount_applied + amount_cash_settled` vs `credit_note_value` |
| `evidence_document_id` | `uuid` | Yes | `NULL` | `FK(organisation_id, evidence_document_id) → evidence_documents` | Credit note document |
| `created_by` | `uuid` | No | — | `FK(organisation_id, created_by) → organisation_memberships(organisation_id, user_id)` | Finance/Admin+ recorder |
| `created_at` | `timestamptz` | No | `now()` | — | Creation timestamp |

*(Constraint: `CHECK (amount_applied + amount_cash_settled <= credit_note_value)` prevents double-counting payables offset and cash refund.)*

### 21.3 `financial_settlements`, `write_offs`, `recovery_allocations`, and `financial_reversals`
| Table | Key Fields | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `financial_settlements` | `id`, `organisation_id`, `claim_id`, `settlement_type ('CREDIT_APPLIED'\|'CASH_SETTLED')`, `settlement_scope ('AGAINST_CREDIT_NOTE'\|'DIRECT_CLAIM')`, `credit_note_id`, `amount` (`numeric(18,4) > 0`), `currency_code`, `settlement_date`, `external_reference`, `evidence_document_id`, `recorded_by`, `confirmed_by`, `command_id` | `PK, UQ(organisation_id, id), UQ(organisation_id, claim_id, id)`, `FK(organisation_id, claim_id) → supplier_claims`, `FK(organisation_id, claim_id, credit_note_id) → credit_notes`, `FK(organisation_id, evidence_document_id) → evidence_documents`, `CHECK ((settlement_scope = 'AGAINST_CREDIT_NOTE' AND credit_note_id IS NOT NULL) OR (settlement_scope = 'DIRECT_CLAIM' AND settlement_type = 'CASH_SETTLED' AND credit_note_id IS NULL))`, `UQ(organisation_id, command_id)` | Immutable confirmed recovery events |
| `write_offs` | `id`, `organisation_id`, `branch_id`, `batch_id`, optional `claim_id`, `quantity_in_scope`, `written_off_amount`, currency, reason, evidence, recorder and time | PK and UQs `(organisation_id, id)`, `(organisation_id, id, batch_id)` for typed reversals and `(organisation_id, branch_id, batch_id, id)` for portion links. Composite FK to branch batch and optional same-branch/batch claim. Require positive total amount and quantity. | Immutable Finance event. Its exact quantity and value are recorded in `write_off_portions`. A claimless event remains valid history. |
| `recovery_allocations` | `id`, `organisation_id`, `branch_id`, `batch_id`, `claim_id`, `write_off_id`, `settlement_id`, `write_off_claim_attribution_id`, `settlement_portion_id`, exact `portion_id`, `allocation_instruction_id`, `instruction_evidence_id`, `allocated_amount`, currency, actor and time | PK and UQs `(organisation_id, id)`, `(organisation_id, id, claim_id, batch_id, write_off_id)`. All lineage fields are non-null. `FK(organisation_id, branch_id, instruction_evidence_id)` references the scoped evidence. Composite FK `(organisation_id, branch_id, batch_id, claim_id, write_off_id, portion_id, write_off_claim_attribution_id)` to the write-off attribution key and `(organisation_id, branch_id, batch_id, claim_id, settlement_id, portion_id, settlement_portion_id)` to the settlement portion key. Check positive amount. | Immutable allocation of confirmed recovery to exactly one evidenced write-off portion and settlement portion. Derive quantity from the identical exact portion. |

#### Exact write-off and recovery attribution (PRD §21.3)

All linkage, quantity and monetary attribution fields below are non-null. Identity is tenant, branch, batch and exact immutable portion. Monetary amounts use the existing exact decimal convention. Matching a claim and batch alone cannot establish quantity lineage.

| Table | Keys and evidence | Validation at the restricted command boundary |
| --- | --- | --- |
| `write_off_portions` | UUID PK. UQ `(organisation_id, branch_id, batch_id, write_off_id, id)` and UQ `(organisation_id, write_off_id, portion_id)`. Scoped FKs to the write-off and exact inventory portion. Record exact quantity, cost basis, attributable prior recovery, written-off amount, and supporting movement/evidence where applicable. Check positive exact quantity, nonnegative cost and prior recovery, and nonnegative computed written-off amount. | Write-off and its portion rows commit together. Each row covers an entire immutable portion ID and its quantity. Reject overlapping parent/descendant coverage within the write-off. The header equals the summed quantities and net written-off amounts. Unknown cost cannot substantiate a cost-based amount. |
| `write_off_claim_attributions` | UUID PK. UQ `(organisation_id, branch_id, batch_id, claim_id, write_off_id, portion_id, id)`. FK `(organisation_id, branch_id, batch_id, write_off_id, write_off_portion_id)` to the named written-off portion row. Also use scoped FKs to the exact inventory portion, claim and historical claim allocation. Record positive attributed amount, source evidence, Finance decision, reason and time. | A separate Finance action evidences a claim against the exact written-off quantity. Bind the original header claim when present. A claimless write-off acquires this link only through an authorised, auditable decision with evidence. Do not edit the original event. Reject mismatched source portions, competing or overlapping links for the written-off units, and amounts beyond the underlying written-off portion. |
| `settlement_portions` | UUID PK. UQ `(organisation_id, branch_id, batch_id, claim_id, settlement_id, portion_id, id)` for the allocation FK and UQ `(organisation_id, claim_id, settlement_id, id)` for reversal attribution. FK to the confirmed settlement's tenant/claim/ID, exact branch batch portion, claim and historical claim allocation. Record positive recoverable amount attributable to these exact units and evidence. | Only confirmed recovery can back an attribution. Reject overlapping parent/descendant attribution within one settlement. A new attribution cannot exceed the confirmed settlement’s remaining net unattributed amount. If confirmed cash or credit cannot be attributed to exact units, keep it as claim recovery without an allocation to a write-off. |

Give `supplier_claim_allocations` a unique `(organisation_id, branch_id, batch_id, claim_id, id)` key. Both attribution tables reference it using that full scope. Each command proves that the selected exact portion is the recorded portion or a same-branch/same-batch descendant with evidence tracing it to the original allocation. For a write-off link also prove containment in its recorded write-off portion. Compare immutable split lineage and exclude restored, returned or transferred identities if that would change the attributable quantity or branch context. The amount attributed to any narrower descendant needs documented Finance evidence. Do not infer a pro-rata split or rewrite either historical source. If the two sides cannot evidence the same exact portion identity, reject recovery allocation with `WRITE_OFF_LINEAGE_MISMATCH`.

**Allocation limits and audit.** Under §28 locks the command requires the two attribution FKs, equal claim and exact portion, matching single currency and available net capacity. The matching claim ID fixes the supplier on both attribution FKs. Recheck the applicable supplier return and original allocation provenance before authorising either source attribution. A request selects the entire existing exact portion, addressed by its ID and quantity. If an amount relates to fewer units, require matching documented attribution to an existing exact descendant. Reject quantity outside either source or greater than the shared portion's immutable quantity. The same units may receive several partial payments. Multiple monetary offsets for one portion do not create additional recovered units. For quantity reporting, count distinct disjoint attributable units, never the sum of allocation-row quantities for repeat partial payments.

Each allocation carries a stable `allocation_instruction_id` with `UQ(organisation_id, allocation_instruction_id)`, referencing an authorised posting instruction in the scoped immutable evidence identified by `instruction_evidence_id`. The command verifies that the evidence is bound to the matching claim and authorisation and that the ID corresponds to the approved instruction. Bind the instruction to the two attribution IDs, exact portion, currency and requested amount. Replays return the authorised original result with zero new postings, and a changed instruction payload is a conflict. A new idempotency key cannot reuse an existing instruction. Distinct evidenced instructions support legitimate partial payments. Reject an unexplained new instruction for previously posted evidence. Cap the sum of net allocations independently by the write-off event, confirmed settlement, write-off attribution and settlement portion. Also cap attributed totals at the original write-off portion or confirmed settlement, so partitioning cannot grow the amount available. A settlement can fund several write-offs only to the extent the exact attribution and all caps still allow it. Link both attribution records and their evidence in the audit event. If no claim attribution exists, stop before posting any offset and preserve the claimless write-off. Outstanding unmatched recovery remains normal claim recovery.

**Worked check.** A write-off of 100 for portion A and a confirmed recovery of 80 against portion B can share a batch and claim. A proposed offset of 30 still fails because A and B are different portions. In a separate example, if authorised settlement evidence ties 50 of confirmed recovery to A, an offset of 30 against A is permitted subject to the remaining event and attribution caps. A further offset of 25 against the same 50 attribution is rejected unless sufficient capacity was restored by an evidenced compensating reversal.

#### `financial_reversals` (typed, lineage-aware compensation)
| Field | Type | Nullable | Default | Constraints | Description |
| :--- | :--- | :---: | :--- | :--- | :--- |
| `id` | `uuid` | No | `gen_random_uuid()` | `PK, UQ(organisation_id, id)` | Reversal event ID |
| `organisation_id` | `uuid` | No | — | `FK → organisations(id)` | Tenant scope |
| `credit_note_id` | `uuid` | Yes | `NULL` | `FK(organisation_id, claim_id, credit_note_id) → credit_notes(organisation_id, claim_id, id)` | Set iff reversing/voiding a credit note |
| `settlement_id` | `uuid` | Yes | `NULL` | `FK(organisation_id, claim_id, settlement_id) → financial_settlements(organisation_id, claim_id, id)` | Set iff reversing a settlement (`CREDIT_APPLIED` / `CASH_SETTLED`) |
| `settlement_portion_id` | `uuid` | Yes | `NULL` | Composite FK `(organisation_id, claim_id, settlement_id, settlement_portion_id)` to `settlement_portions` | Required when a settlement reversal reduces attributed recovery. Null is allowed only for reversal of the settlement's unattributed amount or a non-settlement target. |
| `recovery_allocation_id` | `uuid` | Yes | `NULL` | `FK(organisation_id, recovery_allocation_id, claim_id, batch_id, write_off_id) → recovery_allocations(organisation_id, id, claim_id, batch_id, write_off_id)` | Set iff reversing a recovery-to-write-off allocation; binds exact `(claim_id, batch_id, write_off_id)` |
| `claim_id` | `uuid` | No | — | `FK(organisation_id, claim_id) → supplier_claims` | Mandatory claim lineage |
| `batch_id` | `uuid` | Yes | `NULL` | `FK(organisation_id, batch_id) → product_batches` | `NOT NULL` iff `recovery_allocation_id IS NOT NULL` (prevents `MATCH SIMPLE` FK bypass) |
| `write_off_id` | `uuid` | Yes | `NULL` | `FK(organisation_id, write_off_id, batch_id) → write_offs(organisation_id, id, batch_id)` | `NOT NULL` iff `recovery_allocation_id IS NOT NULL` |
| `original_amount` | `numeric(18,4)` | No | — | `CHECK (original_amount > 0)` | Derived exclusively from authoritative target event by `record_financial_reversal` (never caller-supplied) |
| `previously_reversed_amount` | `numeric(18,4)` | No | — | `CHECK (previously_reversed_amount >= 0)` | Snapshot of prior reversals computed under `FOR UPDATE` lock |
| `reversed_amount` | `numeric(18,4)` | No | — | `CHECK (reversed_amount > 0)` | Compensating reversal amount |
| `remaining_reversible_after` | `numeric(18,4)` | No | — | `GENERATED ALWAYS AS (original_amount - previously_reversed_amount - reversed_amount) STORED, CHECK (remaining_reversible_after >= 0)` | **Row-level** arithmetic check only; aggregate cumulative cap is enforced transactionally by `record_financial_reversal` (`P1-04`) |
| `currency_code` | `text` | No | — | `CHECK (length(currency_code) = 3)` | Derived from target event & `organisations.currency_code` (never caller-supplied) |
| `reason` | `text` | No | — | `CHECK (length(trim(reason)) > 0)` | Mandatory Finance reversal reason |
| `evidence_document_id` | `uuid` | Yes | `NULL` | `FK(organisation_id, evidence_document_id) → evidence_documents` | Supporting reversal evidence |
| `idempotency_key` | `text` | No | — | `UQ(organisation_id, idempotency_key)` | Prevents duplicate reversal execution |
| `approved_by` | `uuid` | No | — | `FK(organisation_id, approved_by) → organisation_memberships(organisation_id, user_id)` | Authorised Finance/Admin+ actor |
| `occurred_at` | `timestamptz` | No | `now()` | — | Reversal timestamp |

*(Non-bypassable target & nullability checks: `CHECK (num_nonnulls(credit_note_id, settlement_id, recovery_allocation_id) = 1)` AND `CHECK ((recovery_allocation_id IS NULL AND batch_id IS NULL AND write_off_id IS NULL) OR (recovery_allocation_id IS NOT NULL AND batch_id IS NOT NULL AND write_off_id IS NOT NULL))`. Because every column in each active composite FK is guaranteed `NOT NULL` when that target is selected, PostgreSQL `MATCH SIMPLE` cannot skip target lineage validation. A separate row check requires a non-null `settlement_id` whenever `settlement_portion_id` is supplied. The command bounds an unattributed reversal by the unattributed net amount and every attributed reversal by its exact settlement portion.)*

**Reversal Execution, Aggregate Cap Enforcement & Dependent Projection Rules (`P0-02`, `P1-04`):**
1. **Immutable originals:** `credit_notes`, `financial_settlements`, and `recovery_allocations` are never deleted or overwritten; reversals append `financial_reversals` rows only.
2. **Row-level checks vs. transactional aggregate cap (`P1-04`):** The `GENERATED` column `remaining_reversible_after >= 0` validates only the single row's arithmetic; it does **not** by itself aggregate prior rows. The **aggregate cumulative reversal cap** (`Σ reversed_amount ≤ authoritative_target_amount`) is enforced exclusively by `record_financial_reversal` (direct `INSERT`/`UPDATE`/`DELETE` on `financial_reversals` is denied to all callers via RLS and grants):
   - Resolves the target and its dependency IDs without taking a target lock, then acquires all required locks in §28 order, including applicable source attribution rows. Revalidates the target and dependencies under those locks before computing any net or aggregate cap.
   - Reads `original_amount` and `currency_code` directly from the locked target row (ignoring any caller-supplied amount/currency).
   - Computes `previously_reversed_amount = COALESCE(SUM(reversed_amount), 0)` across existing `financial_reversals` for that target and rejects if `previously_reversed_amount + reversed_amount > original_amount`.
3. **Event-specific semantics & dependent allocation/write-off effects:**
   - **Reversing a `recovery_allocation`:** Reduces the net allocated offset against `write_off_id` (restoring `write_off`'s remaining recoverable balance by `reversed_amount`) and frees the same capacity on the original write-off attribution, settlement event and original settlement portion. A reversal inherits exact lineage from its target. It cannot reassign money to another portion.
   - **Reversing a `financial_settlement`:** Blocked (`RECOVERY_ALLOCATION_DEPENDENCY`) if `(net_settlement_amount - reversed_amount) < Σ net_recovery_allocations(settlement_id)` — apply the same dependency check on the exact settlement portion, or on the unattributed remainder if no portion is targeted. Dependent `recovery_allocations` must be reversed first (or in the same atomic command) so no `recovery_allocation` is ever backed by non-existent settlement value. Also atomically reduces `credit_notes.amount_applied` or `amount_cash_settled` and recomputes `credit_notes.derived_status` and `supplier_claims` recovery totals.
   - **Reversing (voiding) a `credit_note`:** Requires full `credit_note_value` reversal (`reversed_amount = credit_note_value`, `previously_reversed_amount = 0`) and is blocked unless net `amount_applied + amount_cash_settled = 0` (all linked settlements must be reversed first); sets `credit_notes.is_voided = true` and `derived_status = 'VOIDED'`.
4. **Audit:** Every reversal writes an `audit_logs` record capturing `organisation_id`, target type/ID, `reversed_amount`, `remaining_reversible_after`, `idempotency_key`, and `approved_by`.

---

## 22. Audit and Event History

### 22.1 `audit_logs`
| Field | Type | Nullable | Default | Constraints | Description |
| :--- | :--- | :---: | :--- | :--- | :--- |
| `id` | `uuid` | No | `gen_random_uuid()` | `PK, UQ(organisation_id, id)` | Audit event ID and tenant-bound routing evidence target |
| `organisation_id` | `uuid` | Yes | `NULL` | `FK → organisations(id)` | Null only for global Auth events |
| `branch_id` | `uuid` | Yes | `NULL` | `FK(organisation_id, branch_id) → locations` | Branch context if applicable |
| `event_category` | `text` | No | — | — | PRD §14.1 category (`AUTH`, `IMPORT`, `LEDGER`, `CLAIM`, `FINANCE`, `SECURITY`, etc.) |
| `event_type` | `text` | No | — | — | Granular event name (never generic `credit settled`) |
| `event_source` | `text` | No | `'APPLICATION'` | `CHECK (IN ('APPLICATION', 'AUTH_PROVIDER', 'SECURITY_DENIAL'))` | Distinguishes app vs. Auth vs. failure/denial path |
| `actor_id` | `uuid` | Yes | `NULL` | `FK → profiles(id)` | Verified subject ID |
| `actor_name_snapshot` | `text` | Yes | `NULL` | — | Actor name at time of event |
| `entity_type` | `text` | No | — | — | Affected table/entity name |
| `entity_id` | `uuid` | Yes | `NULL` | — | Affected record ID |
| `previous_state_json` | `jsonb` | Yes | `NULL` | — | Redacted before-state (never secrets or patient data) |
| `new_state_json` | `jsonb` | Yes | `NULL` | — | Redacted after-state |
| `reason` | `text` | Yes | `NULL` | — | Mandatory for overrides, rejections, voids, write-offs |
| `correlation_id` | `uuid` | No | — | — | Request/command correlation ID |
| `idempotency_key` | `text` | Yes | `NULL` | — | Command idempotency key if applicable |
| `occurred_at` | `timestamptz` | No | `now()` | — | Server UTC timestamp |

- **Append-only enforcement:** No `UPDATE` or `DELETE` privileges granted to any application role; RLS denies mutations. Security denials and rolled-back failures are written via a separate secured denial-logging path so rolled-back business transactions never erase denial evidence.
- **Transfer routing evidence:** The restricted reroute command writes `TRANSFER_REROUTED` as an audit event, with tenant, authenticated actor, server time, reason and replay key. Its validated payload records the original transfer, line and source batch, exact live portion and quantity, source branch, prior and new targets, predecessor route-event ID, source-batch posting cursor (after any split), and receiving-branch acceptance evidence. Validate any referenced evidence in its authorised scope. No ordinary caller can write routing evidence. Audit reads follow current audit authorisation and redact unauthorised branch and evidence details.
- **Global exception note (`P1-05`):** `audit_logs.organisation_id` is nullable only for pre-tenant/global Auth events (`event_source = 'AUTH_PROVIDER'`), and `audit_logs.actor_id` references `profiles(id)` directly so global Auth events and post-removal historical attribution remain valid. All tenant-scoped audit queries filter by `organisation_id IS NOT NULL` under RLS.

---

## 23. Notifications and Realtime Support

### 23.1 `notifications`
| Field | Type | Nullable | Default | Constraints | Description |
| :--- | :--- | :---: | :--- | :--- | :--- |
| `id` | `uuid` | No | `gen_random_uuid()` | `PK` | Notification ID |
| `organisation_id` | `uuid` | No | — | `FK → organisations(id)` | Tenant scope |
| `branch_id` | `uuid` | Yes | `NULL` | `FK(organisation_id, branch_id) → locations` | Optional branch scope |
| `recipient_user_id` | `uuid` | No | — | `FK(organisation_id, recipient_user_id) → organisation_memberships(organisation_id, user_id)` | Target org member (checked against live membership) |
| `notification_type` | `text` | No | — | — | Trigger type per PRD §23.2 |
| `entity_type` | `text` | No | — | — | Related entity |
| `entity_id` | `uuid` | No | — | — | Related record ID |
| `dedupe_key` | `text` | No | — | `UQ(organisation_id, recipient_user_id, dedupe_key)` | Prevents duplicate notices on retries |
| `is_read` | `boolean` | No | `false` | — | Read state |
| `read_at` | `timestamptz` | Yes | `NULL` | — | When marked read |
| `created_at` | `timestamptz` | No | `now()` | — | Creation timestamp |

*(Supabase Realtime sends minimal private invalidation signals only; durable `notifications` rows remain the source of truth.)*

---

## 24. Evidence and File Metadata

### 24.1 `evidence_documents`
| Field | Type | Nullable | Default | Constraints | Description |
| :--- | :--- | :---: | :--- | :--- | :--- |
| `id` | `uuid` | No | `gen_random_uuid()` | `PK, UQ(organisation_id, id), UQ(organisation_id, branch_id, id)` | Evidence ID, including a branch-scoped key for financial instructions |
| `organisation_id` | `uuid` | No | — | `FK → organisations(id)` | Tenant scope |
| `branch_id` | `uuid` | Yes | `NULL` | `FK(organisation_id, branch_id) → locations` | Optional branch scope |
| `related_entity_type` | `text` | No | — | — | `IMPORT`, `CASE`, `TRANSFER`, `SUPPLIER_RETURN`, `CLAIM`, `CREDIT_NOTE`, `SUPPLIER_TERMS` |
| `related_entity_id` | `uuid` | No | — | — | Owning entity ID |
| `storage_bucket` | `text` | No | — | — | Private Supabase Storage bucket |
| `object_path` | `text` | No | — | `UQ(storage_bucket, object_path)` | Unguessable versioned object path |
| `original_filename` | `text` | No | — | — | Original filename |
| `mime_type` | `text` | No | — | — | Allowlisted MIME type |
| `file_size_bytes` | `bigint` | No | — | `CHECK (file_size_bytes > 0)` | Verified byte size |
| `sha256_checksum` | `text` | No | — | — | Verified SHA-256 of stored bytes |
| `incident_status` | `text` | No | `'ACTIVE'` | `CHECK (IN ('ACTIVE', 'QUARANTINED_PII', 'DELETED_INCIDENT'))` | Supports PRD §25.2 accidental patient-data incident removal |
| `uploaded_by` | `uuid` | No | — | `FK(organisation_id, uploaded_by) → organisation_memberships(organisation_id, user_id)` | Uploader |
| `uploaded_at` | `timestamptz` | No | `now()` | — | Upload timestamp |

*(File bytes live in private Supabase Storage, never in PostgreSQL. Public URLs are never stored or used.)*

### 24.2 `idempotency_records` (`P1-02`, `P1-03`)
| Field | Type | Nullable | Default | Constraints | Description |
| :--- | :--- | :---: | :--- | :--- | :--- |
| `id` | `uuid` | No | `gen_random_uuid()` | `PK, UQ(organisation_id, id)` | Idempotency record ID |
| `organisation_id` | `uuid` | No | — | `FK → organisations(id)` | Tenant scope |
| `command_name` | `text` | No | — | `CHECK (length(trim(command_name)) > 0)` | Canonical command identifier (prevents cross-command key reuse) |
| `idempotency_key` | `text` | No | — | `CHECK (length(trim(idempotency_key)) > 0), UQ(organisation_id, idempotency_key)` | Mandatory tenant-scoped unique command key |
| `payload_hash` | `text` | No | — | — | Canonical SHA-256 hash of `(command_name, normalised_arguments)` |
| `actor_id` | `uuid` | No | — | `FK(organisation_id, actor_id) → organisation_memberships(organisation_id, user_id)` | Original requesting actor bound to ordinary replay |
| `status` | `text` | No | `'ACQUIRED'` | `CHECK (IN ('ACQUIRED', 'FINALIZED'))` | Transaction-local acquisition state → single pre-commit finalisation |
| `result_json` | `jsonb` | Yes | `NULL` | `CHECK ((status = 'ACQUIRED' AND result_json IS NULL) OR (status = 'FINALIZED' AND result_json IS NOT NULL))` | Null during in-transaction acquisition; non-null once finalized before commit |
| `recorded_at` | `timestamptz` | No | `now()` | — | Transaction-start timestamp recorded by PostgreSQL `now()` (not claimed as the exact commit instant) |

*(Lifecycle & retention rules: (1) A `DEFERRABLE INITIALLY DEFERRED` commit-time constraint trigger rejects any transaction attempting to commit with `status = 'ACQUIRED'` — no unfinished claim can ever be committed. (2) Exactly one pre-commit `UPDATE` inside the owning restricted command transitions `status` from `'ACQUIRED'` to `'FINALIZED'` with `result_json`; a `BEFORE UPDATE OR DELETE` trigger blocks any second finalisation, any mutation of a `'FINALIZED'` row, and any deletion. (3) No `expires_at` / TTL purge for successful inventory or financial commands: `idempotency_records` for ledger, import, transfer, supplier-return, claim, and financial commands are retained permanently so old successful commands can never re-execute.)*

---

## 25. Constraints and Indexes

| Table | Key Constraints & Indexes | Mechanism Enforcing Concurrency / Invariant |
| :--- | :--- | :--- |
| `organisation_memberships` | `PK(id)`, `UQ(organisation_id, user_id)`, `idx_org_members_user(user_id, status)` | DB unique + transactional check for sole `OWNER` |
| `locations` | `PK(id)`, `UQ(organisation_id, id)`, `UQ(organisation_id, code)` | Composite FK target for all branch-scoped tables |
| `product_batches` | `PK(id)`, `UQ(organisation_id, branch_id, id)`, `uq_product_batches_canonical(organisation_id, branch_id, product_id, normalised_batch_number, expiry_precision, normalised_expiry_key)`, `idx_batches_org_branch_expiry(organisation_id, branch_id, interpreted_expiry_date)` | Composite FK prevents cross-org batch links; canonical uniqueness prevents duplicates (`P1-01`) |
| `inventory_portions` | `PK(id)`, `UQ(organisation_id, id)`, `UQ(organisation_id, branch_id, id)`, `UQ(organisation_id, branch_id, batch_id, id)`, `idx_portions_batch_custody(organisation_id, batch_id, custody_state)` | Row-level `FOR UPDATE` lock + branch/batch-scoped FKs + `RETIRED` immutability (`P1-02`, `P1-07`) |
| `inventory_movements` | `PK(id)`, `UQ(organisation_id, id)`, `UQ(organisation_id, command_id, event_no)` | Organisation-scoped business and split events. Idempotency record guards whole command. |
| `inventory_movement_postings` | `PK(id)`, `UQ(organisation_id, movement_id, sequence_no)`, `UQ(organisation_id, branch_id, batch_id, batch_posting_seq)`, `uq_posting_transfer_receipt_role` | Deterministic batch order, exact row delta checks, deferred split/receipt completeness, and source transfer-line and loss-evidence FKs (§11.2) |
| `internal_transfers`, `internal_transfer_lines`, `transfer_receipts`, `transfer_discrepancies` | Exact source-case, header, line and consumed-portion composite FKs in §18, plus the immutable investigation opening-posting FK. Destination branch, batch and portion keys retained. | Enforce source scope and investigation identity. Commands check dispatch and investigation ancestry and remaining custody. |
| `supplier_returns`, `supplier_return_lines`, `supplier_return_discrepancies` | Exact line UQ on tenant, branch, batch, return and line ID, plus line and portion composite FKs in §19.1. | Prevent wrong return, branch or batch. Command checks pending custody and split ancestry. |
| `signed_export_issuer_keys` | `UQ(organisation_id, issuer_id, id)` | Verification evidence pins a key to its issuer. |
| `reservation_allocations` | `PK(id)`, `UQ(portion_id) WHERE status = 'ACTIVE'`, `idx_res_case(organisation_id, case_id)` | **Partial unique index + `FOR UPDATE` portion lock** (`INV-02`) |
| `supplier_claim_allocations` | `PK(id)`, `UQ(portion_id) WHERE allocation_status IN ('ACTIVE', 'CONSUMED')`, `idx_claim_alloc_batch(organisation_id, batch_id)` | **Partial unique index + `FOR UPDATE` portion lock** (`INV-06`, `P1-02`) |
| `inventory_imports` | `PK(id)`, `UQ(organisation_id, id)`, `UQ(organisation_id, idempotency_key)`, `idx_imports_hashes(organisation_id, file_content_hash, canonical_adjustment_hash)` | Unique `idempotency_key` + `SNAPSHOT` non-null provenance `CHECK` + exact-import evidence FK (`INV-08`, `P1-01`) |
| `import_verification_evidence` | `PK(id)`, `UQ(organisation_id, id)`, `UQ(organisation_id, import_id)`, `UQ(organisation_id, id, import_id)` | Immutable cryptographic provenance bound to `file_content_hash` (`P0-03`, `P1-01`) |
| `inventory_import_previews`, `inventory_import_preview_items`, `import_reconciliation_records` | Full scoped version and item keys, exact-import FK and unique decision per item (§14) | Sealed report and decision binding. Confirm the current version under the scope guard. |
| `risk_assessments`, `risk_snapshots`, `resolution_cases`, `supplier_claims`, `supplier_terms` | Scoped assessment/case/terms UQs and matching FKs (§§9, 16–17, 19–20) | Reject same-tenant branch, batch and supplier mismatches. |
| `approvals` | `PK(id)`, `idx_approvals_case(organisation_id, case_id)` | Command + trigger enforces `approver_id <> opened_by` |
| `credit_notes` | `PK(id)`, `UQ(organisation_id, claim_id, credit_note_number)`, `UQ(organisation_id, claim_id, id)`, `CHK(amount_applied + amount_cash_settled <= credit_note_value)` | Row check and ordered §28.1 locks during settlement/reversal |
| `financial_settlements` | `PK(id)`, `UQ(organisation_id, claim_id, id)`, `UQ(organisation_id, command_id)`, `idx_settlements_claim(organisation_id, claim_id)` | Canonical §28.1 locks and confirmed recovery caps (`INV-07`) |
| `write_off_portions`, `write_off_claim_attributions`, `settlement_portions` | Full composite attribution target keys (§21.3). Index by tenant and source event. | Exact common portion and claim required. Source and attribution caps under §28.1. |
| `recovery_allocations` | PK, typed reversal UQ and unique tenant/allocation instruction. Composite attribution FKs and supporting indexes by write-off, settlement and attribution keys. | §28.1 ordered locks, exact quantity lineage and event and attribution caps. |
| `financial_reversals` | `PK(id)`, `UQ(organisation_id, idempotency_key)`, `CHK(num_nonnulls(...) = 1)`, `CHK(recovery_allocation_id/batch_id/write_off_id nullability)`, `CHK(remaining_reversible_after >= 0)` | Non-bypassable composite lineage FKs + transactional aggregate cap under `FOR UPDATE` (`P0-02`, `P1-04`) |
| `audit_logs` | `PK(id)`, `idx_audit_org_time(organisation_id, occurred_at DESC)`, `idx_audit_entity(organisation_id, entity_type, entity_id)` | Append-only grants + RLS |
| `idempotency_records` | `PK(id)`, `UQ(organisation_id, idempotency_key)` | Single-transaction key claim before business locks + changed-payload/command rejection (`P1-03`) |

---

## 26. RLS Policy Design (Intent Matrix)

Every tenant-owned table enforces RLS using `auth.uid()` resolved against live `organisation_memberships` (`status = 'ACTIVE'`), `location_memberships` (`status = 'ACTIVE'`), and `location_permission_denials`. Next.js server routes alone are **never** treated as sufficient tenant isolation.

| Table Group | `SELECT` Scope | `INSERT` / `UPDATE` / `DELETE` Scope | Explicit Deny / Special Rule |
| :--- | :--- | :--- | :--- |
| `organisations`, `locations`, `organisation_memberships`, `organisation_invitations`, `location_memberships`, `location_permission_denials` | Active org member (`OWNER`/`ADMIN` full org; others assigned branches/own membership; `organisation_invitations` `OWNER`/`ADMIN` only) | Restricted to `OWNER`/`ADMIN` via vetted commands; `DELETE` denied (soft-deactivate/revoke only) | Suspended/removed org membership denies all |
| `profiles` | Own profile (`id = auth.uid()`) or active co-member display name within shared active org | `UPDATE` own display fields only; `DELETE` denied | Auth owns `auth.users` identity |
| `suppliers`, `supplier_terms`, `products`, `product_batches`, `inventory_balances`, `risk_assessments`, `risk_factors`, `risk_snapshots`, `resolution_cases`, `resolution_options`, `resolution_tasks`, `reservation_allocations` | Active org member + branch scope (`P_effective(view, branch_id)`); org-wide master tables (`suppliers`, `supplier_terms`, `products`) require active org membership | Mutated **only** via restricted DB commands (`§27`) checking `P_effective(action, branch_id)` (`reservation_allocations` inherits branch from `resolution_cases` / `product_batches`) | Explicit denial in `location_permission_denials` overrides `OWNER`/`ADMIN` |
| `risk_rules` | Authenticated active org members (read-only global baseline definitions) | **No client/tenant writes** (migration/system-seeded immutable rule versions only) | Explicit global-table exception |
| `signed_export_issuers`, `signed_export_issuer_keys` | `OWNER` / `ADMIN` within organisation (conditional future capability) | Restricted `OWNER`/`ADMIN` key-management commands only; `DELETE` denied | Revoked keys remain immutable for audit |
| `internal_transfers`, `internal_transfer_lines`, `transfer_receipts`, `transfer_discrepancies` | Active org member with `P_effective(view, source_branch_id)` (source-only), `P_effective(view, destination_branch_id)` (destination-only), or both; source-only and dest-only callers receive **only** redacted handoff projection fields (never sibling branch stock/cost internals outside authorised handoff) | Mutated **only** via restricted transfer commands (`dispatch_internal_transfer`, `confirm_transfer_receipt`, `reconcile_transfer_discrepancy`, exception commands, and disabled-branch `reroute_internal_transfer`) | Explicit `DENY` on either branch blocks that branch's view/action; cross-branch raw joins denied |
| `supplier_returns`, `supplier_return_lines`, `supplier_return_discrepancies`, `supplier_claims`, `supplier_claim_allocations` | Active org member + branch scope (`P_effective(view, branch_id)` inherited via `branch_id` / parent `supplier_returns` or `supplier_claims`) | Mutated **only** via restricted return/claim commands checking `P_effective(action, branch_id)` and SoD | `supplier_claim_allocations` cannot be mutated directly |
| `idempotency_records` | **Raw `SELECT` denied to all ordinary users** (`PUBLIC`, `anon`, `authenticated`) | **Raw `INSERT`/`UPDATE`/`DELETE` denied to all ordinary users**; read/written exclusively inside restricted DB commands (`§27`, `§28`) | Prevents exposing other actors' or cross-branch raw `result_json` via Data API |
| `inventory_movements` | Active tenant member and at least one posting for which the caller has effective ledger-read access in that branch. | Header insert by restricted command only. Update/delete denied. | Shared header returned only through safe projection below. No direct raw header select. |
| `inventory_movement_postings` | Active tenant member and effective ledger-read access for the posting's own branch. | Posting insert by restricted command only. Update/delete denied. | Sibling branch postings remain hidden. No raw client access to cross-branch receipt references. |
| `inventory_portions` | Active tenant member and effective read for the portion's own branch, with lineage and transit target/route-event references hidden from ordinary reads unless the authorised scoped handoff projection permits them. | Restricted command inserts identities and updates only the permitted current-state projection. Delete and changes to identity/lineage or retired state denied. | Append-only history is held in postings. |
| `inventory_imports`, `inventory_import_rows`, `inventory_import_previews`, `inventory_import_preview_items`, `import_reconciliation_records` | Active tenant member and effective import-read in the owning job branch. Conflict reports and decisions require the corresponding review permission. | Restricted stage, seal, decide and confirm commands. No post-seal preview edits or direct decision writes. | A decision checks live Administrator+ authority, exact job/preview/item and explicit denials. |
| `approvals`, `supplier_claim_events`, `import_verification_evidence`, `audit_logs` | Active tenant member and effective branch/action scope, resolved through the owning case, claim or import where needed. Audit scope also applies. | Restricted inserts only. Verification-evidence inserts require the trusted verifier. Update/delete denied. | Append-only history. |
| `credit_notes`, `financial_settlements`, `write_offs`, `write_off_portions`, `write_off_claim_attributions`, `settlement_portions`, `recovery_allocations`, `financial_reversals` | Active tenant member and effective Finance or authorised audit read for the exact branch. Where no branch column exists, follow the scoped claim, write-off or target. | Restricted Finance commands with live action and branch checks and applicable SoD. Attribution and recovery history are append-only. | Tenant role cannot widen branch scope. |
| `notifications` | `recipient_user_id = auth.uid()` AND active org/branch scope | `INSERT` internal command; `UPDATE` limited to `is_read`/`read_at` by recipient | Revoked membership hides notices immediately |
| `evidence_documents` | Active org member + branch/entity scope | Upload/register via command; `DELETE` prohibited except incident PII command | Public URLs prohibited |

### 26.1 Movement read object and grants (P1-03)

**Database object.** `public.read_inventory_movement_postings(requested_organisation_id uuid, requested_branch_id uuid DEFAULT NULL, requested_movement_id uuid DEFAULT NULL)` is a read-only, fixed-query `SECURITY DEFINER` database function with a trusted fixed search path and schema-qualified names. Organisation is required. Branch and movement only narrow the result and may be omitted. There is no caller-supplied actor, SQL, projection or sort expression. The fixed result columns are `movement_id uuid`, `event_kind text`, `movement_type text` (nullable on technical events), `occurred_at timestamptz`, `posting_id uuid`, `branch_id uuid`, `batch_id uuid`, `posting_role text`, `source_bucket text`, `destination_bucket text` and `posted_quantity integer`. This is a posting-level result, not a count or total from the shared header. The response excludes hidden identifiers and counts, both sequences, whole-event quantity, actor, raw workflow references, evidence and foreign portions. A caller with no visible posting gets the same empty result shape for inaccessible or nonexistent records.

| Principal | Required grants and restrictions |
| --- | --- |
| `PUBLIC`, `anon` | No execute on this function and no raw ledger table access. Revoke default function execution grants before exposure. |
| `authenticated` | Execute on this function only for this read surface. No raw `SELECT` on `inventory_movements` or `inventory_movement_postings`, including inherited grants, alternate views/embeds and raw Realtime publication. No membership in either execution role. |
| `inventory_ledger_reader` | Owns only the read function. Dedicated non-login, non-table-owner, non-`BYPASSRLS` role. Grant base column reads only on the movement header’s ID, tenant, kind, type and time and the posting’s ID, tenant, movement, branch, batch, role, buckets and quantity. Permit the restricted membership permission check for the actual subject. No business mutation grants or access to the write validator. |
| Restricted transfer writer/validator (§27) | Separate non-login, non-table-owner, non-`BYPASSRLS` role with action-specific rights. May inspect both exact linked postings within a justified same-tenant handoff only through the authorised transfer command after live scope and handoff checks. For receipt, its exception is limited to the referenced receipt and exact source/destination postings in that transaction. For rerouting, it may inspect only the selected dispatch lineage, current route and replacement-branch acceptance needed for that handoff. Prior receipt access remains independently scoped. It exposes no direct raw read, reusable validator callable by an ordinary user or general sibling-branch visibility. The command response follows separate authorised handoff and redaction rules. The read function cannot invoke or inherit it. |

**Caller and policies.** Resolve the actual verified Supabase request subject through `auth.uid()` and reject absent identity. The function owner's privileges provide only the base reads. Both tables keep RLS under that reader role, with policies evaluating the verified request subject and live membership instead of the effective PostgreSQL role as business actor. The header policy requires same-tenant membership and existence of an authorised posting. Posting policy checks effective ledger-read permission on its own branch, including explicit denies, without referring back to the header. The fixed projection joins on tenant and movement, filters authorised postings independently, and never recovers a hidden line via the header. If a caller can read both branches, the result carries both visible legs as separate postings. A receipt count must use an authorised receipt projection rather than summing the two legs. Audit and authorised handoff detail use separately scoped access.

Verify these semantics with actual grants and caller JWT context before the schema security gate. Include source-only, destination-only, both branches, explicit deny, revoked membership, cross-tenant and missing identity, plus denied raw and alternate access. Prove the validator can inspect both exact sides of a legitimate handoff while an ordinary caller cannot fetch the hidden leg.

### 26.2 Sensitive Read Projections & Column-Grant Boundaries (`P1-04`)

Because PostgreSQL RLS filters **rows** rather than selectively redacting columns per caller, sensitive entities require fixed-query `SECURITY DEFINER` read projections (using the same dedicated non-login, non-table-owner, non-`BYPASSRLS` reader-role pattern as `§26.1`, resolving `auth.uid()` and live `P_effective` permissions) with raw `SELECT`, alternate views, relationship embeds, and raw Realtime publications revoked from `authenticated`:

| Sensitive Surface | Fixed Scoped Reader / Projection | Redacted / Protected Fields | Original vs. Current vs. Historical Transfer & Role Rules |
| :--- | :--- | :--- | :--- |
| **`profiles`** | `read_org_member_directory(org_id)` | `email` restricted to `id = auth.uid()` or active `OWNER`/`ADMIN` | Co-members within a shared active org see `id` and `full_name` only; cross-org/revoked users see zero rows. |
| **`internal_transfers`**, **`internal_transfer_lines`**, **`transfer_receipts`**, **`transfer_discrepancies`** | `read_scoped_transfer_handoffs(org_id, branch_id)` | Source cost (`purchase_cost_per_unit`), sibling branch stock/batches, and post-reroute new-destination details | Distinguishes **(a)** original destination (`internal_transfers.destination_branch_id`), **(b)** current receiving branch (`inventory_portions.transit_target_branch_id`), and **(c)** historical receipt destination (`transfer_receipts.destination_branch_id`). After an Administrator+ reroute from B to C, old destination B retains read-only visibility only of its own prior historical `transfer_receipts` (if any) and a redacted close-out/reroute notice for units previously routed to B, **never** seeing C's identity, batch, receipts, or stock. |
| **`inventory_portions`** | `read_scoped_inventory_portions(org_id, branch_id)` | `origin_portion_id`, `parent_portion_id`, `purchase_cost_per_unit` (where cost-restricted), `transit_target_branch_id`, `transit_route_event_id` | Raw `SELECT` denied to `authenticated`; exposes only branch-authorised custody/quantity fields and authorised handoff fields. |
| **`supplier_claims`**, **`credit_notes`**, **`financial_settlements`**, **`write_offs`** | `read_scoped_claims_and_finance(org_id, branch_id)` | `supplier_approved_amount`, credit note values, settlement amounts, `write_offs` amounts | Full financial columns disclosed only to roles with `branch.finance.*` or `branch.audit_evidence.view` (`OWNER`, `ADMIN`, `FINANCE`, `VIEWER` per `§8`); `PROCUREMENT` sees claim preparation/submission fields only. |

*(Explicit-deny precedence applies across every scoped reader; Phase 2 local-PostgreSQL tests must prove raw table `SELECT`, PostgREST relationship embedding, and Realtime subscriptions cannot bypass these projections.)*

---

## 27. Restricted Database Command Model

Aligning with Architecture §18, invariant-sensitive multi-row mutations execute as **single named PostgreSQL commands** (database functions) invoked under the caller's authenticated Supabase request context:

- **Execution role & privileges:** Uses a dedicated non-login execution role (`SECURITY DEFINER` *only* where narrow cross-branch/projection writes exceed caller table grants, or `SECURITY INVOKER` with scoped grants), **no table ownership, no `BYPASSRLS`, fixed trusted search path excluding writable schemas**, explicitly schema-qualified object references, and explicit execution grants per entry point. The read function and transfer validator keep separate grants (§26.1). The future trusted verifier has a distinct grant and no ordinary authenticated execute path.
- **Mandatory in-command checks:** Every ordinary user command verifies `auth.uid()`, re-reads live `organisation_memberships`, `location_memberships`, and `location_permission_denials` (`P_effective`), acquires ordered `FOR UPDATE` locks, rechecks effective permissions and replay under guard, executes mutations + projections + `audit_logs` in one atomic transaction.
- **Commands requiring atomic execution:** `reserve_portions`, `release_reservation`, `decide_case_approval`, `dispatch_internal_transfer`, `confirm_transfer_receipt`, `reroute_internal_transfer`, `reconcile_transfer_discrepancy`, `dispatch_supplier_return`, `reconcile_supplier_return`, `verify_signed_import_snapshot` *(future)*, seal and approve snapshot preview, `confirm_import_job`, `allocate_supplier_claim`, `record_credit_note`, `confirm_financial_settlement`, `record_write_off`, record write-off claim and settlement attributions, `allocate_recovery_to_write_off`, and `record_financial_reversal`.
- **Verification gate:** Actual role grants, `auth.uid()` JWT context, and RLS interaction under direct Data API calls **must be proven in a controlled local Supabase test environment before Phase 2 schema implementation approval**.

---

## 28. Concurrency and Transaction Design

- **Deterministic lock ordering (deadlock prevention):**
  1. Branch-level scope guard row (`locations` `FOR UPDATE`) — for transfers lock all distinct participating branch IDs in ascending order, including the source and applicable current and replacement targets. Determine the set before locking and recheck it under lock.
  2. `product_batches` `FOR UPDATE`.
  3. Batch balance rows in the same deterministic batch order, then `inventory_portions` ordered by `id ASC` `FOR UPDATE`. Reserve per-batch posting ranges while holding these locks.
  4. Workflow rows in deterministic table and ID order where needed. For transfers lock `internal_transfers`, then `internal_transfer_lines`, then `transfer_discrepancies`, by ascending ID within each table, after the portion locks. Then take financial locks in §28.1. Do not acquire any earlier lock after entering that order.
- **Phantom protection:** Every writer that can affect a preview takes the same branch scope guard, including insertions of new batches, movement writes, reservation changes and claim-only changes. A batch lock alone does not protect against a new batch. Changed branch scope, posting or hold versions invalidate the preview. At signed-source confirmation lock or version-check the issuer and exact key against the same validation transaction and serialize revocation with use.
- **Optimistic versioning:** `resolution_cases.version`, `supplier_claims.version`, and `inventory_balances.ledger_version` detect stale previews and concurrent approvals before commit.
- **Idempotency & single-transaction acquisition lifecycle (`P1-02`, `P1-03`, `§24.2`):**
  1. **Pre-lock claim (`ACQUIRED`):** Inside the single atomic business transaction, **before** acquiring branch/batch/portion/financial locks, insert `idempotency_records` with `status = 'ACQUIRED'` and `result_json = NULL` using `ON CONFLICT (organisation_id, idempotency_key) DO NOTHING` (or lock the existing `FINALIZED` row via `SELECT ... FOR UPDATE` on conflict — PostgreSQL's unique index serialises concurrent writers on the exact same `(organisation_id, idempotency_key)` without holding any business locks, preventing lock inversion).
  2. **Concurrent duplicate & rollback handling:** If a concurrent transaction holds the uncommitted `ACQUIRED` unique-index slot, the second writer blocks at the unique-index check until the first transaction either commits (making the `FINALIZED` row visible for replay/conflict check) or aborts/rolls back (rolling back both the `ACQUIRED` row and all business changes so the retry executes cleanly). No durable `FAILED` or `ACQUIRED` rows can ever be committed.
  3. **Single pre-commit finalisation:** Immediately before committing, the owning restricted command executes the sole permitted `UPDATE` transitioning `status` from `'ACQUIRED'` to `'FINALIZED'` and populating `result_json` (enforced by trigger; the deferred commit constraint rejects any commit while `status = 'ACQUIRED'`, and any subsequent `UPDATE`/`DELETE` on `'FINALIZED'` is denied).
  4. **Replay actor & disclosure authority (`P1-03`):** When an existing `'FINALIZED'` row is found:
     - Reject with `IDEMPOTENCY_CONFLICT` if `command_name` or `payload_hash` differs from the current request.
     - **Bind ordinary replay to the original actor:** Reject with `FORBIDDEN` (`IDEMPOTENCY_ACTOR_MISMATCH`) if `auth.uid() <> idempotency_records.actor_id` (no delegated or cross-actor replay).
     - **Revalidate live authority & disclosure:** Re-check `auth.uid()`, active `organisation_memberships`, `location_memberships`, `location_permission_denials` (`P_effective`), and current branch/field/Finance disclosure permissions for the exact command and affected resources **before** returning `result_json` (if membership was revoked or Finance/branch disclosure was narrowed, deny or withhold sensitive results).
  5. **Retries:** Transient `40001` (serialization) or `40P01` (deadlock) errors roll back the entire transaction (including the `ACQUIRED` claim) and retry with bounded backoff using the same `idempotency_key`; domain conflicts (`RESERVATION_CONFLICT`, `OVERLAPPING_CLAIM_QUANTITY`, `STALE_PREVIEW`) never retry automatically.

### 28.1 One financial lock order (P1-02)

All financial mutations and claim changes that affect approved balances use this order after applicable branch, batch, portion and workflow guards. The batch's branch guard is shared by every financial/conflicting claim writer, including a claimless write-off attribution. When several branches or rows are relevant, take the full set of branch guards first and lock rows within each class by ascending stable ID. A command may skip unnecessary classes.

1. `supplier_claims`, then `supplier_claim_allocations`.
2. `credit_notes`.
3. `write_offs`, then `write_off_portions`, then `write_off_claim_attributions`.
4. `financial_settlements`, then `settlement_portions`.
5. `recovery_allocations`, then any existing `financial_reversals` that require a row lock.

This order governs supplier approval/amendment affecting caps, credit issuance or voiding, settlement confirmation, write-off entry, attribution, recovery allocation and reversal. Discover target and dependency identities before locking them and refresh under the parent guards before acquiring the ordered financial locks. After locking, revalidate relationships and read the current aggregate set. A newly required earlier lock or changed dependency aborts and retries the entire command with the same idempotency key. Do not lock a late-ranked target first or take an earlier-class dependency from a nested command or trigger. Hold the guard and all required locks through calculation of caps, posting, projection updates and audit commit. Under the same guard, every competing writer must follow the protocol so later descendant inserts cannot change a checked cap mid-command. The following sets are required when the records already exist. Read-only evidence that is immutable needs no update lock. For new rows hold the owning guard and parent locks to prevent a competing insert from changing the approved aggregate.

| Command | Required financial lock set, acquired in the order above |
| --- | --- |
| Claim approval, reduction, amendment or close-out | Claim, affected claim allocations and existing notes/settlements and relevant recovery allocations when their balances or eligibility can change. Include linked write-offs and attribution rows if recalculating offsets. |
| Issue or void credit note | Claim and affected note. For voiding, existing linked settlements, their attribution rows and recovery allocations when validating zero effective recovery. A void by reversal also follows the reversal row below. |
| Confirm settlement | Claim, referenced credit note when present, existing settlement rows used in the effective-recovery totals, and its parent evidence scopes. If the command appends portion attribution, lock affected claim allocations and check per-settlement capacity before posting. |
| Record write-off | Branch/batch and affected portions under the earlier guards, then optional linked claim and affected claim allocations, existing overlapping write-off/portion rows used by the calculation, and prior confirmed recovery and its attribution records used as deductions. |
| Establish either exact attribution | Claim and referenced claim allocation. For a write-off link, lock write-off, its exact source portion and existing applicable attributions. For a settlement link, lock the confirmed settlement and its applicable existing attributions, plus linked note when checking its status. |
| Allocate recovery | Claim and historical claim allocations, linked note if applicable, write-off and written-off portion/claim attribution, confirmed settlement and exact settlement portion, existing recovery allocations and reversals used by all caps. Recheck quantities, instruction uniqueness and monetary caps under those locks. |
| Reverse an event | Claim, applicable claim allocations and credit note, any linked write-offs and attribution records, settlement and its attribution records, affected recovery allocations and prior reversals. Gather the transitive set needed for validation and dependent compensations before acquisition. Compute cap decisions from the locked state only. |

The fixed class and stable ID order removes opposite-order waits between these commands, even when their initiating records differ. Holding the branch guard and existing parents also protects against a concurrent append changing the cap. If a different lock set becomes necessary, roll back the whole attempt. A retry never carries staged allocation, projection or audit changes from the aborted transaction.

---

## 29. Data Lifecycle, Retention and Deletion

- **Deactivation / Soft delete:** `organisations`, `locations`, `suppliers`, `products`, and memberships deactivate (`status = 'DISABLED'/'SUSPENDED'/'REMOVED'`, `is_active = false`) while preserving all historical references.
- **Zero-balance batches:** Transition to `BRANCH_DEPLETED` (branch) and `ZERO_BALANCE` (org, only when all physical & off-branch balances = 0); reactivate on new inflow.
- **Immutable history:** `inventory_movements`, `inventory_movement_postings`, `inventory_portions`, `import_verification_evidence`, `approvals`, `supplier_claim_events`, `credit_notes`, `financial_settlements`, `write_offs`, `recovery_allocations`, `financial_reversals`, and `audit_logs` are **never** hard-deleted when a parent entity is deactivated.
- **Incident PII deletion:** `evidence_documents` flagged `QUARANTINED_PII` may have their Storage object permanently deleted by an Admin+ (`incident_status = 'DELETED_INCIDENT'`), retaining metadata-only audit evidence.
- **Unresolved retention gate:** Exact retention periods and legal-hold rules remain **Open Decisions** (§35) required before Phase 2/production launch.

---

## 30. Query and Projection Patterns

| Query Pattern | Primary Tables & Joins | Filters | Key Index | Source Type |
| :--- | :--- | :--- | :--- | :--- |
| **Branch inventory list** | `product_batches` ⋈ `products` ⋈ `inventory_balances` | `organisation_id`, `branch_id`, `branch_status` | `idx_batches_org_branch_expiry` | Metadata + Derived projection |
| **Risk dashboard** | `risk_snapshots` ⋈ `risk_assessments` ⋈ `product_batches` | `organisation_id`, `branch_id`, `risk_category` | `idx_risk_snap_org_branch` | Derived analytical snapshot |
| **Resolution queue** | `resolution_cases` ⋈ `product_batches` ⋈ `locations` | `organisation_id`, `branch_id`, `status` | `idx_cases_org_branch_status` | Authoritative workflow |
| **Supplier-return & claim queue** | `supplier_returns` / `supplier_claims` ⋈ `suppliers` | `organisation_id`, `branch_id`, `status` | `idx_claims_org_branch_status` | Authoritative custody/claim |
| **Financial reconciliation** | `supplier_claims` ⋈ `credit_notes` ⋈ `financial_settlements` ⋈ `write_offs` | `organisation_id`, `claim_id` | `idx_settlements_claim` | Authoritative financial + derived totals |
| **Audit history** | `audit_logs` | `organisation_id`, `branch_id`, `occurred_at DESC` | `idx_audit_org_time` | Append-only authority |

---

## 31. Migration and Implementation Sequencing *(Provisional Outline — `P2-03`)*

> **Provisional Notice (`TASKS.md §1`):** The 12-stage grouping below is a **provisional logical outline only** (no SQL migrations created in Phase 0). Exact SQL migration ordering, cyclic FK handling, and trigger/RLS sequencing across all 54 entities must be finalised in the dedicated **Phase 2 migration-design review** before creating `supabase/migrations/`.

1. **Stage 1 (Phase 2):** `organisations`, `profiles`, `organisation_memberships`, `organisation_invitations`
2. **Stage 2 (Phase 2):** `locations`, `location_memberships`, `location_permission_denials`, `audit_logs`, `idempotency_records`, `evidence_documents`
3. **Stage 3 (Phase 3):** `suppliers`, `supplier_terms`, `products`
4. **Stage 4 (Phase 3):** `product_batches`, `inventory_portions`, `inventory_movements`, `inventory_movement_postings`, `inventory_balances`
5. **Stage 5 (Phase 3):** `inventory_imports`, `inventory_import_rows`, `inventory_import_previews`, `inventory_import_preview_items`, `import_reconciliation_records`, `signed_export_issuers`, `signed_export_issuer_keys`, `import_verification_evidence`
6. **Stage 6 (Phase 4):** `risk_rules`, `risk_assessments`, `risk_factors`, `risk_snapshots`, `resolution_options`
7. **Stage 7 (Phase 5):** `resolution_cases`, `resolution_tasks`, `approvals`, `reservation_allocations`, `notifications`
8. **Stage 8 (Phase 5):** `internal_transfers`, `internal_transfer_lines`, `transfer_receipts`, `transfer_discrepancies`
9. **Stage 9 (Phase 5–6):** `supplier_returns`, `supplier_return_lines`, `supplier_return_discrepancies`
10. **Stage 10 (Phase 6):** `supplier_claims`, `supplier_claim_allocations`, `supplier_claim_events`
11. **Stage 11 (Phase 6):** `credit_notes`, `financial_settlements`, `write_offs`, `write_off_portions`, `write_off_claim_attributions`, `settlement_portions`, `recovery_allocations`, `financial_reversals`
12. **Stage 12 (Phase 7):** Reporting and pilot hardening. Every preceding stage includes its required RLS, grants, audit and command enforcement before exposure. Install the deferred destination-batch creation-receipt FK and transfer posting FKs when the transfer entities become available, and supplier-return posting FKs with their workflow entities. Install each constraint before enabling the corresponding movement roles.

---

## 32. Seed and Development Data Strategy

- **Synthetic only:** Development seeds create two synthetic organisations (`Org Alpha`, `Org Beta`) with identical product SKUs and batch numbers (`BATCH-001`) to test cross-tenant isolation, synthetic branches (`Main`, `North`, `Disabled Branch`), synthetic users across all 7 roles (including one multi-org user), synthetic movements, supplier returns, claims, credit notes, and write-offs.
- **Hard prohibitions:** Never use real patient data, real customer/supplier contracts, or hardcoded production credentials in seed scripts.

---

## 33. Schema Validation and Test Plan *(Future Tests — Not Executed)*

| Scenario ID | Category | Future Validation Tests & Expected Outcomes (`P2-04`) | Invariant Validated |
| :--- | :--- | :--- | :--- |
| **TS-01** | **Tenant, entity-level RLS & column redaction (`P1-04`)** | **(TS-01a)** Direct Data API reads, writes, relationship embeds, and raw field selection across all 54 entities using insufficiently privileged JWTs → cross-org & raw `idempotency_records` denied; **(TS-01b)** `profiles` co-member `email` hidden from non-Admin; **(TS-01c)** source-only & dest-only transfer views disclose redacted handoffs only; **(TS-01d)** old destination B after reroute to C sees only its own prior historical receipt/notice, never C's batch/receipt; **(TS-01e)** `PROCUREMENT` cannot read Finance-only claim/settlement amounts; **(TS-01f)** revoked membership & explicit `DENY` override `OWNER`/`ADMIN`. | `INV-09` |
| **TS-02** | **Authoritative expiry rollover & timezone boundary (`P1-01`)** | **(TS-02a)** Batch expiring `2026-11-30`: on `2026-11-29` → `NEAR_EXPIRY` (`Saleable_Quantity > 0`); on `2026-11-30` → `NEAR_EXPIRY` (`Saleable_Quantity > 0`); on `2026-12-01` (without writing to batch) → `EXPIRED` (`Saleable_Quantity = 0`); **(TS-02b)** verify exact `organisations.timezone` midnight boundary; **(TS-02c)** unconfigured `MONTH_YEAR` (`UNCONFIGURED`) blocks sale/FEFO/transfer; **(TS-02d)** reject new transfer-for-sale on expired stock while permitting `confirm_transfer_receipt` of already-dispatched stock with `EXPIRED` + `QUARANTINED`; **(TS-02e)** `dispatch_supplier_return` enforces live `eval_expiry_condition` against `allows_expired_return`. | `INV-05`, `INV-10` |
| **TS-03** | **Inventory conservation** | Initial import, `±` adjustments, disposal, reserve/release, transfer dispatch/partial receipt/discrepancy/return-to-source, supplier-return dispatch/receipt/pending discrepancy/return-to-branch/confirmed loss. | `INV-01`, `INV-03`, `INV-04`, `INV-10` |
| **TS-04** | **Ledger reconstruction** | Replay 100 → 40 + 60 then reserve 40 in one transaction, split off-branch and held portions, partition allocations without releasing entitlement, reject missing/duplicate/mismatched split legs, inject equal timestamps and abort a concurrent writer without a sequence gap. Rebuild one batch and a paired transfer across batches. | `INV-01`, `INV-02`, `INV-03`, `INV-04`, `INV-06`, `INV-10` |
| **TS-05** | **Movement validation** | Generate valid and invalid fixtures for every §11.3 row. Vary each required bucket, role, delta, flag effect and FK. Reject header with no legs, standard-only transfer receipt, missing paired leg and wrong-parent line/receipt/case even within tenant. | `INV-01`, `INV-03`, `INV-04`, `INV-05`, `INV-09` |
| **TS-06** | **Scoped movement visibility** | Source-only, destination-only, both, explicit deny, revoked membership, unauthenticated, cross-tenant and raw-select cases via `read_inventory_movement_postings`. Verify whole-event quantities, hidden posting counts, cross-branch identifiers and sensitive header metadata are absent. | `INV-09` |
| **TS-07** | **Lineage & allocation** | Multiple cost portions in one destination batch; concurrent reservation race (`FOR UPDATE`); overlapping claim allocation blocked; rejected claim before vs. after dispatch; negative adjustment below `RESERVED` blocked. | `INV-02`, `INV-05`, `INV-06` |
| **TS-08** | **Imports** | Duplicate `idempotency_key` replay; `canonical_adjustment_hash` reformatted duplicate blocked; `COMPLETED_WITH_REJECTIONS`; zero-qty `BRANCH_DEPLETED` vs `ZERO_BALANCE` with `IN_TRANSIT > 0`; `STALE_SNAPSHOT`; `FUTURE_SNAPSHOT_TIMESTAMP`; `USER_DECLARED` blocked from auto-clearance; wrong issuer/key FK rejected; key revoked between preview and confirmation. | `INV-08`, `INV-10` |
| **TS-09** | **Idempotency lifecycle, actor & disclosure authority (`P1-02`, `P1-03`)** | **(TS-09a)** Concurrent same-key + same-payload → 1 committed outcome; **(TS-09b)** same-key + changed-payload → `IDEMPOTENCY_CONFLICT`, zero second write; **(TS-09c)** unfinished `ACQUIRED` claim commit rejected by deferred trigger; **(TS-09d)** duplicate finalisation or modification of `FINALIZED` row rejected; **(TS-09e)** transaction abort after `ACQUIRED` rolls back key + business changes; **(TS-09f)** original actor retry after commit → original authorised result; **(TS-09g)** different actor with identical key + payload → denied (`IDEMPOTENCY_ACTOR_MISMATCH`); **(TS-09h)** original actor after membership revocation or Finance-disclosure narrowing → denied / sensitive result withheld; **(TS-09i)** same key in Org B → independent execution; **(TS-09j)** same key for different `command_name` → conflict. | `INV-08`, `INV-09` |
| **TS-10** | **Finance** | Partial approval; `ISSUED` note excluded from recovery; `AGAINST_CREDIT_NOTE` vs `DIRECT_CLAIM`; voiding blocked with nonzero recovery; `write_offs` dual caps & cross-batch `WRITE_OFF_LINEAGE_MISMATCH` blocked; reject same-batch different-portion and missing claim attribution offsets. | `INV-07` |
| **TS-11** | **Financial concurrency** | Race settlement confirmation against reversal, two reversals of one target, allocation against settlement reversal, two recovery allocations against the same write-off, and claim amendment against recovery under §28.1 lock order. | `INV-07`, `INV-08` |
| **TS-12** | **Recovery attribution** | Accept evidenced matching claim and portion. Reject wrong claim, supplier, batch, portion, excess quantity and excess money. Return original result on exact replay; reject reused instruction under fresh key or changed payload. | `INV-07`, `INV-08` |
| **TS-13** | **Audit & recovery** | Failed command denial logging; serialization/deadlock retry idempotency; `audit_logs` `UPDATE`/`DELETE` denied; Storage RLS isolation. | `INV-08`, `INV-09` |
| **TS-14** | **Supplier-return discrepancy batch scope** | Accept exact line and same-batch unresolved portion; reject wrong batch/branch/org or wrong return; accept valid split descendant only with verified ancestry and unresolved quantity. | `INV-04`, `INV-09`, `INV-11` |
| **TS-15** | **Internal-transfer source batch scope & exception postings** | Accept header/portion for batch X; reject wrong-branch/wrong-batch/cross-tenant portion; reject exception postings (`TRANSFER_RETURN_OUT`/`IN`, `TRANSFER_IN_DISCREPANCY`, `TRANSFER_LOSS_RECORDED`) targeting batch Y in same branch or unrelated dispatch in batch X. | `INV-03`, `INV-08`, `INV-09` |
| **TS-16** | **Destination creation provenance** | Independently created batch has all three provenance IDs absent; linked creation matches original source batch, destination branch, batch and receipt; reject incomplete provenance tuple. | `INV-03`, `INV-09` |
| **TS-17** | **Receipt direction & duplicate reversal (`P1-02`)** | Dispatch 30, reverse 10 (`TRANSFER_RETURN_OUT`): (1) accept destination receipt of remaining 20; (2) reject destination receipt of reversed 10; (3) accept source receipt (`TRANSFER_RETURN_IN`) of reversed 10; (4) reject duplicate reversal of the 10 even under a different `idempotency_key`; (5) race destination receipt vs. reversal on same portion → only one commits; (6) verify disabled-branch Administrator+ reroute preserves original dispatch & portions. | `INV-03`, `INV-08`, `INV-09` |
| **TS-18** | **Transfer discrepancy opening & partial resolution (`P1-05`)** | (1) Reject opening posting with no discrepancy row, duplicate discrepancy on same opening posting, wrong movement type, or mismatched quantity; (2) for 10-unit discrepancy: open (`10` unresolved) → late receipt `4` (`6`) → source return `3` (`3`) → confirmed loss `2` (`1`) → final receipt `1` (`0` closed); (3) verify investigation stays open until `0`, no sibling consumption, and concurrent receipt vs. loss cannot resolve the same units. | `INV-03`, `INV-08` |
| **TS-19** | **Supplier-return close-out** | Block completion with a pending split descendant or residual reservation. Verify branch return, accepted receipt and loss outcomes can close independently of claim settlement. | `INV-04`, `INV-11` |

---

## 34. PRD Invariant Traceability

| PRD Invariant | Requirement Summary | Relevant Tables & Constraints | Command & RLS / Security Dependency | Future Test (§33 / PRD §35) |
| :--- | :--- | :--- | :--- | :--- |
| **INV-01** | `Physical = AVAILABLE + RESERVED`; off-branch excluded | `inventory_portions`, `inventory_movements`, `inventory_movement_postings`, `inventory_balances` (`CHK >= 0`) | Atomic ledger command + complete split event + batch-ordered replay + RLS branch scope | §33 ledger reconstruction and PRD §35 #1–#5, #18–#23, #34–#35 |
| **INV-02** | `RESERVED ≤ Physical`; 1 active case per reserved portion | `reservation_allocations` (`UQ(portion_id) WHERE status='ACTIVE'`) | `FOR UPDATE` portion lock + `RESERVATION_CONFLICT` check | PRD §35 #10, #18–#19, #29, #46 |
| **INV-03** | Inter-branch `dispatched = received + source returns + open transit + confirmed loss` | `internal_transfers`, `internal_transfer_lines`, `transfer_receipts`, `transfer_discrepancies`, `inventory_movement_postings` (`source_transfer_line_id` composite FK, `uq_posting_transfer_receipt_role`) | Source-case-to-receipt batch FKs, standard transfer-line batch FK, atomic paired receipt, exception-command checks for dispatch and investigation ancestry, custody, current direction and audited disabled-branch rerouting | §33 source batch, exception postings, receipt direction, rerouting and provenance scenarios, plus PRD §35 #4–#5, #20–#22, #39–#40, #45 |
| **INV-04** | Supplier-return `dispatched = supplier received + branch returns + transit + pending discrepancy + confirmed loss` | `supplier_returns`, `supplier_return_lines`, `supplier_return_discrepancies` | Exact discrepancy line/portion batch FKs and atomic custody/ancestry validation | §33 supplier-return discrepancy batch scope, plus PRD §35 #34–#35, #41–#43, #48, #50 |
| **INV-05** | `Saleable_Quantity` sums only `AVAILABLE` portions meeting live org-local expiry, no restrictions or incompatible holds, active branch | `product_batches` (`interpreted_expiry_date`, cached `expiry_condition`, `quality_flags`), `organisations.timezone`, `inventory_portions`, `locations.status` | Authoritative `eval_expiry_condition(...)` on reads and under lock in safety-sensitive commands (`P1-01`) | `TS-02`, `TS-07`, and PRD §35 #16–#17, #20–#21, #32, #35, #46, #50 |
| **INV-06** | Claim allocations select disjoint entitled portions; matching physical commitment | `supplier_claim_allocations` (`UQ(portion_id) WHERE allocation_status IN ('ACTIVE','CONSUMED')`) | `FOR UPDATE` portion lock + lineage & release rules | PRD §35 #22, #25, #35–#36, #41, #44–#46, #49 |
| **INV-07** | `Applied + Cash ≤ Approved`; dual event and attribution caps + matching org/claim/batch/portion + bounded reversals | `credit_notes` (`CHK`), `financial_settlements`, `write_offs`, `recovery_allocations`, `financial_reversals` (composite lineage FKs + `num_nonnulls=1` + non-bypassable nullability `CHECK`) | Exact attribution FKs and canonical §28.1 locks before transactional caps, with effective Finance scope | PRD §35 #11–#12, #26–#28, #38, #43, #49 |
| **INV-08** | Idempotent retry; verified source metadata required for auto-clearance | `idempotency_records` (`UQ(organisation_id, idempotency_key)`, `ACQUIRED → FINALIZED` commit trigger, `actor_id` binding), `inventory_imports` (`UQ(organisation_id, idempotency_key)`, non-null `SNAPSHOT` provenance `CHECK`, exact-import evidence FK), `inventory_import_previews`, `inventory_import_preview_items`, `import_reconciliation_records`, `signed_export_issuers`, `signed_export_issuer_keys`, `import_verification_evidence` | Pre-lock key claim + single finalisation + `actor_id`/disclosure revalidation + scope lock + version check + restricted verifier + `VERIFIED` trigger | `TS-08`, `TS-09`, `TS-18`, and PRD §35 #6–#9, #23–#24, #37, #47, #51 |
| **INV-09** | `P_effective(a, b) = P_organisation(a) ∩ P_branch(a, b)` + strict `organisation_id` RLS | `organisation_memberships`, `location_memberships`, `location_permission_denials`, composite FKs | Live membership checks, posting-local RLS and scoped reader function with raw reads denied | §33 scoped movement visibility and PRD §35 #13–#15, #30, #40 |
| **INV-10** | Org-owned sums 4 active buckets once; `ZERO_BALANCE` iff all 4 = 0; documented cost | `inventory_balances`, `inventory_portions.purchase_cost_per_unit`, `product_batches.org_lifecycle_status` | Atomic projection update inside ledger commands | PRD §35 #23, #34–#35, #39, #41–#43, #48, #50 |
| **INV-11** | Supplier-return case completion requires zero open custody & released reservations | `resolution_cases`, `supplier_return_lines`, `reservation_allocations` | Completion guard in `complete_resolution_case` command | PRD §35 #2, #29, #34–#35, #41–#43, #48, #50 |

---

## 35. Open Decisions and Implementation Gates

| Decision | Current Source Position | Options | Recommended Direction | Risk if Unresolved | Required Before Phase |
| :--- | :--- | :--- | :--- | :--- | :---: |
| **Final action-permission matrix** | Draft matrix in PRD §7.3 & §8 above | Finalise Procurement/Finance/Manager action boundaries | Approve exact action codes per PRD §§7.4–7.5 | Incorrect RLS/command grants | Phase 2 |
| **Restricted DB command role & RLS proof** | Architecture §18 & Schema §27 | `SECURITY DEFINER` narrow role vs. `SECURITY INVOKER` + grants | Prove in local Supabase with JWT & direct Data API tests | Privilege escalation or broken RLS | Phase 2 |
| **Audit & evidence retention / legal hold** | Open in PRD §32 | Time-based archival vs. indefinite retention | Define statutory/pilot minimum + legal-hold flag | Unbounded storage or premature deletion | Phase 2 |
| **Emergency owner recovery process** | Open in PRD §32 | Admin quorum vs. verified support recovery | Define audited recovery procedure | Tenant lockout if sole Owner inactive | Phase 2 |
| **Month/year expiry policy** | Open in PRD §17.3 (`NULL` blocks if unset) | `END_OF_MONTH` vs. `START_OF_MONTH` per org | Keep org-configurable; block until set | Incorrect expiry classification | Phase 3 |
| **Import parser & file size/row limits** | PRD §24.4 targets 10,000 rows | Streaming/bounded parser limits | Benchmark synthetic 10k-row XLSX in Phase 3 | Request timeouts / OOM | Phase 3 |
| **Quantity unit granularity** | MVP assumes `integer` units | `integer` vs. `numeric(14,4)` fractional | `integer` for MVP unless fractional dispensing needed | Schema migration if fractional units added | Phase 3 |
| **Monetary scale, rounding & currency** | Single-currency `numeric(18,4)` | Round-half-up vs. banker's rounding; 2 vs. 4 decimals | `numeric(18,4)` storage, 2-decimal display rounding | Penny/paise reconciliation drift | Phase 6 |
| **Dual Finance confirmation on settlement** | Architecture §14 & PRD §7.4 | Mandatory 2-person Finance vs. single Finance + Admin | Require distinct authorised recorder and confirmer. Block confirmation if no separate authorised actor exists. | Self-confirmed fraudulent settlement | Phase 6 |
| **Signed-export issuer & Ed25519 verifier** | Conditional future capability | Defer vs. implement in Phase 3+ | Defer until an ERP partner/issuer is approved | Unused crypto complexity | Phase 3+ / 8 |
| **Supabase region, residency & backups** | Architecture §20 | Free dev → paid pilot with PITR | Require paid PITR + Storage backup before real pilot | Data loss on free-tier pause/no-PITR | Pilot |

### 35.1 Mandatory Implementation Acceptance Gates (`IG-01`–`IG-07`)

Recorded from the Final Independent Schema v0.9 Review. These gates are mandatory acceptance criteria for their respective implementation phases and must not be marked complete until verified in PostgreSQL/runtime tests:

| Gate ID | Gate Name | Mandatory Acceptance Requirement | Required Phase |
| :--- | :--- | :--- | :---: |
| **IG-01** | **Fail-closed expiry evaluation** | `eval_expiry_condition(...)` must fail closed (`UNCONFIGURED` / ineligible) if an invalid `EXACT_DATE` batch has a missing or null `interpreted_expiry_date`; never establish valid or saleable stock. | Phase 3 |
| **IG-02** | **Business-date rollover under lock** | An expiry-sensitive command waiting for locks across organisation-local midnight must re-evaluate `org_local_business_date` after acquiring locks and must not authorise an invalid operation using an obsolete transaction-start date. | Phase 3 |
| **IG-03** | **Deferred idempotency completeness** | The `DEFERRABLE INITIALLY DEFERRED` trigger on `idempotency_records` must inspect the **final persisted row state** at commit (not only the initial insert's `ACQUIRED` state) so finalized acquisitions pass and unfinished `ACQUIRED` claims fail at commit. | Phase 2 |
| **IG-04** | **Immutable idempotency identity** | The `ACQUIRED → FINALIZED` update must prohibit simultaneous modification of `organisation_id`, `actor_id`, `command_name`, `idempotency_key`, `payload_hash`, or `recorded_at`. | Phase 2 |
| **IG-05** | **Sensitive disclosure completeness & FK/migration audit** | Define complete fixed reader field allowlists and execution-role grants (`§26.2`), covering indirect disclosure through financial attribution, audit, risk, import, and relationship-access surfaces; prove raw Data API queries, alternate views, relationship embedding, and Realtime cannot bypass them; complete exhaustive FK-target, nullable-reference, and migration dependency audit before DB implementation approval. | Phase 2 |
| **IG-06** | **Mixed discrepancy outcomes** | Define and verify the final aggregate outcome for `transfer_discrepancies` resolved through a mixture of late receipts, source returns, and confirmed loss, preserving exact posting-level attribution (`§18`) and keeping the discrepancy open until `Q_unresolved = 0`. | Phase 5 |
| **IG-07** | **Unconfigured month/year supplier-return blocking** | Prove that unconfigured `MONTH_YEAR` expiry blocks new expiry-dependent supplier-return and other applicable actions, while preserving permitted physical custody close-out of already-dispatched stock. | Phase 3 |

---

## 36. Known Limitations and Non-Goals

- **Approved design baseline (not yet implemented):** This document is the **Approved Design Baseline** (`v0.9`, subject to `§§35–35.1` implementation gates). It creates no SQL migrations, database tables, functions, triggers, or RLS policies.
- **No runtime or security proof:** No database validation, concurrency stress testing, or RLS penetration testing has been performed.
- **No signed-source verifier:** `signed_export_issuers` defines the future hook only; no cryptographic verification code exists.
- **No regulatory certification:** The proposed design specifies the PRD safety and audit guardrails. Regulatory compliance requires separate review.
- **Open decisions respected:** Unresolved product, financial, and operational decisions in §35 remain explicitly open for project-owner approval prior to their gated phases.

---

*End of SCHEMA v0.9*
