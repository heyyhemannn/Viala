# docs/PRD.md — Product Requirements Document

> **Document**: Product Requirements Document
> **Version**: 0.9
> **Status**: Approved (v0.9 requirements baseline — 1 December 2026)
> **Product brand**: Undecided
> **Repository / project label**: Viala (temporary working name — not a confirmed commercial brand)
> **Last updated**: 30 November 2026
> **Classification**: Planning document. All capabilities marked **[PROPOSED]** are under design and have not been implemented. Nothing in this document may be treated as a claim that features are live, commercially validated, or regulatory-certified.
> **Authority**: This document is the source of truth for product scope, user roles, business rules, workflows, and acceptance criteria. `docs/ARCHITECTURE.md` and `docs/SCHEMA.md` derive from decisions made here. If those documents conflict with this PRD, the conflict must be identified, escalated, and resolved — not silently resolved by either document.

---

## Change History

| Version | Date | Summary |
| :--- | :--- | :--- |
| 0.1 | 30 Nov 2026 | Initial PRD — product hypothesis, 7 modules, business rules, 26 sections |
| 0.2 | 30 Nov 2026 | Comprehensive revision: separated inventory state dimensions; corrected expiry handling; reworked exposure calculations; expanded import semantics; clarified approval thresholds; added resolution option evaluation, outcome model, transfer lifecycle, supplier claim lifecycle, notifications, onboarding, non-functional requirements, glossary, and data governance; incorporated all 5 confirmed decisions; expanded acceptance criteria and success metrics |
| 0.3 | 30 Nov 2026 | Targeted consistency corrections: defined quantity ledger model; separated financial write-off from inventory disposition; resolved expired-stock reservation gap; corrected at-risk quantity algorithm to produce units; fixed SNAPSHOT duplicate/zero-quantity/replay rules; explicitly separated resolution case lifecycle from supplier claim and financial reconciliation; fixed risk category threshold overlap; added deterministic permission-resolution algorithm; clarified recovery rate denominator; expanded supplier claim lifecycle rules; added Phase 7 minimum reporting acceptance criteria |
| 0.4 | 30 Nov 2026 | Narrow consistency pass: defined sequential cumulative FEFO algorithm with worked examples and reservation-exposure rules; separated import file identity, job identity, and idempotency keys with mode-specific replay rules; unified permission & branch-access policy across §§6, 7, 24, and 32; separated current quantity allocation from historical movement outcomes and physical disposition; fixed case lifecycle (`COMPLETED` terminal, physical outcome decoupled from claim initiation); separated claim-level aggregate status from individual credit-note status and cash settlement vs. credit application; clarified financial write-off recognition & post-write-off recovery; reconciled import atomicity rules; fixed footer and glossary |
| 0.5 | 30 Nov 2026 | Targeted 7-item correction pass: separated Natural-Sale At-Risk Quantity from Pending-Resolution Quantity in FEFO reporting (§15.1, §18.3, §31.2); separated branch physical on-hand (`AVAILABLE + RESERVED`) from `IN_TRANSIT` inventory and defined exact dispatch/receipt transitions (§10.2, §10.3A, §16.3, §33); replaced linear role-ranking with per-action permission intersection `P_effective(a, b) = P_organisation(a) ∩ P_branch(a, b)` (§6.1, §7.5); added mandatory `source_snapshot_effective_at` timestamp and Stale-Conflict Reconciliation Report rules (§22.10, §22.11); derived individual credit-note status from financial event totals (`ISSUED`, `PARTIALLY_RECOVERED`, `FULLY_RECOVERED`, `VOIDED`) (§13.2); clarified that supplier approval alone never reverses a write-off (§21.3); distinguished `Submitted Claim Recovery Rate` vs. `Approved Claim Recovery Rate` (§21.2, §31.4); clarified §14.1 `reopened` audit event scope |
| 0.6 | 30 Nov 2026 | Comprehensive QA & readiness pass: separated three mutually disjoint risk measures (`Natural-Sale At-Risk`, `Pending-Resolution`, `Expired Unresolved`) with 6 reservation/expiry examples (§18.3); unified `SNAPSHOT` timestamp provenance, 5-min future-date rejection, and stale-override policy (§22.2, §22.10); added explicit destination-side transfer conservation, linked batch creation, and partial-receipt/transit-loss custody (§10.3A, §12.8); aligned Branch Physical, Reserved, and Organisation-Owned Cost Exposure (§18.2, §31.2); defined `AGAINST_CREDIT_NOTE` vs. `DIRECT_CLAIM` cash settlement rules (§13.2, §21.2); bounded compensating write-off recovery adjustments to prior written-off balances (§21.3); fixed Phase 6 claim-creation acceptance rule (§30); added 15 end-to-end Verification Test Scenarios (§35) |
| 0.7 | 30 Nov 2026 | Final readiness pass resolving all 4 P0 and 15+ P1 findings: separated `AVAILABLE` physical allocation from derived `Sale_Eligible` (§§10.2, 16.3, 16.5, 27); converted Quality Condition to non-exclusive coexisting flags (§16.2); protected `RESERVED` quantities against imports/adjustments with numerical cases A–C (§§10.4, 22.2); enforced `TRANSFER_IN` destination safety & post-dispatch `TRANSFER_RETURN_OUT`/`IN` (§§10.3, 10.3A, 12.8); made movement ledger authoritative (§10.2); moved import mode to job-level, added `ZERO_BALANCE` lifecycle, and added `canonical_adjustment_hash` (§§22.2–22.10); added claim quantity allocation invariant (§13.4); corrected ₹10,000 credit/cash example (§21.2); blocked voiding of credit notes with confirmed events (§13.2); bounded recovery allocation across write-offs (`RE-2` cap, §21.3); aligned Procurement vs. Finance permissions & journeys (§§6.6, 7.3, 29.2); guaranteed reservation release on `COMPLETED` cases (§12.5); defined fail-safe interim rules for open decisions & controlled expiry corrections (§§16.1, 17.3); expanded granular financial audit events (§14.1); added no-patient-data boundary (§25.2); corrected metric denominators (§§31.3–31.4); expanded §35 to 33 verification scenarios |
| 0.8 | 30 Nov 2026 | Consolidated readiness pass resolving all 3 P0 and 9 P1 findings: added `SUPPLIER_RETURN_IN_TRANSIT` custody state, dispatch/receipt/discrepancy/return-to-branch movements, and 7 numerical examples (§§10.3, 10.3A, 16.3, 18.2, 19.4); replaced `eligible_batch_quantity` with `claimable_entitlement(batch_id)` independent of branch physical on-hand and prevented re-claiming physically returned units after rejection (§13.4); distinguished `VERIFIED_SOURCE_METADATA` vs. `USER_DECLARED` snapshot provenance and blocked automatic clearance for unverified timestamps (§22.10); separated `LOST_IN_TRANSIT` (`TRANSFER_LOSS_RECORDED`) from `DISPOSAL` (§§10.3A, 12.8, 16.4); added 4-part recovery-to-write-off lineage constraint (§21.3); fixed `Supplier claim batch coverage (%)` metric (§31.4); aligned `ZERO_BALANCE` to require `Physical = 0 AND IN_TRANSIT = 0 AND SUPPLIER_RETURN_IN_TRANSIT = 0` (§§22.2, 33); added `COMPLETED_WITH_REJECTIONS` to §22.11; made saleability quantity-aware via `Saleable_Quantity` (§§10.2, 16.5); made expiry correction auto-apply `AWAITING_INSPECTION` (§16.1); defined close-out transfer rules for disabled branches (§§9.4, 12.8); scoped Procurement Analyst journey to assigned branches (§29.2); updated & expanded §35 to 40 verification scenarios |
| 0.9 | 30 Nov 2026 | Reconciled supplier-return custody, claim quantity lineage, snapshot provenance, inventory exposure, batch lifecycle, supplier-return case completion, and the fixed MVP valuation basis. Updated acceptance criteria, verification scenarios, and invariant traceability. |

---

## Table of Contents

1. [Purpose and Scope](#1-purpose-and-scope)
2. [Product Hypothesis](#2-product-hypothesis)
3. [Product Goals and Non-Goals](#3-product-goals-and-non-goals)
4. [What This Product Is Not](#4-what-this-product-is-not)
5. [Intended Customer Segments](#5-intended-customer-segments)
6. [User Personas and Roles](#6-user-personas-and-roles)
7. [Permission Model](#7-permission-model)
8. [Organisation and Branch Model](#8-organisation-and-branch-model)
9. [Module 1 — Organisation Management and Onboarding](#9-module-1--organisation-management-and-onboarding)
10. [Module 2 — Inventory Management](#10-module-2--inventory-management)
11. [Module 3 — Inventory Intelligence](#11-module-3--inventory-intelligence)
12. [Module 4 — Resolution Workflow](#12-module-4--resolution-workflow)
13. [Module 5 — Supplier Claims and Reconciliation](#13-module-5--supplier-claims-and-reconciliation)
14. [Module 6 — Audit and History](#14-module-6--audit-and-history)
15. [Module 7 — Reporting and Analytics](#15-module-7--reporting-and-analytics)
16. [Business Rules — Inventory State Dimensions](#16-business-rules--inventory-state-dimensions)
17. [Business Rules — Expiry Date Handling](#17-business-rules--expiry-date-handling)
18. [Business Rules — Inventory Exposure and Risk Calculations](#18-business-rules--inventory-exposure-and-risk-calculations)
19. [Business Rules — Resolution Eligibility](#19-business-rules--resolution-eligibility)
20. [Business Rules — Approval and Authorisation](#20-business-rules--approval-and-authorisation)
21. [Business Rules — Financial Reconciliation](#21-business-rules--financial-reconciliation)
22. [Data Import Requirements](#22-data-import-requirements)
23. [Notifications and Task Escalation](#23-notifications-and-task-escalation)
24. [Non-Functional Requirements](#24-non-functional-requirements)
25. [Data Governance and Privacy](#25-data-governance-and-privacy)
26. [Edge Cases and Error Conditions](#26-edge-cases-and-error-conditions)
27. [Medicine Safety Rules — Non-Negotiable](#27-medicine-safety-rules--non-negotiable)
28. [Out-of-Scope — Initial MVP](#28-out-of-scope--initial-mvp)
29. [User Journeys](#29-user-journeys)
30. [Acceptance Criteria by Phase](#30-acceptance-criteria-by-phase)
31. [Success Metrics and Baselines](#31-success-metrics-and-baselines)
32. [Open Decisions and Unresolved Questions](#32-open-decisions-and-unresolved-questions)
33. [Glossary and Definitions](#33-glossary-and-definitions)
34. [Dependencies and Assumptions](#34-dependencies-and-assumptions)
35. [Verification Test Scenarios](#35-verification-test-scenarios)
36. [Canonical Domain Invariants and Traceability Matrix](#36-canonical-domain-invariants-and-traceability-matrix)

---

## 1. Purpose and Scope

This document defines:

- What the platform does and why it is worth building.
- Who uses it and what they are authorised to do.
- The detailed functional modules and their rules.
- Business logic governing inventory state dimensions, expiry handling, risk calculations, resolution eligibility, approvals, and financial reconciliation.
- What is explicitly out of scope.
- Acceptance criteria for each implementation phase, written as product-behaviour tests.
- Metrics to evaluate product outcomes.
- Open decisions that require resolution before the relevant phase begins.

This document does **not** define database table structures (see `docs/SCHEMA.md`), technology choices (see `docs/STACK.md`), or implementation tasks (see `docs/TASKS.md`).

---

## 2. Product Hypothesis

Pharmacies, hospital pharmacies, and multi-branch healthcare networks frequently hold medicine inventory that is at risk of expiry, moving slower than expected, or otherwise requiring an operational decision before losses become unavoidable.

The challenge is not simply identifying these batches. The larger challenge is:

1. Determining what can legitimately and practically be done.
2. Evaluating whether the specific action is eligible given supplier contracts, internal policy, and applicable regulation.
3. Creating a traceable case, obtaining human approval, and coordinating execution.
4. Recording the actual financial and operational outcome — separately from what was proposed or submitted.

**The platform aims to guide teams through:**

```
Inventory Visibility
  → Risk Identification (with explanation)
    → Eligibility Assessment (against documented rules)
      → Resolution Options Evaluation
        → Resolution Case + Human Approval
          → Execution Tracking
            → Outcome Reconciliation
              → Audit History
```

**Key unit of product value:** A *resolved inventory batch*, not an alert generated.

**Commercial validation status:** Not yet validated. No confirmed paying customers, revenue, partnerships, or ROI statistics are claimed. This product concept is a hypothesis to be validated during the pilot phase.

---

## 3. Product Goals and Non-Goals

### 3.1 Product Goals

| Goal | Description |
| :--- | :--- |
| Inventory visibility | Give pharmacy teams a clear view of their batch-level inventory across branches |
| Risk identification | Flag batches requiring attention with documented, explainable reasons |
| Option evaluation | Present eligible, ineligible, and unknown resolution options with supporting evidence |
| Coordinated resolution | Enable structured case creation, approval, task assignment, and execution |
| Outcome reconciliation | Record actual financial and operational outcomes separately from proposals |
| Audit integrity | Preserve a complete, tamper-resistant history of all material actions |
| Data discipline | Expose missing or unreliable data rather than silently estimating it |

### 3.2 Non-Goals for the Initial MVP

The following are explicitly not goals for the initial MVP:

- Replacing any existing pharmacy POS, ERP, billing, or dispensing system.
- Generating alerts without coordinating resolution.
- Automating regulated or financially consequential decisions.
- Providing clinical decision support of any kind.
- Claiming financial recovery before it is confirmed.
- Presenting AI-generated output as a substitute for human authorisation.
- Achieving 100% coverage of all possible pharmacy workflows in the first release.

---

## 4. What This Product Is Not

| Excluded Capability | Reason |
| :--- | :--- |
| Pharmacy POS / billing system | Out of scope; existing systems handle dispensing |
| Prescription management | Requires separate regulatory and clinical oversight |
| Clinical decision support | Platform makes no clinical judgements |
| Medicine substitution recommendations | Clinical responsibility; outside product scope |
| Patient-facing application | No patient data or interactions in MVP |
| Open medicine marketplace | Not approved for MVP; requires regulatory assessment |
| NGO donation marketplace | Not approved for MVP |
| Emergency medicine delivery | Outside product scope |
| Autonomous supplier negotiation | All decisions require human authorisation |
| Automatic financial transactions | No autonomous payments or credits |
| AI-led regulated decisions | AI may assist but must not decide |
| Automatic price changes | Pricing decisions require human action |
| Flash-sale automation | Human-initiated only |
| Unsupported ERP/POS integrations | Phase 8+; requires separate approval |
| Advanced ML forecasting without validated data | Not permitted before pilot data exists |

Any proposed addition to this list requires explicit product approval and a PRD amendment.

---

## 5. Intended Customer Segments

**[PROPOSED — Requires Commercial Validation. Open Decision — See Section 32]**

**Confirmed Decision**: All candidate customer segments remain open until customer discovery is completed. No segment has been designated as the confirmed first priority.

| Segment | Description | Discovery Status |
| :--- | :--- | :--- |
| Multi-branch retail pharmacy chains | Operators with 2+ branches and centralised inventory oversight | Hypothesis — not validated |
| Hospital pharmacy networks | Hospital groups managing multiple pharmacy departments or stores | Hypothesis — not validated |
| Standalone pharmacies with complex inventory | High-volume single-location pharmacies with diverse product categories | Hypothesis — not validated |
| Pharmacy distributors / stockists | Potential future scope | Not part of initial MVP |

No customer interviews, partnerships, adoption statistics, or revenue projections are claimed. These segments are hypotheses to be tested during structured customer discovery before any ICP (ideal customer profile) is confirmed.

Workflows that may differ by customer type must be explicitly identified in feature design and kept configurable where practical.

---

## 6. User Personas and Roles

### 6.1 Role Definitions — [PROPOSED]

**[PROPOSED — Final role names, hierarchy, and permissions must be approved before Phase 2 schema design.]**

The platform supports both organisation-level roles and branch-level roles.

**Confirmed Decision**: Both organisation-level and branch-level role assignments are supported. Effective permission for any action at a branch is determined by **per-action permission intersection** (`P_effective(a, b) = P_organisation(a) ∩ P_branch(a, b)`): the organisation-level role sets the maximum permission ceiling, and branch-level assignments or explicit denials can only narrow permissions per action — never expand them. See Section 7.5 for the authoritative rule. Ambiguous combinations must never accidentally grant access.

---

### 6.2 Organisation Owner

**Who**: The person who registers or controls the organisation account.

**Responsibilities**:
- Creates and configures the organisation.
- Manages billing and subscription (future scope).
- Has full access to all organisation settings.
- Can assign and revoke Organisation Administrator access.
- Can transfer ownership to another verified member.
- Can initiate organisation deactivation.

**Key constraints**:
- There must always be at least one active Owner per organisation.
- If the only Owner becomes inactive, an Administrator must be able to initiate an emergency access process (procedure to be defined).
- Credentials must not be shared.
- Owner membership may not be deactivated while they are the sole Owner.

---

### 6.3 Organisation Administrator

**Who**: A senior administrator designated by the Organisation Owner.

**Responsibilities**:
- Manages branch/location setup.
- Manages user memberships and role assignments.
- Configures organisation-level settings (supplier terms, approval thresholds, near-expiry windows).
- Accesses all operational modules across all branches.
- Approves cases above the Manager threshold.

**Key constraints**:
- Cannot elevate their own permissions to Owner level.
- Cannot access other organisations' data.
- Cannot approve their own resolution cases.

---

### 6.4 Branch / Pharmacy Manager

**Who**: The person responsible for one or more pharmacy branches.

**Responsibilities**:
- Reviews inventory risk assessments for assigned branch(es).
- Opens resolution cases.
- Approves cases within their configured threshold.
- Assigns tasks to pharmacists and inventory staff.
- Reviews reports for managed branches.

**Key constraints**:
- Scoped to assigned branches unless Administrator extends access.
- Cannot approve actions above their configured threshold.
- Cannot approve their own cases.

---

### 6.5 Pharmacist / Inventory Staff

**Who**: Authorised staff who perform day-to-day inventory tasks.

**Responsibilities**:
- Views inventory and risk assessments for assigned branch.
- Updates case information and uploads supporting evidence.
- Marks assigned tasks as completed.
- Records inventory movements as directed.

**Key constraints**:
- Cannot approve their own tasks or cases.
- Cannot access branches they are not assigned to.
- Cannot open supplier claims directly (requires Manager+ authorisation).
- Cannot approve resolution cases.

---

### 6.6 Procurement / Inventory Analyst

**Who**: Staff responsible for supplier relationships and stock planning.

**Responsibilities**:
- Reviews supplier terms and return window records.
- Identifies batches eligible for supplier return.
- Coordinates claim preparation, submission, and supplier acknowledgement (`CLAIM_ACKNOWLEDGED`).
- Monitors inventory import quality.

**Key constraints**:
- Cannot approve resolution cases.
- Cannot modify inventory records directly.
- Cannot record supplier approval/rejection outcomes, credit notes, credit applications, cash settlements, claim closures, or financial write-offs (Finance / Admin+ only).

---

### 6.7 Finance / Accounts User

**Who**: Finance team member responsible for supplier credit reconciliation.

**Responsibilities**:
- Views submitted supplier claims.
- Records supplier responses (approved, rejected, partially approved).
- Records actual credit settlements.
- Generates financial reconciliation reports.

**Key constraints**:
- Read-only access to inventory and cases.
- Write access only to claim status and financial settlement fields.
- Cannot approve their own submitted claims.

---

### 6.8 Viewer / Auditor

**Who**: Internal or external auditor with read-only access.

**Responsibilities**:
- Views authorised inventory, cases, audit logs, and reports within configured scope.
- Cannot create, modify, or delete any record.

**Key constraints**:
- Strictly read-only.
- Access scope must be explicitly configured per organisation.

---

## 7. Permission Model

**[PROPOSED — Final matrix to be approved before Phase 2]**

### 7.1 Enforcement Levels

Permissions are enforced at three independent levels. All three must be implemented:

1. **Server-side** — API route validates authenticated session and organisation membership before processing any request.
2. **Database-level** — PostgreSQL Row Level Security restricts all queries to the user's organisation and branch scope. This is the last-resort safety boundary.
3. **Business-rule level** — Domain logic checks role-specific authorisation before executing state changes.

**Frontend UI visibility is not a security boundary.** Hiding a button is not equivalent to enforcing a permission.

### 7.2 Membership and Branch Access Rules

- A user can belong to multiple organisations with separate roles in each.
- A user has an organisation-level role that governs organisation-wide access.
- A user can also have branch-level role overrides for specific branches.
- Removing a user from one organisation does not affect their membership in other organisations.
- Organisation membership deactivation and branch access revocation are independent of the user's global authentication account.
- Deactivated members cannot access the organisation but their historical records are preserved and attributable.

### 7.3 Permission Matrix (Draft)

| Action | Owner | Admin | Manager | Pharmacist | Procurement | Finance | Viewer |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| Manage organisation settings | ✅ | ✅ | — | — | — | — | — |
| Transfer ownership | ✅ | — | — | — | — | — | — |
| Manage users & roles | ✅ | ✅ | — | — | — | — | — |
| Manage branches | ✅ | ✅ | — | — | — | — | — |
| Configure approval thresholds | ✅ | ✅ | — | — | — | — | — |
| Configure supplier terms | ✅ | ✅ | ✅ | — | ✅ | — | — |
| View inventory (branch-scoped) | ✅ | ✅ | ✅ | ✅ | ✅ | 👁 | 👁 |
| Import inventory | ✅ | ✅ | ✅ | ✅ | ✅ | — | — |
| Adjust inventory (manual) | ✅ | ✅ | ✅ | — | — | — | — |
| View risk assessments | ✅ | ✅ | ✅ | ✅ | ✅ | 👁 | 👁 |
| Open resolution case | ✅ | ✅ | ✅ | — | — | — | — |
| Assign tasks | ✅ | ✅ | ✅ | — | — | — | — |
| Complete tasks | ✅ | ✅ | ✅ | ✅ | ✅ | — | — |
| Approve cases (at / above threshold) | ✅ | ✅ | — | — | — | — | — |
| Approve cases (below threshold) | ✅ | ✅ | ✅ | — | — | — | — |
| Submit supplier claims | ✅ | ✅ | ✅ | — | ✅ | — | — |
| Record supplier acknowledgement | ✅ | ✅ | ✅ | — | ✅ | ✅ | — |
| Record supplier approval / rejection outcome | ✅ | ✅ | — | — | — | ✅ | — |
| Record credit notes, credit applications & cash settlements | ✅ | ✅ | — | — | — | ✅ | — |
| Approve partial claim closure / record write-off | ✅ | ✅ | — | — | — | ✅ | — |
| Approve disposal | ✅ | ✅ | ✅ (threshold) | — | — | — | — |
| Record disposal completion | ✅ | ✅ | ✅ | ✅ | — | — | — |
| View reports | ✅ | ✅ | ✅ | — | ✅ | ✅ | 👁 |
| View audit log | ✅ | ✅ | ✅ | — | — | ✅ | 👁 |

*(👁 = read-only within authorised scope)*

> **Important**: This matrix is a planning draft. Final permissions must be reviewed and approved in the Phase 2 planning step before implementation begins.

### 7.4 Separation of Duties — Required Controls

The following actions must enforce separation of duties. The system must prevent the same user from performing both roles in the same action:

| Action | Preparer | Approver |
| :--- | :--- | :--- |
| Resolution case | Case opener | Different authorised approver |
| Inventory adjustment | Adjustment recorder | Manager+ reviewer |
| Disposal | Disposal recorder | Different Manager+ approver |
| Supplier claim submission | Claim preparer | Finance or Admin to record outcome |
| Credit settlement entry | Finance user entering | Separate Finance or Admin confirming |

### 7.5 Authoritative Permission & Branch-Access Policy

**[Revised in v0.5 — replaced linear role-ranking with per-action permission intersection]**

One authoritative policy governs all organisation and branch access, enforced identically at the server API boundary and PostgreSQL RLS layer. Because roles such as `Manager` and `Finance` grant different non-overlapping permissions (rather than forming a single linear hierarchy), effective access is evaluated **per action `a` at branch `b`**, not by picking one "more restrictive role":

```
P_effective(a, b) = P_organisation(a) ∩ P_branch(a, b)
```

Where:
- `a` is the requested action (from the Permission Matrix in Section 7.3).
- `b` is the requested branch (for branch-scoped actions).
- `P_organisation(a)` is whether the user's active **organisation-level role** permits action `a` (the maximum permission ceiling).
- `P_branch(a, b)` is the user's **branch-level permission** for action `a` at branch `b`.
- **Explicit denials always take precedence:** an explicit `DENY` on `(user, branch)` or `(user, branch, action)` overrides any `ALLOW`.

**Branch-level permission evaluation rules:**
1. **Active membership required**: If the user's organisation membership is suspended or deactivated, `P_effective(a, b) = DENY` immediately for all actions and branches.
2. **How absence of a branch record vs. explicit restriction works**:
   - **`Owner` and `Administrator`**: Absence of a branch record grants implicit access to all active branches (`P_branch(a, b) = ALLOW` for all `a`), **unless** an explicit **branch restriction / override record** exists on `(user, branch)` narrowing specific actions or denying access to branch `b`.
   - **`Manager`, `Pharmacist`, `Procurement`, `Finance`, `Viewer`**: Absence of an explicit active branch assignment means `P_branch(a, b) = DENY` for all actions at branch `b` (deny by default).
3. **Branch role intersection**: If a branch assignment specifies a branch role `R_branch`, then `P_branch(a, b)` permits action `a` only if `R_branch` permits `a` in Section 7.3. Because `P_effective(a, b) = P_organisation(a) ∩ P_branch(a, b)`, a branch role can **only narrow** permissions per action and can **never** grant an action that the user's organisation role does not permit (e.g., an org-level `Manager` with a branch-level `Finance` assignment cannot record settlements if org `Manager` lacks settlement permission, nor approve cases at that branch if branch `Finance` lacks approval permission).
4. **Multiple branch memberships**: Each branch `b` is evaluated independently via `P_effective(a, b)`. Permissions at Branch A grant zero access at Branch B.
5. **Organisation & branch role changes**: Lowering a user's organisation-level role immediately narrows `P_organisation(a)` across all branches via intersection. Branch role changes take effect immediately.
6. **Membership lifecycle & immediate revocation**:
   - Organisation membership suspended or removed → immediate denial of all access to that organisation; historical records remain attributable.
   - Branch membership suspended or removed → immediate denial of access to that branch; other assigned branches remain unaffected.
   - Branch deactivated → no new imports, cases or ordinary movements. Existing history remains visible within authorised scope. The limited close-out rules in §§9.4, 12.8 and 19.4 still apply, subject to effective permissions.
   - Revoked access must **never** persist through stale client state, cached UI permissions, or previously issued application tokens.
7. **Cross-organisation membership**: A user may belong to multiple organisations with different roles and branch assignments. Permissions in Organisation A grant zero access or visibility in Organisation B.
8. **Conservative conflict handling**: Any ambiguous or conflicting configuration is rejected at setup time and resolves to `DENY` at access time.

---

## 8. Organisation and Branch Model

**[PROPOSED]**

### 8.1 Hierarchy

```
Organisation (Tenant)
├── Branches / Locations (1 or more)
│   ├── Users (assigned to one or more branches with a role)
│   ├── Inventory Batches (scoped to branch)
│   ├── Import Jobs (file → validated records per branch)
│   ├── Risk Assessments (per batch)
│   └── Resolution Cases (per branch)
├── Medicine Product Catalogue (organisation-wide)
├── Supplier Terms (organisation-wide)
├── Approval Configurations (organisation-level thresholds)
└── Audit Logs (organisation-wide)
```

### 8.2 Isolation Rules

1. An organisation is a fully isolated tenant. No data crosses organisation boundaries under any workflow.
2. A branch belongs to exactly one organisation.
3. A user can belong to multiple organisations with separate, independent roles in each.
4. A user can be assigned to multiple branches within one organisation.
5. Inventory, cases, and import records are always branch-scoped.
6. Product catalogue and supplier terms are organisation-scoped (shared across branches).
7. Audit logs capture the user, their organisation, and their branch context.
8. Disabling a branch preserves its historical records but prevents new imports, cases, and movements from being created for that branch.

---

## 9. Module 1 — Organisation Management and Onboarding

**[PROPOSED]**

### 9.1 Onboarding Journey

The intended onboarding flow for a new organisation:

1. **Organisation registration** — Owner provides organisation name, country, and timezone.
2. **Owner account verification** — Supabase Auth verifies the owner's email and identity.
3. **Organisation configuration** — Owner sets currency, near-expiry threshold, and approval threshold(s). The platform applies the fixed MVP valuation basis in §9.3.
4. **Branch creation** — At least one branch must be created before inventory can be imported.
5. **Member invitations** — Invitations sent by email, specifying role and branch scope.
6. **Role assignment** — Invited users accept and are assigned their configured role.
7. **Supplier configuration** — Supplier terms entered for applicable suppliers.
8. **Inventory import** — First import file uploaded and validated.
9. **Import validation** — Results reviewed and any rejected rows corrected.
10. **Initial risk assessment** — Risk assessments run against imported batches.

### 9.2 Organisation Registration

- An Organisation Owner creates the organisation with a name, country, timezone, and optional description.
- The system assigns a unique organisation ID.
- The owner is automatically the first member with the Owner role.
- No inventory or cases can be created before at least one branch is configured.

### 9.3 Organisation Configuration

Required configuration before the platform can operate for an organisation:

| Setting | Description | Configurable |
| :--- | :--- | :--- |
| Country | Country of operation | At registration |
| Timezone | Business timezone for date calculations | At registration; never inferred from browser |
| Currency | Default currency for financial records | At registration |
| Near-expiry threshold | Days before expiry at which a batch is flagged | Per organisation (min: 14 days, max: 180 days, default: 90 days) |
| Approval threshold | Monetary value above which Administrator approval is required | Per organisation; no default |
| Inventory valuation basis | Documented batch-level purchase cost per unit. Missing cost remains null. | Fixed for MVP. Alternative valuation methods are future scope. |
| Data retention policy | How long records are retained | Per organisation; subject to open decision |

Country, currency, and timezone must be explicitly configured. They must not be silently assumed from the user's browser locale.

### 9.4 Branch / Location Management

- Administrators create branches with a name, address, and optional identifiers.
- Branches can be enabled or disabled (disabled branches retain historical data but accept no new activity).
- Each branch has a unique identifier within the organisation.
- Disabling a branch with open cases preserves those cases; new cases cannot be opened for a disabled branch.
- **In-transit transfers when a branch is disabled (P1-08):** If either the source or destination branch is disabled while an existing transfer is `IN_TRANSIT`, all **new** ordinary operations on the disabled branch remain blocked, **but** minimum authorised close-out actions (`TRANSFER_IN` receipt confirmation, `TRANSFER_RETURN_OUT` / `TRANSFER_RETURN_IN`, or Administrator+ rerouting / transit-loss reconciliation) remain permitted so inventory is never stranded in transit.

### 9.5 User Management

- Users are invited by email.
- An invitation specifies the organisation-level role and branch scope.
- Users must authenticate through Supabase Auth before accepting an invitation.
- Administrators can deactivate organisation membership (deactivated members cannot access the organisation but their records are preserved).
- Deactivating a user's membership in one organisation must not affect their access to other organisations.
- Users cannot change their own role or branch scope.
- Role and branch assignment changes are logged in the audit trail.

### 9.6 Role Configuration

- Administrators assign roles from the approved role list.
- A Manager's approval threshold (maximum value they can independently approve) is configured at the organisation level, not per user.
- Branch-level overrides are configured per user per branch.
- Changes to role or branch assignments are logged.

---

## 10. Module 2 — Inventory Management

**[PROPOSED]**

### 10.1 Medicine Product Catalogue

- The product catalogue is maintained at the organisation level.
- A product record includes: generic name, brand name(s), form (tablet, capsule, injection, etc.), strength, unit of measure, therapeutic category, controlled-substance flag.
- Products are referenced by batches across all branches.
- Products cannot be deleted if active batches reference them (soft-delete with preservation).

### 10.2 Batch Records

Each inventory batch captures batch-level information at the time of import or creation. Fields must not be silently defaulted when missing.

**Core fields:**

| Field | Required | Notes |
| :--- | :---: | :--- |
| Medicine product reference | ✅ | Links to product catalogue |
| Batch number | ✅ | As per manufacturer label |
| Manufacturing date | — | Required when available |
| Expiry source value | ✅ | The original value from the source document or label |
| Expiry precision | ✅ | `EXACT_DATE` or `MONTH_YEAR` (see Section 17) |
| Expiry date (interpreted) | ✅ | Derived from source value per Section 17 rules |
| Physical quantity on hand | ✅ | **Derived projection** from movement ledger (`AVAILABLE + RESERVED`; excludes all off-branch custody states in §10.3A). Not independently writable. |
| Saleable quantity (`Saleable_Quantity`) | ✅ | **Derived projection** under §16.5. Counts eligible `AVAILABLE` portions with no incompatible commitment. |
| Unit of measure | ✅ | Must match product definition |
| Purchase cost per unit | — | Required for exposure calculations; explicitly null if missing |
| Selling price per unit | — | Optional |
| Branch / location | ✅ | Where the batch is physically stored |
| Shelf / storage location | — | Aisle, rack, or bin identifier |
| Supplier / vendor reference | — | Links to supplier record |
| Import job reference | ✅ | Traces back to the source file |
| Expiry condition | ✅ | See Section 16.1 — system-managed dimension |
| Quality / regulatory condition | ✅ | See Section 16.2 — independent dimension; set by authorised action |
| Created at | ✅ | System timestamp |
| Last modified at | ✅ | System timestamp |

> **Important — authoritative quantity source [v0.7]:** The **inventory movement ledger** (Section 10.3) is the single authoritative source of truth for all batch quantities. Any aggregate quantity fields on a batch record (`Physical quantity on hand`, `AVAILABLE`, `RESERVED`) are **derived projections / controlled balances** updated atomically with movement records — never independent writable fields. Every movement record must capture the allocation deltas (source and destination custody or terminal state, per-state deltas, and the exact quantity portions affected) needed to reconstruct the ledger state at any point in time.

### 10.3 Inventory Movements

Every change to a batch quantity creates an inventory movement record. No quantity change may occur without a traceable movement record.

| Movement Type | Description |
| :--- | :--- |
| `IMPORT_INITIAL` | Quantity set from an initial import |
| `IMPORT_SNAPSHOT_RECONCILE` | Quantity adjusted from a snapshot import reconciliation |
| `IMPORT_ADJUSTMENT_DELTA` | Quantity changed by an adjustment import |
| `MANUAL_ADJUSTMENT` | Manual quantity correction with authorised reason |
| `RESERVE` | Quantity reserved for an approved resolution case |
| `RESERVE_RELEASE` | Reservation released (case cancelled, rejected, or completed) |
| `TRANSFER_OUT` | Moves source `RESERVED` portions to `IN_TRANSIT` on authorised physical dispatch |
| `TRANSFER_IN` | Quantity receipt-confirmed at destination branch (reduces `IN_TRANSIT`; increases destination physical on-hand `AVAILABLE`) |
| `TRANSFER_RETURN_OUT` | Dispatched stock rejected/refused by destination branch, returning from transit toward source branch (linked to `original_transfer_id`) |
| `TRANSFER_RETURN_IN` | Returned stock receipt-confirmed back at source branch (reduces `IN_TRANSIT`; restores source physical on-hand `AVAILABLE` with any applicable restriction flags) |
| `TRANSFER_IN_DISCREPANCY` | Dispatched transfer quantity not received at destination (shortage, damage, or loss in transit; tracked on transfer reconciliation until resolved) |
| `TRANSFER_LOSS_RECORDED` | Unrecovered inter-branch transit loss confirmed after discrepancy investigation (terminal loss; distinct from physical `DISPOSAL`) |
| `SUPPLIER_RETURN_DISPATCH` | Moves approved reserved portions from branch `RESERVED` to `SUPPLIER_RETURN_IN_TRANSIT`. See §19.4 for all supplier-return movement deltas. |
| `SUPPLIER_RETURN_RECEIPT_CONFIRMED` | Moves off-branch portions to terminal `RETURNED` on documented supplier custody acceptance. |
| `SUPPLIER_RETURN_DISCREPANCY` | Moves identified portions from supplier-return transit to `SUPPLIER_RETURN_PENDING_DISCREPANCY` for investigation. |
| `SUPPLIER_RETURN_REJECTED_RETURN_TO_BRANCH` | Moves an off-branch portion back to branch `AVAILABLE` only on documented physical receipt. Applies receipt restrictions in §19.4. |
| `SUPPLIER_RETURN_LOSS_RECORDED` | Moves confirmed lost portions from `SUPPLIER_RETURN_PENDING_DISCREPANCY` to terminal `LOST_IN_TRANSIT` after investigation. |
| `DISPOSAL` | Quantity physically destroyed/disposed following authorised disposal procedure (never used for missing/lost transit stock) |
| `QUARANTINE` | Quantity placed into quarantine |
| `QUARANTINE_RELEASE` | Quantity released from quarantine |
| `SALE` | Quantity reduced by a sale (future integration only) |

Each movement records: batch reference, quantity delta, movement type, actor (user), timestamp, reference document or case, notes, and the resulting quantity after the movement.

### 10.3A Quantity Ledger

**[PROPOSED — New in v0.3; revised in v0.5 to separate physical on-hand from in-transit inventory]**

The quantity ledger tracks how a batch's inventory is accounted for across **physical on-hand allocations**, **in-transit inventory**, and **cumulative terminal physical dispositions**, derived from the immutable inventory movement log (Section 10.3).

**1. Physical On-Hand Quantity at a Branch** *(units physically present at that branch)*:

| Physical Allocation | Description |
| :--- | :--- |
| `AVAILABLE` | Unreserved physical quantity on hand at the branch. Sale and reservation eligibility are evaluated separately (§§10.4, 13.4, 16.5) |
| `RESERVED` | Physical quantity on hand at the branch explicitly allocated to one or more active resolution cases (not yet physically removed) |

- **Physical on-hand invariant (per branch batch):** `AVAILABLE + RESERVED = Physical quantity on hand`.

**2. Off-Branch Custody** *(organisation-owned quantities excluded from branch physical on-hand)*:

| Custody State | Description |
| :--- | :--- |
| `IN_TRANSIT` | Inter-branch dispatch pending destination receipt or return to source. Includes unresolved transfer discrepancies and reverse transit until receipt or confirmed loss (§12.8). |
| `SUPPLIER_RETURN_IN_TRANSIT` | Supplier-return dispatch awaiting custody acceptance or physical return, including documented rejection where the supplier or carrier still holds the stock (§19.4). |
| `SUPPLIER_RETURN_PENDING_DISCREPANCY` | Supplier-return shortage, uncertain custody, or reported damage awaiting investigation. This is a separate balance from supplier-return transit (§19.4). |

Each portion occupies exactly one current custody state. A transfer receipt moves that portion to a linked destination branch batch and apportions the original supplier and purchase-cost evidence (§13.4). Attribute off-branch custody to the dispatching branch batch until the corresponding movement resolves it. The organisation-owned quantity sums `AVAILABLE + RESERVED + IN_TRANSIT + SUPPLIER_RETURN_IN_TRANSIT + SUPPLIER_RETURN_PENDING_DISCREPANCY` across its branch batches, counting each portion once.

**3. Cumulative Terminal Physical Dispositions** *(historical movement totals for units that have left active custody; NOT part of physical on-hand)*:

| Terminal Disposition | Description |
| :--- | :--- |
| `RETURNED` | Cumulative units whose physical return to supplier is receipt-confirmed (`SUPPLIER_RETURN_RECEIPT_CONFIRMED`; independent of supplier claim status) |
| `DISPOSED` | Cumulative units physically destroyed/disposed under an authorised procedure (`DISPOSAL` recorded) |
| `LOST_IN_TRANSIT` | Cumulative units confirmed lost/unrecovered during inter-branch or supplier-return transit (`TRANSFER_LOSS_RECORDED` / `SUPPLIER_RETURN_LOSS_RECORDED`; distinct from `DISPOSED`, eligible for Finance write-off) |
| `TRANSFERRED_OUT` | Cumulative units whose inter-branch transfer has been receipt-confirmed at the destination branch (historical movement outcome on the source batch) |

**Key rules & Conservation Equations:**

- **Physical conservation per branch batch:** `Physical on hand = Initial quantity + Positive adjustments (new stock or linked corrections) + TRANSFER_IN + TRANSFER_RETURN_IN + SUPPLIER_RETURN_REJECTED_RETURN_TO_BRANCH − TRANSFER_OUT − SUPPLIER_RETURN_DISPATCH − DISPOSAL − SALE − Negative adjustments`. Positive and negative adjustments include authorised snapshot and manual deltas. A linked correction can restore an incorrectly reduced portion but cannot reopen a confirmed physical disposition. Reservations, releases and condition changes have zero physical delta. Linked destination creation through `TRANSFER_IN` creates no initial quantity.
- **Inter-branch custody per dispatch:** `TRANSFER_OUT = TRANSFER_IN + TRANSFER_RETURN_IN + Open IN_TRANSIT + Confirmed inter-branch loss`.
- **Supplier-return custody per dispatch:** `SUPPLIER_RETURN_DISPATCH = Receipt-confirmed RETURNED + Returned to branch + Open SUPPLIER_RETURN_IN_TRANSIT + Open SUPPLIER_RETURN_PENDING_DISCREPANCY + Confirmed supplier-return transit loss`. Use dispatch-specific quantities, with cumulative receipts, branch returns and losses and current open balances. A later redispatch has its own record.
- All off-branch custody is excluded from branch snapshots, FEFO and physical on-hand. No movement may produce a negative custody balance or settle the same dispatch portion twice.
- No quantity change occurs without a corresponding movement record in Section 10.3.
- Each reservation in the ledger must reference the resolution case that created it.
- Each new reservation consumes uncommitted `AVAILABLE` portions. Total active `RESERVED` cannot exceed physical on-hand.

**Financial write-off is not a quantity ledger category.** Physical disposition (what happened to the stock) and financial recognition of a loss (write-off in the accounts) are separate records. See Section 21.3.

### 10.4 Partial Quantity Reservations

**Confirmed Decision**: A batch can have multiple resolution cases. Different cases may address different portions of the batch quantity. The same physical quantity must not be reserved for more than one active resolution action.

- A reservation identifies the exact immutable quantity portions (§13.4). A claim and its matching supplier-return case may share one physical commitment. Reserve, sell, dispose, transfer and reduce only eligible portions free of incompatible commitments.
- The sum of all active reservations cannot exceed physical on-hand. New reservations must fit within the eligible uncommitted `AVAILABLE` portions.
- Releasing a reservation returns those portions to `AVAILABLE`. Any claim hold remains in effect until released under §13.4.
- Concurrent reservation attempts must be handled with appropriate locking or optimistic concurrency control. The system must reject a reservation that would cause the total to exceed available quantity, even if two users attempt simultaneously.
- **Protection against imports and manual adjustments (P0-03):**
  - Neither an import (`SNAPSHOT`, `ADJUSTMENT`) nor a `MANUAL_ADJUSTMENT` may reduce `Physical quantity on hand` below `RESERVED` quantity (`Physical_qty_after ≥ active_RESERVED_qty` is a hard invariant).
  - Negative adjustments or snapshots that would violate this invariant are **blocked/rejected** (`RESERVATION_CONFLICT`) — they must **never** silently release active reservations or silently cancel approved cases.
  - Resolving a physical-vs-reserved shortfall requires an explicit authorised workflow (cancelling/reducing the affected reservation on its case first and reconciling any linked claim hold under §13.4).
  - **Numerical Examples (Initial state: `AVAILABLE = 60`, `RESERVED = 40`, `Physical = 100`):**
    - *Case A (`SNAPSHOT` reports `Physical = 30`):* `30 < 40 (RESERVED)` → **Blocked** (`RESERVATION_CONFLICT`); requires authorised reservation discrepancy reconciliation before snapshot can apply.
    - *Case B (`ADJUSTMENT` delta `= -80`):* `100 − 80 = 20 < 40 (RESERVED)` → **Rejected** (`RESERVATION_CONFLICT`).
    - *Case C (`SNAPSHOT` reports `Physical = 100`):* Preserves `RESERVED = 40` and reconciles `AVAILABLE = 60` (`60 + 40 = 100`).

### 10.5 Inventory Import

See Section 22 for full import requirements.

---

## 11. Module 3 — Inventory Intelligence

**[PROPOSED]**

### 11.1 Purpose

The intelligence module evaluates inventory batches using deterministic, documented rules and produces risk assessments explaining why a batch requires attention and what resolution options may be available.

It does **not** make decisions. It provides structured information for human decision-makers.

### 11.2 Risk Assessment Inputs

For each batch, the assessment considers:

- Days remaining until expiry (using organisation timezone — see Section 17).
- Current quantity available (excluding reservations).
- Expiry condition.
- Quality / regulatory condition.
- Purchase cost per unit (when available; explicitly flagged when missing).
- Consumption velocity (when sufficient historical data exists — see Section 18).
- Existing active reservations.
- Supplier return window (documented in supplier terms; never invented).
- Branch stock levels and inter-branch transfer potential (when organisation has multiple branches).

All inputs used in an assessment are recorded with the assessment. Missing or unreliable inputs reduce confidence and are reported — they are never silently substituted.

### 11.3 Risk Categories

**[Revised in v0.3 — defined category precedence to prevent threshold overlap]**

Risk categories are mutually exclusive: each batch is assigned exactly one category at any point in time. When multiple criteria could apply, precedence rules determine the category.

**Category precedence (highest to lowest):**

1. `Critical — Expired`
2. `Critical — Near Expiry`
3. `Warning — Approaching Expiry`
4. `Warning — Slow Moving`
5. `Watch — Return Window Closing`
6. `Informational — Healthy`

A batch is assigned the highest-precedence category for which it qualifies.

| Category | Criteria | Action Urgency |
| :--- | :--- | :--- |
| **Critical — Expired** | Expiry condition is `EXPIRED` | Immediate: quarantine or approved disposal |
| **Critical — Near Expiry** | Days remaining ≤ configured near-expiry threshold | Immediate: assess and act |
| **Warning — Approaching Expiry** | Days remaining > near-expiry threshold AND ≤ configured warning window | Review: evaluate resolution options |
| **Warning — Slow Moving** | Days remaining > warning window AND estimated at-risk quantity > 0 (requires velocity data) | Review: possible transfer or return |
| **Watch — Return Window Closing** | Supplier return window closing within 14 days (configurable) | Review: assess return eligibility |
| **Informational — Healthy** | No risk criteria met | No action required |

**Configurable thresholds per organisation:**

| Threshold | Default | Minimum | Maximum |
| :--- | :--- | :--- | :--- |
| Near-expiry threshold | 90 days | 14 days | 180 days |
| Warning window | 180 days | Near-expiry threshold + 1 day | 365 days |
| Return window alert | 14 days | 7 days | 60 days |

> **Overlap prevention**: The warning window lower bound must always exceed the near-expiry threshold. If an organisation sets the near-expiry threshold to 120 days, the warning window must start at 121 days or above. The system must enforce this constraint at configuration time and reject configurations that would create overlapping ranges.

> Risk categories are inputs for human review. They are not automated decisions or permissions. A batch labelled Critical does not automatically become eligible for any specific action.

### 11.4 Risk Assessment Record

Each assessment records:

- Batch reference.
- Assessment date and time.
- Risk category assigned.
- Criteria that triggered the category.
- All input values used (days to expiry, quantity, velocity, cost, reservation status).
- Data gaps — which inputs were missing and why.
- Assessment confidence level (reduces when inputs are incomplete or unreliable).
- Potential resolution options identified (not approved actions — see Section 11.5).
- Assessment version (rules may change; assessments are point-in-time records).

### 11.5 Resolution Options Evaluation

**[PROPOSED — New in v0.2]**

For each at-risk batch, the platform evaluates possible resolution options and presents them with explicit eligibility status and supporting evidence.

**Possible options evaluated:**

| Option | Evaluation Requirements |
| :--- | :--- |
| Internal branch transfer | Stock condition, source available quantity, destination branch demand (if data exists), active reservations, transfer policy |
| Supplier return | Supplier terms on record, return window open, batch eligibility conditions met, batch condition |
| Quarantine | Quality, recall, or investigation trigger present |
| Authorised disposal | Applicable policy met, quality or expiry condition appropriate |
| Monitor — no immediate action | No urgent trigger; risk does not yet require escalation |

**Each option evaluation includes:**

1. **Eligibility status**: `ELIGIBLE`, `INELIGIBLE`, or `UNKNOWN`.
2. **Reason**: Documented explanation of the eligibility determination.
3. **Supporting evidence**: Which supplier terms, policy rules, or stock conditions were evaluated.
4. **Missing information**: Data needed to change an `UNKNOWN` status to `ELIGIBLE` or `INELIGIBLE`.
5. **Quantity in scope**: The quantity that could be considered for this option (if calculable).
6. **Estimated financial implication**: Only when a documented purchase cost exists; clearly labelled as an estimate, not a confirmed outcome.
7. **Approval requirement**: Which role(s) must approve before the action can proceed.
8. **Assessment timestamp**: When this option was evaluated.
9. **Rule / policy version**: Which version of rules was applied.

> The platform presents options and explanations. It does **not** autonomously select, initiate, or execute any option. The user makes the decision.

> `UNKNOWN` eligibility must not be treated as `ELIGIBLE`. It means the system has insufficient information to determine eligibility and human review is required.

### 11.6 What the Intelligence Module Must Not Do

- Must not automatically approve any action.
- Must not invent supplier return eligibility.
- Must not state financial recovery amounts as confirmed.
- Must not use industry-average consumption data to substitute for missing branch data.
- Must not recommend selling, returning, or transferring expired stock as ordinary inventory.
- Must not present an `UNKNOWN` eligibility as `ELIGIBLE`.
- Must not suppress data gaps or confidence limitations.

---

## 12. Module 4 — Resolution Workflow

**[PROPOSED]**

### 12.1 Resolution Case

A resolution case is created when a manager decides that a flagged batch requires a formal operational response.

**A case is not created automatically** — it requires a human decision.

A risk assessment does not automatically create a resolution case.

### 12.2 Multiple Cases per Batch

**Confirmed Decision**: A batch can have multiple resolution cases. Different cases may address different portions of the batch quantity. The same physical quantity must not be reserved for more than one active resolution action.

See Section 10.4 for quantity reservation rules.

### 12.3 Case Fields

| Field | Required | Notes |
| :--- | :---: | :--- |
| Organisation | ✅ | Automatically scoped |
| Branch | ✅ | Branch where batch is held |
| Batch reference | ✅ | Branch-scoped batch with the portions addressed by the case |
| Risk assessment reference | ✅ | Assessment that informed the case |
| Proposed action | ✅ | See Section 19 for eligible actions |
| Quantity in scope | ✅ | Cannot exceed available reservable quantity |
| Case opened by | ✅ | Authenticated user |
| Case opened at | ✅ | System timestamp |
| Approval required | ✅ | Determined by action type and value basis (Section 20) |
| Current status | ✅ | See case status lifecycle below |
| Assigned to | — | User responsible for execution |
| Notes | — | Supporting context |
| Evidence attachments | — | Supporting documents |

### 12.4 Case Status Lifecycle

**[Revised in v0.4 — clarified that COMPLETED and CANCELLED are terminal; only REJECTED may reopen to DRAFT]**

```
DRAFT → PENDING_APPROVAL → APPROVED → IN_PROGRESS → COMPLETED (terminal)
  ↑                     ↘ REJECTED
  └──── (reopened) ──────────┘         ↘ CANCELLED (before completion; terminal)
```

| Status | Meaning |
| :--- | :--- |
| `DRAFT` | Case created but not submitted for approval |
| `PENDING_APPROVAL` | Submitted; awaiting authorised approver |
| `APPROVED` | Approved; execution may begin |
| `REJECTED` | Rejected with recorded mandatory reason |
| `IN_PROGRESS` | Execution actively under way |
| `COMPLETED` | Execution finished; physical inventory outcome recorded (terminal) |
| `CANCELLED` | Cancelled before completion with mandatory reason (terminal). A supplier-return case with recorded dispatch follows the close-out rules in §19.4. |

**Reopening rules:**
- Only a `REJECTED` case may be reopened into `DRAFT` (or cloned as a new `DRAFT`) with a corrected action or scope; reopening requires re-submission and a new approval.
- A `COMPLETED` case is **strictly terminal** and must **never** be reopened; any subsequent correction requires a new resolution case or authorised adjustment.
- A `CANCELLED` case is **strictly terminal** and preserves its history; a new case must be opened if the action is to be reattempted.
- If a batch expires while a case is `APPROVED` or `IN_PROGRESS`, reassess eligibility before any further execution. An eligibility change still requires recording actual custody and verified close-out events for stock already dispatched.

### 12.5 Resolution Outcome Model

**[PROPOSED — New in v0.2; clarified in v0.7]**

`COMPLETED` means the resolution case has reached its **final recorded operational outcome** (either physical inventory execution occurred, or the case was formally closed with `NO_ACTION_TAKEN` or `UNRESOLVED_EXPIRED`) and is strictly terminal. **A `COMPLETED` case must never leave an orphaned or unexplained reservation:** upon completion, any remaining unexecuted `RESERVED` quantity from that case is **automatically released** back to `AVAILABLE` (subject to existing expiry/quality sale blocks).

> **Important — lifecycle separation:** The resolution case lifecycle and the supplier claim lifecycle are explicitly independent. A resolution case reaches `COMPLETED` once its operational outcome is recorded. A supplier-return case stays `IN_PROGRESS` at dispatch and until all off-branch portions are resolved (§19.4). A supplier claim may be created before, during, or after the physical return case, and its financial lifecycle continues independently without holding the resolution case open.

| Physical Outcome Category | Physical Qty Resolved | Qty Still On Hand | Qty Still Reserved After Completion | Follow-Up Case Needed? | Terminal? |
| :--- | :--- | :--- | :---: | :--- | :---: |
| `TRANSFERRED_INTERNALLY` | Full reserved qty moved to destination (`TRANSFER_IN`) | `0` at source (added at destination) | `0` | No (unless partial receipt discrepancy) | ✅ Yes |
| `RETURNED_TO_SUPPLIER` | All in-scope units reached supplier custody acceptance (`SUPPLIER_RETURN_RECEIPT_CONFIRMED`) | `0` of receipt-confirmed units | `0` | Claim tracked independently in §13 | ✅ Yes |
| `QUARANTINED` | `0` removed (quality flag `QUARANTINED` applied) | Full qty remains on hand (restricted) | `0` (reservation released on completion) | Yes — separate disposal/return case later | ✅ Yes |
| `DISPOSED` | Full reserved qty physically disposed (`DISPOSAL`) | `0` of disposed qty | `0` | No (Finance write-off separate in §21.3) | ✅ Yes |
| `PARTIALLY_RESOLVED` | Final mixed outcome by portion. For supplier returns, record supplier receipts, branch returns, any confirmed losses, and unexecuted remainder under §19.4. | Branch-returned and unexecuted units remain on hand, subject to applicable restrictions | `0` | As needed for remaining stock | ✅ Yes |
| `RETURN_REJECTED_AND_RECOVERED` | All dispatched units physically recovered at the branch, with zero supplier receipts or confirmed losses | Returned units and any unexecuted remainder | `0` | Inspect returned stock under §19.4 | ✅ Yes |
| `RETURN_TRANSIT_LOSS_CONFIRMED` | All dispatched units confirmed lost, with zero supplier receipts or branch returns | Only any unexecuted remainder | `0` | Finance assesses write-off separately | ✅ Yes |
| `NO_ACTION_TAKEN` | `0` | Full qty remains on hand (`AVAILABLE`) | `0` (all reservations released) | Optional — new case if later needed | ✅ Yes |
| `UNRESOLVED_EXPIRED` | `0` (batch expired before execution) | Full qty remains on hand (`AVAILABLE`, `EXPIRED`) | `0` (all reservations released; `Sale_Eligible = FALSE`) | Yes — new disposal or special return case | ✅ Yes |

> **Physical outcome vs. Supplier claim**: A supplier claim is a separate entity (Section 13) that may optionally link to a resolution case or batch. Initiating or submitting a supplier claim is **not** a physical inventory outcome and must not appear as one.

**Outcome record fields:**

- Quantity originally in scope for the case.
- Quantity reserved.
- Quantity actually resolved (may differ from reserved if partial). For supplier returns record separate quantities for supplier receipt, physical branch return, confirmed loss and unexecuted remainder.
- Remaining quantity after the case.
- Outcome category (from table above).
- Action performed (description).
- Actor (responsible user).
- Authorising approver.
- Completion date.
- Supporting evidence reference.
- Financial outcome (where applicable — see Section 21).
- Notes.

### 12.6 Task Assignment

Within a case, one or more tasks can be created:

- Each task has an owner (assigned user), a due date, a description, and a status.
- Task statuses: `OPEN → IN_PROGRESS → COMPLETED / BLOCKED / CANCELLED`.
- Tasks cannot be self-approved by the person who opened the case.
- Overdue tasks trigger notifications (see Section 23).
- Blocked tasks must record the reason for blockage.

### 12.7 Approval Rules

- Cases below the organisation's configured threshold can be approved by a Branch Manager.
- Cases at or above the threshold require an Organisation Administrator or Owner.
- Approval basis depends on action type — see Section 20.
- Approvers cannot approve their own cases (enforced at system and database level).
- Approval records the approver identity, timestamp, and optional comments.
- Rejection records the rejector identity, timestamp, and mandatory reason.
- Approval records are immutable.

### 12.8 Internal Transfer Lifecycle

**[PROPOSED — New in v0.2]**

An internal transfer between branches follows this lifecycle:

```
PROPOSED → SOURCE_APPROVED → DESTINATION_CONFIRMED → RESERVED
  → DISPATCHED → IN_TRANSIT → RECEIPT_CONFIRMED
    → COMPLETED / PARTIAL_RECEIPT / REJECTED / CANCELLED / FAILED
```

| State | Meaning |
| :--- | :--- |
| `PROPOSED` | Transfer requested; not yet approved |
| `SOURCE_APPROVED` | Source branch manager has approved |
| `DESTINATION_CONFIRMED` | Destination branch has confirmed they will accept |
| `RESERVED` | Quantity reserved from source batch |
| `DISPATCHED` | Physical dispatch recorded |
| `IN_TRANSIT` | Goods recorded as in transit between branches |
| `RECEIPT_CONFIRMED` | Destination branch confirms receipt |
| `COMPLETED` | Full quantity received; transfer closed |
| `PARTIAL_RECEIPT` | Only part of dispatched quantity received; discrepancy recorded |
| `REJECTED` | Destination refused; reservation released |
| `CANCELLED` | Cancelled before dispatch; reservation released |
| `FAILED` | Could not complete; reason documented |

**Destination Receipt Safety & Condition Rules (`TRANSFER_IN`):**
`TRANSFER_IN` confirms physical custody receipt at the destination branch — it **never** automatically grants sale eligibility (`Sale_Eligible`). Upon receipt at destination, the linked destination batch enters `AVAILABLE` physical allocation with the following mandatory condition rules:

| Condition at Receipt | Destination Batch State | `Sale_Eligible` | Required Follow-Up |
| :--- | :--- | :---: | :--- |
| **Valid & Quality-Normal** | `VALID` / `NEAR_EXPIRY`, `Quality_Flags = ∅` | ✅ `TRUE` | Ready for normal branch operations |
| **Expired during transit** | `EXPIRED` + auto-applied `QUARANTINED` | ❌ `FALSE` | Flagged immediately; disposal or special return review |
| **Damaged during transit** | `DAMAGED` + `QUARANTINED` | ❌ `FALSE` | Segregated; disposal or supplier/transit claim review |
| **Recalled during transit** | `RECALLED` + `QUARANTINED` | ❌ `FALSE` | Immediate recall workflow |
| **Requires inspection on arrival** | `AWAITING_INSPECTION` | ❌ `FALSE` | Blocked from sale until Manager+ clears inspection |
| **Rejected by receiving branch** | Does **not** enter destination `AVAILABLE`; remains `IN_TRANSIT` | ❌ `FALSE` | Follows **Post-Dispatch Return-to-Source** workflow (`TRANSFER_RETURN_OUT` → `TRANSFER_RETURN_IN`) |

**Post-Dispatch Return-to-Source Path (when receiving branch rejects after dispatch):**
- If the destination branch refuses/rejects physically dispatched stock (`REJECTED` post-dispatch), cancellation is not permitted; instead, a linked reverse-transfer (`TRANSFER_RETURN_OUT` at destination refusal → `TRANSFER_RETURN_IN` at source receipt, referencing `original_transfer_id` and `source_batch_id`) returns custody to the source branch.
- `TRANSFER_RETURN_OUT` records the direction change within `IN_TRANSIT` with zero quantity delta. On `TRANSFER_RETURN_IN`, `IN_TRANSIT` decreases by the returned quantity and source branch physical on-hand (`AVAILABLE` with any applicable restriction flags such as `EXPIRED` or `QUARANTINED`, never overriding safety rules) increases by the exact same quantity.
- **Worked Return-to-Source Test:** Source Branch A (`100` `AVAILABLE`) dispatches `30` (`Source = 70`, `IN_TRANSIT = 30`). Destination Branch B rejects all `30` upon arrival (`TRANSFER_RETURN_OUT = 30`). Source Branch A confirms return receipt (`TRANSFER_RETURN_IN = 30`): `IN_TRANSIT` drops `30 → 0`, Source Branch A physical on-hand returns `70 → 100` (`Org-owned = 100`, zero quantity lost or created).

**Edge cases that must be handled:**

- Destination branch rejects the transfer before dispatch → reservation released (`RESERVED` → `AVAILABLE` at source).
- Cancellation before dispatch → `CANCELLED`; `RESERVED` quantity returns to `AVAILABLE` at source. (Cancellation is **not** permitted after `DISPATCHED` — post-dispatch issues must be resolved via receipt rejection, return transfer, or discrepancy reconciliation.)
- Only part of dispatched quantity is received (`PARTIAL_RECEIPT`) → received units enter destination physical on-hand (`TRANSFER_IN`), and the unreceived discrepancy remains explicitly tracked in `PENDING_DISCREPANCY_RECONCILIATION` until resolved via one of five distinct outcomes:
  1. **Late receipt** (`TRANSFER_IN` recorded when remaining units arrive).
  2. **Damaged but physically received** (`TRANSFER_IN` with `DAMAGED` + `QUARANTINED` flags; `Saleable_Quantity = 0`).
  3. **Damage reported without receipt** (remains in `IN_TRANSIT` with a discrepancy until documented receipt, return-to-source, or confirmed loss).
  4. **Lost in transit** (`TRANSFER_LOSS_RECORDED` → `LOST_IN_TRANSIT`; **never** recorded as physical `DISPOSAL`, eligible for Finance write-off).
  5. **Discrepancy under investigation** (remains in `PENDING_DISCREPANCY_RECONCILIATION` until Manager+ / Admin+ resolves).
- **Disabled branch with active `IN_TRANSIT`:** Minimum close-out actions (`TRANSFER_IN`, `TRANSFER_RETURN_OUT`/`IN`, or Admin+ rerouting) remain permitted on disabled branches solely to close existing `IN_TRANSIT` transfers.
- Batch expires while in transit → flagged immediately; destination may reject; if rejected, it remains in transit until reconciled. If received while expired, quarantine on receipt and require separate review for any subsequent action.
- Source batch quantity changes after reservation → system must detect and flag before dispatch.
- Transfer must never allow the same units to be allocated or sold from both branches simultaneously. In-transit portions are ineligible for a supplier claim. A receipt moves their original lineage to the receiving batch, or restores it at the source on return, subject to §13.4.

**Worked Partial-Receipt & Transit-Loss Example:**
Branch A has `100` `AVAILABLE` units. Manager approves transfer of `30` units to Branch B:
1. *Reserved:* Branch A `AVAILABLE = 70`, `RESERVED = 30` (Physical on-hand = `100`, `IN_TRANSIT = 0`, Org-owned = `100`).
2. *Dispatched (`TRANSFER_OUT = 30`):* Branch A `AVAILABLE = 70`, `RESERVED = 0` (Physical on-hand = `70`), `IN_TRANSIT = 30`, Branch B Physical on-hand = `0`, Org-owned = `70 + 30 = 100`.
3. *Partial Receipt at Branch B (`TRANSFER_IN = 25`, `5` units lost in transit):*
   - Branch B creates linked batch with `AVAILABLE = 25` (Physical on-hand = `25`).
   - Source batch increments `TRANSFERRED_OUT = 25`.
   - Remaining `5` units stay flagged in `PENDING_DISCREPANCY_RECONCILIATION` (`IN_TRANSIT = 5`, Org-owned = `70 + 25 + 5 = 100`) until reconciled via `TRANSFER_LOSS_RECORDED` (`5` units leave `IN_TRANSIT` and enter terminal `LOST_IN_TRANSIT` — **not** `DISPOSAL`; `Org-owned = 95`; Finance write-off eligibility created).

---

## 13. Module 5 — Supplier Claims and Reconciliation

**[PROPOSED]**

### 13.1 Supplier Terms

Before a supplier return can be initiated, the relevant supplier terms must be on record. Terms are never invented.

**Supplier record fields:**

| Field | Required | Notes |
| :--- | :---: | :--- |
| Supplier name | ✅ | Unique identifier within organisation |
| Supplier unique identity | ✅ | External registration or vendor ID |
| Contact details | — | Phone, email, address |
| Product categories covered | ✅ | Products / categories eligible for return |
| Return policy details | ✅ | Window, percentage, conditions |
| Return process type | ✅ | Self-authorised vs. requires supplier RA number |
| Source document / contract reference | ✅ | Supporting evidence for the terms |
| Terms verification status | ✅ | `VERIFIED`, `UNVERIFIED`, `EXPIRED` |
| Effective from date | ✅ | When these terms are valid from |
| Effective to date | — | Expiry of terms (if applicable) |
| Last verified date | — | When terms were last confirmed with supplier |

**If supplier terms are not on record:** the system marks return eligibility as `UNKNOWN — terms not documented`.

**If terms exist but are unverified:** eligibility is `UNKNOWN — terms not verified`.

### 13.2 Supplier Claim & Credit Note Lifecycles

**[Revised in v0.4 — separated Claim-level aggregate status from Individual Credit Note status, and separated Credit Application from Cash Settlement]**

Because a single claim may receive multiple credit notes, partial credit applications, and partial cash settlements, **claim-level status** and **individual credit-note status** are tracked separately.

#### A. Claim-Level Aggregate Lifecycle

```
ELIGIBLE_IDENTIFIED
  → CLAIM_PREPARED
    → CLAIM_SUBMITTED
      → CLAIM_ACKNOWLEDGED
        → CLAIM_APPROVED / CLAIM_PARTIALLY_APPROVED / CLAIM_REJECTED
          ↓ (from APPROVED or PARTIALLY_APPROVED)
          CREDIT_PENDING (awaiting credit note(s) or recovery events)
            → PARTIALLY_RECOVERED (some value applied or cash-settled; outstanding approved balance > 0)
            → FULLY_RECOVERED (total applied + cash-settled ≥ approved amount)
            → CLOSED_PARTIAL (Finance closes remaining unrecovered balance with documented reason/write-off)
      ↓ (from any post-submission state before closure)
      DISPUTED → (re-enters at CLAIM_ACKNOWLEDGED or CLAIM_SUBMITTED after resolution)
      AMENDED  → CLAIM_SUBMITTED (re-submitted as an amendment)
      ABANDONED (claim withdrawn without recovery)
```

| Claim Status | Meaning |
| :--- | :--- |
| `ELIGIBLE_IDENTIFIED` | Batch identified as potentially eligible for return |
| `CLAIM_PREPARED` | Claim prepared; not yet submitted to supplier |
| `CLAIM_SUBMITTED` | Formally submitted to supplier |
| `CLAIM_ACKNOWLEDGED` | Supplier confirms receipt |
| `CLAIM_APPROVED` | Supplier approves the full claimed amount |
| `CLAIM_PARTIALLY_APPROVED` | Supplier approves part of the claim; approved quantity and amount recorded |
| `CLAIM_REJECTED` | Supplier rejects the claim; rejection reason recorded |
| `CREDIT_PENDING` | Approved; awaiting credit note issuance, credit application, or cash settlement |
| `PARTIALLY_RECOVERED` | Some approved value has been applied to supplier account or received in cash; outstanding approved balance remains (`Approved − (Applied + Cash Settled) > 0`) |
| `FULLY_RECOVERED` | Full approved value has been recovered via credit application and/or cash settlement |
| `CLOSED_PARTIAL` | Claim closed with partial recovery; remaining unrecovered balance documented (eligible for write-off) |
| `DISPUTED` | Organisation is formally disputing the supplier's decision |
| `AMENDED` | Claim amended and prepared for re-submission |
| `ABANDONED` | Claim withdrawn without recovery; remaining exposure eligible for write-off |

#### B. Individual Credit Note Lifecycle (Derived from Financial Event Totals)

A claim may have **one or more** credit notes issued against it. Each credit note tracks its own `credit_note_value`, `amount_applied` (to supplier payables), and `amount_cash_settled` (refunded in cash/bank), subject to the invariant:

```
amount_applied + amount_cash_settled ≤ credit_note_value
```

This invariant prevents the same credit note value from ever being counted twice across credit application and cash settlement. Rather than mixing independent financial events into one manual enum, each credit note's status is **derived from its financial event totals**:

```
ISSUED → PARTIALLY_RECOVERED → FULLY_RECOVERED
       ↘ VOIDED (if cancelled/replaced by supplier)
```

| Derived Credit Note Status | Derivation Rule |
| :--- | :--- |
| `ISSUED` | `amount_applied + amount_cash_settled = 0` and not voided |
| `PARTIALLY_RECOVERED` | `0 < (amount_applied + amount_cash_settled) < credit_note_value` (supports both payable offset and cash refund on the same note, e.g. ₹2,000 applied + ₹1,000 cash = ₹3,000 of ₹5,000) |
| `FULLY_RECOVERED` | `(amount_applied + amount_cash_settled) = credit_note_value` (e.g. ₹2,000 applied + ₹3,000 cash = ₹5,000 of ₹5,000) |
| `VOIDED` | Explicitly cancelled or superseded by supplier (permitted **only** when `amount_applied + amount_cash_settled = 0`; if confirmed financial events exist, explicit Finance compensating reversal entries must be recorded first; original events and audit history are preserved) |

**Voiding Rule (P1-07):** A credit note with confirmed credit applications or cash settlements (`amount_applied + amount_cash_settled > 0`) **cannot** simply be marked `VOIDED` and excluded from totals. Finance must first record explicit compensating reversal entries for the applied/settled amounts (preserving the original financial events in the immutable log) before the credit note can transition to `VOIDED`.

#### C. Financial Event Separation & Credit-Note / Cash-Settlement Relationship

**[Revised in v0.6 — defined explicit relationship between cash settlements and credit notes]**

1. **Credit Application vs. Cash Settlement:**
   - **Credit Application** (`CREDIT_APPLIED`) records an offset against the organisation's supplier payable balance. It **always** references a specific `credit_note_id`.
   - **Cash Settlement** (`CASH_SETTLED`) records actual money received (bank/cash refund) and explicitly specifies its `settlement_scope`:
     - **`AGAINST_CREDIT_NOTE` (`credit_note_id` required):** When a supplier refunds cash to settle an issued credit note. This increments `amount_cash_settled` on that credit note (and updates its derived status), bounded by `amount_applied + amount_cash_settled ≤ credit_note_value`.
     - **`DIRECT_CLAIM` (`credit_note_id = null`):** When a supplier refunds cash directly against the approved claim without issuing a credit note. This increments claim-level `direct_cash_settled` and never modifies any credit note's status.
   - **No double-counting invariant:** Every recovery event is either tied to a `credit_note_id` (bounded by `credit_note_value`) or marked `DIRECT_CLAIM` (`credit_note_id = null`), and total claim recovery is bounded by `Total Credit Applied + Total Cash Settled ≤ Supplier Approved Amount` (unless an explicit overpayment amendment is recorded). Both components are always stored and displayed separately.
2. **Outstanding Approved Balance:** `Outstanding Approved Amount = Supplier Approved Amount − (Total Credit Applied + Total Cash Settled)`.
3. **Multiple Credit Notes & Partial Settlements:** Each credit note, credit application event, and cash settlement event is recorded as a separate sub-record under the claim. The claim transitions to `FULLY_RECOVERED` only when the sum of confirmed credit applications and cash settlements equals or exceeds the approved amount.
4. **Closing a Partially Recovered Claim (`CLOSED_PARTIAL`):** Requires Finance authorisation, a documented reason (e.g., supplier insolvency, agreed short-settlement, expired dispute window), and explicit handling of the remaining unrecovered balance (eligible for financial write-off).
5. **Dispute & Amendment Re-entry (§13.4 allocation rules apply):** `DISPUTED` re-enters at `CLAIM_ACKNOWLEDGED` or `CLAIM_SUBMITTED` with preserved dispute history; `AMENDED` returns to `CLAIM_SUBMITTED` linking to the original claim and amendment reason.

> **A credit note being issued is not recovery.** A credit note issued, a credit applied to an account balance, and a cash settlement received are distinct events and must be recorded separately.

### 13.3 Claim Record Fields

| Field | Notes |
| :--- | :--- |
| Resolution case reference | Optional link to the physical resolution case |
| Batch reference | Branch-scoped batch of record for the allocation, with original portion lineage preserved |
| Supplier reference | The supplier terms on record |
| Quantity submitted | Quantity included in the claim, tied to stable allocation IDs and exact lineage portions under §13.4 |
| Purchase cost per unit | As per original purchase record; never estimated |
| Total value submitted | Sum of submitted portions × their documented purchase cost per unit |
| Return percentage claimed | Per documented supplier terms |
| Credit amount expected | Calculated from terms (not guaranteed) |
| Claim submitted date | Actual submission date |
| Supplier acknowledgement reference | If provided by supplier |
| Supplier approved quantity | Actual quantity approved (may differ) |
| Supplier approved amount | Actual amount approved (may differ) |
| Supplier rejection reason | Recorded if rejected or partially approved |
| Credit note(s) | Sub-records (one or more per claim): credit note number, issue date, value, individual status |
| Credit application(s) | Sub-records tracking partial or full offset against supplier payables (always references `credit_note_id`, date, amount, reference) |
| Cash settlement(s) | Sub-records tracking direct cash/bank refunds received (`settlement_scope`: `AGAINST_CREDIT_NOTE` with `credit_note_id`, or `DIRECT_CLAIM` with `credit_note_id = null`; date, amount, reference) |
| Total confirmed recovered amount | Sum of confirmed credit applications + confirmed cash settlements (displayed alongside separate totals for each) |
| Outstanding approved amount | `Supplier approved amount − Total confirmed recovered amount` |
| Amendment history | Record of all amendments and reasons |
| Dispute record | Formal dispute reason and status |

### 13.4 Reconciliation Rules

- **Submitted ≠ Approved ≠ Applied ≠ Cash Settled.** These values are stored and displayed separately and must never be conflated.
- A credit note is not proof of recovery.
- Partial approvals must record both the originally expected amount and the actual approved amount and quantity.
- Write-offs for unrecovered balances are recorded by Finance as separate accounting events (Section 21.3).
- All reconciliation records are immutable once confirmed; corrections require a new reconciliation entry with an amendment reason and audit trail entry.

**Quantity lineage and the allocation ledger**

1. Every genuine addition (`IMPORT_INITIAL`, a positive adjustment or snapshot delta with evidence of additional stock) establishes an immutable origin movement and a distinct set of quantity portions. A positive correction for an erroneous prior reduction restores the original traceable portions through a compensating movement after validating they are absent from all active custody and reconciling any linked claim. It does not create a second origin. A snapshot or adjustment must not replace or duplicate quantities still accounted for in off-branch custody. A portion may be split into disjoint sub-portions with stable identities linked to the parent origin. No physical serial numbers are required. Record the selected portions at the time of the movement or commitment. Where evidence cannot distinguish eligible lineage or identify affected held portions, block automation and require authorised reconciliation before moving or allocating them.
2. Every movement identifies which portions it moves or retires. Custody history identifies the current location and originating batch even when a portion has split or moved across branches. A sale, physical disposal, negative adjustment or confirmed transit loss retires the affected portions from new supplier-return entitlement. Inter-branch dispatch moves portions into `IN_TRANSIT`, where no new supplier claim can allocate them. `TRANSFER_IN` assigns the original portions to the destination branch batch (new or matching), with their supplier and cost lineage. `TRANSFER_RETURN_IN` restores the same portions at source. Supplier dispatch moves the same portions to the dispatch, and physical return to the branch restores them to that batch. Neither receipt nor return creates an additional origin.
3. `claimable_entitlement(batch_id)` counts the distinct portions **currently open to a new allocation** for that branch batch. Candidates are branch physical portions eligible under documented terms and approvals and free of incompatible physical commitments, or portions linked to a supplier dispatch in `SUPPLIER_RETURN_IN_TRANSIT`, `SUPPLIER_RETURN_PENDING_DISCREPANCY` or `RETURNED` where the same return and supplier terms support a first claim on that dispatch. Any existing hold or consumed right excludes the affected portion. Pending status by itself does not establish claim eligibility. `RETURNED` portions support a claim only against the specific receipt-confirmed dispatch, never a new physical return. A confirmed loss removes the portion from new entitlement. An existing claim against that portion retains its history and may be reconciled under documented terms.
4. Allocate exact portions from `CLAIM_PREPARED` onward. Each allocation has a stable ID, organisation, branch batch, supplier, origin and portion IDs, quantity, claim ID and version, and applicable case, dispatch, and receipt/loss movement references. Split partial decisions by exact portion. A portion can have at most one claim hold. Held portions still on hand can remain physically `AVAILABLE` if no case reserved them. Exclude those portions from incompatible physical operations under §§10.4 and 16.5. A physical commitment can coexist with a claim hold only for the matching supplier-return case and dispatch. Other active commitments, sales, and quantity reductions cannot consume held portions. Commit the ledger movement, allocation change and audit record together under concurrency controls. Reject overlapping selections (`OVERLAPPING_CLAIM_QUANTITY`) or incompatible physical use even if aggregate quantities would fit.
5. Confirmed receipts, losses, and physical returns update the associated allocations per portion. Financial status alone never moves stock. Apply the following rules to rejection, abandonment, partial approval, amendment, and dispute.

| Portion and claim state | Allocation consequence |
| :--- | :--- |
| Rejected, abandoned or dropped from an amendment before dispatch | Release the affected unapproved and unrecovered portions. A matching active case reservation survives until separately released. |
| Dispatched and still off branch, including rejected or pending discrepancy stock | Preserve the dispatch association and block reuse, even if the claim is rejected, abandoned or amended to exclude the portion. |
| Supplier receipt confirmed | Once claimed, the portion is consumed for new claim purposes even if rejected, abandoned or unapproved. Only the original claim may be disputed or amended for that dispatch and portion. |
| Confirmed loss | Retire the portion from new entitlement. Preserve the allocation and evidence for any existing claim, dispute or write-off. |
| Physically returned to branch | Preserve the original dispatch and claim history. Release the claim hold once the affected portion is finally rejected, abandoned or formally removed and has zero effective approved amount and zero net confirmed recovery. Receipt and claim close-out can occur in either order. Retain the hold while disputed or while an approval or confirmed recovery remains. Releasing it requires an authorised Finance decision resolving approval and applicable reversals on those exact portions, followed by the same release check under §§13.2 and 21. A new claim requires current eligibility and applicable inspection clearance. Redispatch requires a new approved return commitment. |
| Partial approval | Record exact approved and unapproved portions and amounts. Approved or recovered portions remain allocated to the original claim. Apply the custody-specific release rules to each finally unapproved portion. A portion still in dispute remains held. |
| Dispute or amendment | Append a version to the same claim, preserving stable allocation IDs for retained portions and the full original history. Apply the custody-specific release rules to removed portions. Additional portions require fresh eligibility and non-overlap checks and an authorised new version. Do not commit a reduced approval below prior net recovery without first recording any necessary Finance compensating events. Re-entry for a previously released portion requires reacquisition on current lineage while it remains eligible and free. |

**Worked lineage and allocation examples**

- **Rejected 40 returned and claimed again.** Import 100 units (origin portions 1–100). Claim A allocates 1–40 against a matching return case. Dispatch moves those 40 off branch (60 on hand + 40 in transit = 100). The supplier physically rejects all 40 and Finance records claim rejection. The 40 remain held off branch. On branch receipt, physical is 100, with 40 under inspection, and A's 40 allocations are historical and released. After clearance and eligibility review, Claim B can allocate the same 1–40 for a new approved return. The 100 origin units now comprise 40 held and 60 free under the stated terms. The branch receipt created zero additional units or rights.
- **Negative adjustment and genuine addition.** In a fresh 100-unit batch, Claim A holds 1–40. An authorised negative adjustment retires 91–100 (physical 90 = 40 held + 50 free). An attempt to remove 1–10 is blocked. A documented new addition of 5 creates a new origin (physical 95 = 40 held + 55 free). No previous holding changes.
- **Transfer, return and loss.** From 100 uncommitted units, dispatch 30 (A physical 70, transit 30). These 30 cannot be claimed while in transit. B receives 20 into a linked batch, rejects 6 for return, and reports 4 missing (A 70 + B 20 + transit 10 = 100). On source receipt, A holds 76, B holds 20, and 4 remain in transit. After confirmed loss, organisation-owned quantity is 96. With current terms and no holds, A can allocate up to 76 and B up to 20, from disjoint portions. The 4 retired portions cannot be allocated.
- **Overlap and partial approval after receipt.** Claim A holds and dispatches 1–40 of 100. Claim B requests 31–50. Those allocations would total only 60 but 31–40 overlap and the request is blocked. A separate valid request for 41–50 can hold 10. Supplier receipt confirms A's 40 (physical 60, `RETURNED` 40). Finance records approval for 1–25 and rejection for 26–40. All 40 remain attributable to A; a dispute about the 15 uses A. Of the 60 physical units, 10 are held by B and 50 are free under the stated terms.

---

## 14. Module 6 — Audit and History

**[PROPOSED]**

Every significant operation must write an audit event. The audit log is append-only. No audit record is ever modified or deleted.

### 14.1 Events to Audit

| Event Category | Examples |
| :--- | :--- |
| Authentication | Sign-in, sign-out, failed attempts, session expiry |
| Organisation | Created, settings changed, branch added/disabled |
| User management | Invited, role changed, branch assignment changed, deactivated |
| Inventory import | File uploaded, source verification outcome and provenance recorded (§22.10), validation, import applied/failed, stale/unverified override with report and per-batch decisions |
| Batch changes | Expiry condition changed, expiry corrected (`AWAITING_INSPECTION` auto-applied), quality flags applied/cleared, quantity adjusted, quarantined |
| Reservation | Quantity reserved, reservation released |
| Transfer | Proposed, approved, dispatched (`TRANSFER_OUT`), received (`TRANSFER_IN`), return-to-source (`TRANSFER_RETURN_OUT`/`TRANSFER_RETURN_IN`), discrepancy recorded, transit loss recorded (`TRANSFER_LOSS_RECORDED`), completed |
| Supplier return custody | Dispatch, rejection while held off branch, discrepancy opened/updated, supplier receipt, physical branch return, confirmed loss. Record actor, UTC time, dispatch/case and portion IDs, source and destination custody, deltas, condition, custodian/location where known, reason and evidence (§19.4). |
| Risk assessment | Assessment generated, category assigned |
| Resolution cases | Opened, submitted, approved, rejected, cancelled, reopened (rejected cases only — completed and cancelled cases cannot be reopened), completed |
| Resolution outcomes | Outcome recorded, partial outcome, unresolved expiry |
| Tasks | Created, assigned, completed, overdue, blocked |
| Supplier terms | Added, changed, verification status updated |
| Supplier claims | Prepared, submitted, acknowledged, approved/partially approved/rejected, amended, disputed, closed partially, abandoned. Record allocation creation, split, retention/consumption, release and blocked overlap/incompatible use with claim/version, portion IDs, actor, evidence and reason (§13.4). |
| Credit notes & recovery events | Credit note issued, credit note voided, credit applied (`CREDIT_APPLIED`), direct claim cash settled (`DIRECT_CLAIM`), cash settled against credit note (`AGAINST_CREDIT_NOTE`), recovery allocation recorded |
| Financial write-offs & adjustments | Financial write-off created, write-off compensating adjustment recorded, financial reversal or correction recorded |
| Configuration | Approval thresholds changed, near-expiry threshold changed, month/year expiry policy set. If source verification is enabled, audit registration, approval, scope changes, key rotation, expiry and revocation (§22.10). |
| Data privacy / security | Prohibited patient-data upload flagged, quarantined, and deleted |

> **Financial audit requirements:** Every financial audit event must capture the actor, event source (`APPLICATION`), UTC timestamp, claim ID, batch ID (where applicable), amount, currency, and supporting reference IDs (`credit_note_id`, `write_off_id`, `recovery_event_id`). Generic "credit settled" events are prohibited.

> **Note on authentication events**: Sign-in and sign-out events may be sourced from Supabase Auth infrastructure rather than the application directly. The audit log must clearly identify the event source and coverage boundaries.

### 14.2 Audit Record Fields

- Event type and sub-type.
- Event source (`APPLICATION` or `AUTH_PROVIDER` where applicable).
- Actor (user ID and name at time of event).
- Organisation and branch context.
- Entity type and entity ID affected.
- Previous value (where applicable) and new value.
- Timestamp (UTC, with timezone noted).
- Notes.

---

## 15. Module 7 — Reporting and Analytics

**[PROPOSED]**

All metrics are derived from actual records. No calculated totals or hypothetical projections may be presented as confirmed outcomes.

### 15.1 Inventory Risk Summary

- Batches by risk category and **Branch Physical Inventory Cost Exposure** (and **Organisation-Owned Inventory Cost Exposure** including inter-branch transit, supplier-return transit and pending supplier-return discrepancies under §18.2, where purchase cost data is available).
- Separate, non-overlapping display of all three risk quantity measures (Section 18.3):
  1. **Natural-Sale At-Risk Quantity** (FEFO estimate on non-expired `AVAILABLE` units).
  2. **Pending-Resolution Quantity** (`RESERVED` physical units awaiting execution).
  3. **Expired Unresolved Quantity** (`EXPIRED` unreserved `AVAILABLE` units).
  - Zero natural-sale at-risk quantity must never be presented as zero inventory risk when Pending-Resolution Quantity > 0 or Expired Unresolved Quantity > 0.
- Batches by expiry and quality / regulatory condition, with off-branch custody and branch physical claim-held portions visible separately from the three risk measures.
- Batches missing required data (cost, supplier terms, consumption history).
- Expiry distribution over the next 90, 180 days.
- Branches with the highest branch physical inventory cost exposure.

### 15.2 Case and Workflow Status

- Open cases by status and branch; cases awaiting approval and time pending.
- Median time from case creation to approval, and from approval to completion.
- Outcome distribution (by outcome category from Section 12.5).

### 15.3 Supplier Claim Summary

- Claims by lifecycle state.
- Expected credit value vs. approved value vs. settled value (always three separate columns).
- Rejection rate and recorded rejection reasons.
- Dispute rate and resolution.

### 15.4 Inventory Exposure and Loss Report

- Quantity and cost exposure by expiry condition and custody state under §§10.3A and 18.2, with pending supplier-return discrepancies shown separately and included once in the organisation total.
- Batches that expired without a completed resolution (unresolved expiry loss).
- Write-off trend over time.
- Resolved quantity and confirmed settled credit value (separately).

### 15.5 Data Quality Report

- Import success rate and records rejected per import.
- Batches missing cost data, supplier terms, or consumption data.
- Risk assessments with low confidence due to data gaps.

### 15.6 Reporting Rules

- Reports must specify date range, branch scope, and calculation methodology.
- Financial figures must clearly distinguish submitted, approved, and settled amounts.
- No report may use estimated or invented figures to fill data gaps.
- Count-based rates (e.g., 50% claim settlement rate) and value-based rates (e.g., 50% of claimed value settled) are always displayed separately.

---

## 16. Business Rules — Inventory State Dimensions

**These rules are non-negotiable. No implementation may contradict them.**

The inventory state of a batch is represented by **four independent dimensions**. These dimensions must not overwrite each other. A batch can hold a combination of values across all four dimensions simultaneously.

### 16.1 Dimension 1 — Expiry Condition

Describes the batch's expiry status.

| Value | Meaning |
| :--- | :--- |
| `VALID` | Batch is within its expiry date |
| `NEAR_EXPIRY` | Batch is within the configured near-expiry window |
| `EXPIRED` | Batch has passed its expiry date |

- Transitions are system-managed based on expiry date and configured thresholds.
- `EXPIRED` is permanent for normal operational workflows and cannot be reversed by ordinary staff.
- **Controlled Expiry Date Correction (P1-07 / P1-11):** If an expiry date was recorded incorrectly (e.g., data-entry typo) and the batch has already become `EXPIRED`, correcting it requires: (1) authoritative supporting label/document evidence, (2) explicit **Administrator+** approval, and (3) preservation of both original and corrected values in the immutable audit trail. Upon correction to a future date, the system **automatically applies `AWAITING_INSPECTION` to `Quality_Flags`** (and logs `EXPIRY_CORRECTED` + `INSPECTION_FLAG_APPLIED`), ensuring `Saleable_Quantity` remains `0` until a **Manager+** explicitly inspects the physical stock and clears `AWAITING_INSPECTION` (`INSPECTION_CLEARED`).
- A batch that is `NEAR_EXPIRY` becomes `EXPIRED` when its expiry date passes. It does not return to `VALID`.

### 16.2 Dimension 2 — Quality / Regulatory Conditions (Non-Exclusive Flags)

**[Revised in v0.7 — converted from single-value enum to coexisting condition flags]**

Rather than a single mutually exclusive value, quality and regulatory state is represented by **sets of active restriction flags** on the affected portions of each batch. Whole-batch restrictions apply to all portions, including linked off-branch portions where applicable. An empty flag set (`∅`) represents `NORMAL` (unrestricted). Multiple conditions **coexist** without overwriting one another.

| Flag | Meaning | System vs. Authorised | Who May Apply | Who May Clear |
| :--- | :--- | :--- | :--- | :--- |
| *(None / `∅`)* | `NORMAL` — No quality or regulatory restriction | Derived when all flags are cleared | — | — |
| `QUARANTINED` | Physically segregated pending investigation, recall, or inspection | User-authorised (or auto-applied with `RECALLED`) | Manager+ (or System on `RECALLED` / `EXPIRED` transit receipt) | Manager+ with documented investigation closure reason |
| `RECALLED` | Subject to a formal manufacturer/regulatory recall notice | User-authorised (Administrator+) | Administrator+ with recall notice reference | Administrator+ with formal recall closure evidence (does **not** auto-clear `QUARANTINED`) |
| `DAMAGED` | Physically compromised | User-authorised | Pharmacist+ / Manager+ with damage evidence | Manager+ only if recorded in error (audit reason required) |
| `AWAITING_INSPECTION` | Received (e.g., via import or transfer) and not yet cleared | System/User at receipt | System on flagged receipt or Manager+ | Manager+ / Pharmacist+ upon documented inspection pass |

**Coexistence & Precedence Rules:**
1. **Simultaneous conditions:** A batch may simultaneously hold `{RECALLED, QUARANTINED}`, `{DAMAGED, QUARANTINED}`, `{EXPIRED (Dim 1), QUARANTINED}`, `{RECALLED, DAMAGED, QUARANTINED}`, or `{AWAITING_INSPECTION, QUARANTINED}`. Applying a new flag **adds** to the set and never clears existing flags.
2. **Automatic quarantine on recall:** Applying `RECALLED` automatically adds `QUARANTINED` if not already present.
3. **Independent clearance:** Clearing `RECALLED` (after recall closure) preserves `QUARANTINED` until a Manager+ separately closes the quarantine investigation. Clearing any flag preserves full immutable history.
4. **Action blocking:** Whenever **any** restriction flag is active (`Quality_Flags ≠ ∅`), ordinary sale/dispensing and ordinary transfer-for-sale are **blocked** (`Sale_Eligible = FALSE`).

### 16.3 Dimension 3 — Quantity Allocation

**[Revised in v0.7 — separated physical allocation from sale eligibility]**

Describes how a batch's inventory is classified in the quantity ledger (Section 10.3A). Allocation is tracked per quantity portion, not as a single batch-level enum.

| Value | Classification | Meaning |
| :--- | :--- | :--- |
| `AVAILABLE` | Physical on-hand (branch) | Unreserved physical stock at the branch (not allocated to any active case). **Does not by itself imply sale eligibility** — `Saleable_Quantity` is determined separately per Section 16.5. |
| `RESERVED` | Physical on-hand (branch) | Physical stock at the branch allocated to an active resolution case (not yet physically removed; `Saleable_Quantity = 0`). |
| `IN_TRANSIT` | Organisation-owned (inter-branch transit) | Stock dispatched from source branch (`TRANSFER_OUT`) awaiting receipt at destination (`TRANSFER_IN`; `Saleable_Quantity = 0`). |
| `SUPPLIER_RETURN_IN_TRANSIT` | Organisation-owned (return transit) | Dispatched supplier-return stock outside branch custody, including documented rejection where custody remains known and physical branch return is pending. |
| `SUPPLIER_RETURN_PENDING_DISCREPANCY` | Organisation-owned (under investigation) | Reported missing, damaged without custody acceptance, or otherwise unresolved. Separate from transit and excluded from sale and branch on-hand. |

- Multiple allocation values can apply to portions of the same batch simultaneously (e.g., 70 units `AVAILABLE`, 20 units `RESERVED` physically on hand, plus 10 units `IN_TRANSIT`).
- `AVAILABLE + RESERVED = Physical quantity on hand` at the branch.
- `RESERVED` quantity cannot be allocated to a second active case.
- When a reservation is released, that quantity returns to `AVAILABLE`. Claim holds remain governed by §13.4. Its derived `Sale_Eligible` status continues to be governed by §16.5 — releasing a reservation never makes expired or restricted stock saleable.

### 16.4 Dimension 4 — Disposition (Physical)

Records the cumulative terminal physical outcome for units that have been removed from a batch's active inventory via movement records (Section 10.3A).

| Value | Meaning |
| :--- | :--- |
| `ACTIVE` | The branch batch has positive physical on-hand or positive attributable custody in any off-branch state in §10.3A. |
| `BRANCH_DEPLETED` | Branch physical on-hand is zero. May coexist with `ACTIVE` if off-branch custody remains. |
| `ZERO_BALANCE` | On-hand and all three attributable off-branch custody balances are zero. The branch batch remains in organisation history. |
| `RETURNED` | Quantity whose supplier custody acceptance is confirmed, independently of claim status |
| `TRANSFERRED_OUT` | Quantity whose inter-branch transfer is receipt-confirmed at the destination branch (historical movement outcome on the source batch) |
| `DISPOSED` | Quantity physically destroyed/disposed following an authorised procedure |
| `LOST_IN_TRANSIT` | Quantity confirmed lost/unrecovered in inter-branch or supplier-return transit (distinct from `DISPOSED`; eligible for Finance write-off) |

- Evaluate lifecycle on each organisation-owned branch batch, including its unresolved dispatch balances. A destination receipt shifts custody to its own linked batch. A consolidated view across those linked batches remains active while any linked custody remains. A financial claim or terminal history alone contributes no custody. Authorised incoming movements or new stock can reactivate a historical batch.
- `RETURNED`, `TRANSFERRED_OUT`, `DISPOSED`, and `LOST_IN_TRANSIT` are terminal physical dispositions for the affected quantity on the source batch. They are derived from immutable movement records and cannot be reversed.
- `DISPOSED` requires an approved case and documented disposal procedure before it may be recorded.
- Physical disposition and financial write-off are explicitly separate:
  - **Physical disposition** (`DISPOSED`) records what happened to the stock.
  - **Financial write-off** is a separate accounting record maintained by Finance (see Section 21.3).
  - A batch quantity may be physically disposed without the financial write-off being recorded yet.
  - A financial write-off may be recorded without immediate physical disposal (e.g., when stock is confirmed lost).
- `WRITTEN_OFF` is **not** a physical inventory disposition. It is a financial accounting event and must not appear as a disposition in the quantity ledger.
- A batch may have different dispositions applied to portions of its quantity (e.g., 30 units `RETURNED`, 20 units `DISPOSED`, 50 units still `ACTIVE`).

### 16.5 Quantity-Aware Sale Eligibility & Permitted Action Matrix

**[Revised in v0.8 — made sale eligibility explicitly quantity-aware via `Saleable_Quantity`]**

Sale eligibility is evaluated on each quantity portion (§§10.3A and 13.4).

```
Sale_Eligible(portion) = custody == AVAILABLE
                    AND Expiry Condition ∈ {VALID, NEAR_EXPIRY}
                    AND Quality_Flags(portion) == ∅
                    AND Branch.status == ACTIVE
                    AND no incompatible hold on the portion

Saleable_Quantity(batch) = Σ quantity of portions where Sale_Eligible(portion)
```

Any sale/dispensing or transfer-for-sale request must select those exact eligible portions and must fit within `Saleable_Quantity(batch)`. An approved transfer may dispatch its own reserved portions after rechecking expiry, quality, branch status and its original authorisation under §12.8. Reserved, off-branch and claim-held portions cannot be selected for ordinary sale.

| Action | Expiry Condition | Quality Condition (`Quality_Flags`) | Reservation Type | Required |
| :--- | :--- | :--- | :--- | :--- |
| Normal sale / dispensing | `VALID` or `NEAR_EXPIRY` | `∅` (`NORMAL` only) | None (`Sale_Eligible = TRUE` required) | Authorised transaction |
| Reserve for ordinary resolution case | `VALID` or `NEAR_EXPIRY` | `∅` (`NORMAL` only) | Ordinary | Approved case |
| Internal transfer for sale at destination | `VALID` or `NEAR_EXPIRY` | `∅` (`NORMAL` only) | Ordinary | Approved case; destination confirmed |
| Reserve for supplier return (non-expired) | `VALID` or `NEAR_EXPIRY` | `∅` or `{DAMAGED}` (not `RECALLED`) | Supplier return | Supplier terms; eligibility assessed; approved case |
| Reserve for supplier return (expired) | `EXPIRED` | `∅` or `{DAMAGED}` (not `RECALLED`) | Supplier return (special) | Supplier terms confirming expired-stock return; eligibility assessed; Administrator approval; approved case |
| Reserve for recall-related return | Any | Contains `RECALLED` | Recall (special) | Formal recall notice; separate authorised recall workflow; Administrator approval |
| Apply / release `QUARANTINED` | Any | Any | None — quality flag change | Manager+ authorisation; reason documented |
| Authorised disposal | Any | `QUARANTINED`, `RECALLED`, `DAMAGED`, or `EXPIRED` | Disposal | Approved case; disposal procedure documented |
| Write-off (financial) | Any | Any | None — financial record only | Finance user; reason documented |

> **Hard rules:**
> 1. `EXPIRED` stock and restricted stock (`Quality_Flags ≠ ∅`) must **never** have `Sale_Eligible = TRUE` or enter ordinary sale/transfer-for-sale workflows. Retaining unreserved units in physical `AVAILABLE` allocation does **not** make them saleable.
> 2. `EXPIRED` stock **may** be reserved for a supplier return case or recall-related return case, subject to documented supplier terms confirming eligibility and Administrator-level approval.
> 3. Releasing a reservation returns units to physical `AVAILABLE` allocation, never overriding `Sale_Eligible = FALSE`.
> 4. Financial write-off is not a quantity reservation and does not affect the quantity ledger allocation.

---

## 17. Business Rules — Expiry Date Handling

### 17.1 Source Value Preservation

- The original expiry value from the import file or manual entry is preserved as the **expiry source value**.
- The source value must never be silently overwritten.
- If an expiry date is corrected, both the original and the corrected value are recorded with an audit entry.

### 17.2 Expiry Precision

Medicines may carry expiry dates at different precisions as printed on the label:

| Precision | Example | Storage |
| :--- | :--- | :--- |
| `EXACT_DATE` | 30/06/2025 | Stored as the calendar date |
| `MONTH_YEAR` | 06/2025 | Stored as month and year; interpreted per Section 17.3 |

The precision type must be recorded with the batch.

### 17.3 Month/Year Interpretation

**[Open Decision — See Section 32]**

When expiry is expressed as month/year only, an interpretation policy must be agreed and explicitly configured:

- **Last day of the stated month** (e.g., June 2025 → 30 June 2025) — most common interpretation.
- **First day of the stated month** (e.g., June 2025 → 1 June 2025) — conservative interpretation.

The selected interpretation must be documented in the organisation's configuration. It must not be silently assumed.

This interpretation must be validated against applicable product labelling and regulatory requirements before implementation. The platform must not invent a universal legal interpretation.

**Fail-Safe Interim Behaviour (when unconfigured):**
- If an organisation has **not** configured an approved month/year interpretation policy, the platform must **not** silently pick first-day or last-day.
- The original `expiry_source_value` is preserved, and any expiry-dependent risk assessment, FEFO calculation, ordinary sale eligibility, transfer, or return action on `MONTH_YEAR` batches is **blocked/held** (`CONFIGURATION_REQUIRED`) until an Administrator configures the policy.

### 17.4 Business-Date Comparisons

- All expiry date comparisons for business purposes (days remaining, near-expiry threshold) use the **organisation's configured timezone**, not UTC.
- A batch is considered expired when the current business date in the organisation's timezone is after the interpreted expiry date.
- Expiry must not be calculated by converting a date-only expiry into a UTC timestamp and comparing to a UTC clock, as this can shift the calendar expiry date depending on timezone.

### 17.5 Near-Expiry Window

- The near-expiry window is configurable per organisation.
- Default: 90 days. Minimum: 14 days. Maximum: 180 days.
- Days remaining = Interpreted expiry date − Today's business date (in the organisation's timezone), expressed in full calendar days.

---

## 18. Business Rules — Inventory Exposure and Risk Calculations

**Confirmed Decision**: The platform supports both inventory cost exposure and estimated at-risk quantity. A demand-based loss estimate is a future capability — not an MVP commitment.

### 18.1 Distinct Exposure and Recovery Concepts

The following are separate concepts. They must never be conflated or presented interchangeably:

| Concept | Definition | MVP Status |
| :--- | :--- | :--- |
| **Inventory Cost Exposure** | Documented quantity × documented purchase cost per unit (defined at branch physical, reserved subset, and organisation-owned levels in Section 18.2) | ✅ MVP |
| **Natural-Sale At-Risk Quantity** | Estimated non-expired `AVAILABLE` units expected to remain unsold at expiry under FEFO (Section 18.3) | ✅ MVP |
| **Pending-Resolution Quantity** | `RESERVED` physical units earmarked for a resolution case but not yet physically removed (Section 18.3) | ✅ MVP |
| **Expired Unresolved Quantity** | `EXPIRED` unreserved `AVAILABLE` physical units not yet reserved or physically disposed/returned (Section 18.3) | ✅ MVP |
| **Potentially Recoverable Value** | Estimated value recoverable only when an eligible resolution pathway is supported by documented evidence (e.g., verified supplier return terms) | ✅ MVP (only when evidence exists) |
| **Actual Settled / Recovered Value** | Confirmed financial value actually received or irrevocably applied to the organisation's account | ✅ MVP |
| **Demand-Based Loss Estimate** | Projected financial loss based on validated demand modelling | ❌ Future only |

> **Do not label inventory cost exposure as expected financial loss, and do not present potentially recoverable value as confirmed recovery.** A batch being near-expiry does not guarantee it will expire unsold, and a submitted claim is not settled cash.

### 18.2 Inventory Cost Exposure

**[Revised in v0.6 — unified branch physical, reserved subset, and organisation-owned cost exposure definitions]**

To prevent branch totals and organisation totals from diverging or double-counting reserved or in-transit stock, the platform defines three explicit cost exposure measures:

1. **Branch Physical Inventory Cost Exposure** *(per branch batch)*:
   ```
   Branch Physical Exposure = Physical Quantity on Hand × Documented Purchase Cost per Unit
   ```
   Where `Physical Quantity on Hand = AVAILABLE + RESERVED` at that branch (all off-branch custody is excluded).

2. **Branch Reserved Inventory Cost Exposure** *(subset of Branch Physical Exposure — never added on top of it)*:
   ```
   Branch Reserved Exposure = RESERVED Quantity × Documented Purchase Cost per Unit
   ```

3. **Organisation-Owned Inventory Cost Exposure** *(across all branches and off-branch custody)*:
   ```
   Organisation-Owned Exposure = (Σ Branch Physical Exposure across all branches)
                               + (Σ IN_TRANSIT × Documented Purchase Cost per Unit)
                               + (Σ SUPPLIER_RETURN_IN_TRANSIT × Documented Purchase Cost per Unit)
                               + (Σ SUPPLIER_RETURN_PENDING_DISCREPANCY × Documented Purchase Cost per Unit)
   ```

**Valuation rules:**
- Use the fixed MVP basis in §9.3. Carry the documented batch-level cost applicable to each portion into off-branch custody and through linked receipts and returns. Preserve distinct cost attribution when a destination receipt joins an existing batch.
- If purchase cost per unit is missing for a portion, its exposure is `null` and displayed as `Cost data missing`. Exclude that portion from monetary sums, retain it in quantity totals and flag it in Data Quality reports. Label aggregated monetary totals as known-cost exposure when cost is incomplete.
- **Partial transfers, supplier returns, and disposals:** Once units are `RETURNED`, `DISPOSED`, or `LOST_IN_TRANSIT`, they leave organisation custody and are excluded from Inventory Cost Exposure. Once units are dispatched (`TRANSFER_OUT` or `SUPPLIER_RETURN_DISPATCH`), they leave Branch Physical Exposure and move into the `IN_TRANSIT` / `SUPPLIER_RETURN_IN_TRANSIT` component of Organisation-Owned Exposure until receipt confirmation, return-to-branch or confirmed loss. Moving stock into a pending discrepancy balance shifts only its exposure component. Report the custody components separately and never add a reserved subset on top of physical exposure.

### 18.3 Risk Quantity Measures & Sequential FEFO Algorithm

**[Revised in v0.6 — defined three mutually disjoint risk measures (Natural-Sale At-Risk, Pending-Resolution, Expired Unresolved) and added all 6 reservation/expiry worked examples]**

#### 1. Three Mutually Disjoint Risk Measures (Zero Double-Counting)

Every physical unit on hand at a branch (`Physical quantity on hand = AVAILABLE + RESERVED`) falls into at most **one** of the following three non-overlapping risk measures:

| Measure | Eligible Pool | Calculation |
| :--- | :--- | :--- |
| **1. Natural-Sale At-Risk Quantity** | Sale-eligible `AVAILABLE` portions (§16.5) | `max(0, Q_i − A_i)` from the sequential FEFO algorithm below (`0` for `EXPIRED` batches, because expired stock cannot be sold) |
| **2. Pending-Resolution Quantity** | All `RESERVED` physical units (whether `VALID`, `NEAR_EXPIRY`, or `EXPIRED` under an approved special supplier-return/recall reservation) | Sum of active `RESERVED` units on the batch awaiting dispatch, disposal or release |
| **3. Expired Unresolved Quantity** | `EXPIRED` unreserved `AVAILABLE` units (`Today > Interpreted_Expiry_Date` and not `RESERVED`) | `AVAILABLE` physical units on an `EXPIRED` batch not yet reserved or physically disposed/returned |

> **Non-overlapping invariant:** Because `Natural-Sale At-Risk` evaluates only non-expired `AVAILABLE` units, `Expired Unresolved` counts only expired `AVAILABLE` units, and `Pending-Resolution` counts only `RESERVED` units, **no physical unit can ever be counted in more than one measure**:
> `Natural-Sale At-Risk + Pending-Resolution + Expired Unresolved ≤ Physical quantity on hand`.
> *(Note: If a report displays "Expired Reserved" as a sub-breakdown of Pending-Resolution Quantity, it is explicitly labelled as a subset of Pending-Resolution and never added again to Expired Unresolved.)*

> **No false "risk-free" state:** A batch with `AVAILABLE = 0` and `RESERVED = 100` has `Natural-Sale At-Risk = 0`, **but** `Pending-Resolution = 100`. Dashboards and reports must display all three measures so a fully reserved batch never appears risk-free before physical execution completes.

#### 2. Time Horizon & Day-Count Convention
- **Business date**: `Today` is the current calendar date in the organisation's configured timezone.
- **Expiry date inclusion**: An otherwise sale-eligible portion can be dispensed on `Today` through and including its `Interpreted_Expiry_Date`. Therefore, the inclusive selling horizon in full calendar days is:
  - `Days_Horizon_i = max(0, (Interpreted_Expiry_Date_i − Today) + 1)` when `Today ≤ Interpreted_Expiry_Date_i`.
  - If `Today > Interpreted_Expiry_Date_i`, the batch is already `EXPIRED` and `Days_Horizon_i = 0`.
- **Daily demand (`d`)**: Validated average daily demand (units/day) for the product at that branch (Section 18.4).

#### 3. Sequential FEFO Formulation

Order all **eligible** batches of the same product at the same branch chronologically by `Interpreted_Expiry_Date ASC` (deterministic tie-breaker: earliest `created_at` timestamp, then batch ID): `B_1, B_2, ..., B_n`.

For batch `i` (`1 ≤ i ≤ n`):
- `Q_i` = **eligible remaining quantity** in batch `i` for ordinary FEFO demand allocation (units). Use `Saleable_Quantity` under §16.5.
- `D_i` = **projected cumulative demand** available for allocation from `Today` through batch `i`'s expiry horizon: `D_i = d × Days_Horizon_i` (units).
- `P_i` = **total eligible quantity in earlier-expiring batches** (`1` through `i − 1`) that has priority under FEFO:
  - Note: Under sequential chronological consumption, any earlier batch `B_j` (`j < i`) can absorb at most its own `Q_j` units (and if `B_j` expires before depleting, it only consumes `A_j` units before expiring). Formally, `P_i = Σ_{j=1}^{i-1} A_j` (the cumulative demand already absorbed by earlier-expiring batches `B_1 ... B_{i-1}`).
- `A_i` = **demand allocated to batch `i`** (units):
  ```
  A_i = min(Q_i, max(0, D_i − P_i))
  ```
- **`At-risk quantity_i`** = estimated units of batch `i` remaining unsold at expiry:
  ```
  At-risk quantity_i = max(0, Q_i − A_i)
  ```

> **Assumptions and limitations:** This deterministic formula assumes steady daily demand equal to `d`, strict FEFO dispensing order at the branch, no future incoming stock before expiry, and no substitution between products. It is an explainable operational estimate, not a guaranteed sales forecast.

#### 4. Reservation Treatment & Physical vs. Operational Availability

A workflow reservation does **not** mean stock has been physically resolved or removed. The calculation distinguishes **physical on-hand quantity**, **available-to-reserve quantity**, **reserved quantity (pending execution)**, and **quantities already physically resolved**:

| Inventory State / Scenario | Included in `Q_i` (Ordinary FEFO Sale)? | Included in Branch Physical Cost Exposure? | Handling Explanation |
| :--- | :---: | :---: | :--- |
| **Unreserved (`AVAILABLE`)** | Only portions eligible under §16.5 | ✅ Yes | Held/unavailable-for-sale portions stay visible in branch physical exposure. |
| **Reserved for Supplier Return (not yet physically returned)** | ❌ No | ✅ Yes (tracked as *Reserved — Pending Execution*) | Physically still on the shelf, so it remains in total cost exposure, but excluded from ordinary sale `Q_i` because it is earmarked for return |
| **Reserved for Internal Transfer (not yet dispatched)** | ❌ No | ✅ Yes (tracked as *Reserved — Pending Execution*) | Earmarked for transfer out; excluded from ordinary branch sale `Q_i` until dispatched or released |
| **Inter-branch transit, supplier-return transit and pending supplier-return discrepancy** | ❌ No | ❌ No | Included separately in organisation-owned exposure (§18.2). |
| **Completed Physical Return (`RETURNED`)** | ❌ No | ❌ No (physically removed) | Physically left the branch; no longer on hand |
| **Physically Disposed (`DISPOSED`)** | ❌ No | ❌ No (physically removed) | Physically destroyed; no longer on hand |
| **Reservation cancelled or released** | Only portions eligible under §16.5 | ✅ Yes | A separate claim hold or quality restriction can still block sale. |

#### 5. Worked Numerical Examples

Assume a single branch has `Today = 1 December`, inclusive expiry convention (`Days_Horizon = (Expiry − 1 Dec) + 1`), and validated daily demand `d = 10 units/day`.

**Example A: Sequential FEFO Allocation (All Fully Depleted)**
- Batch A: `Q_A = 100`, Expiry `10 December` → `Days_Horizon_A = 10 days` → `D_A = 10 × 10 = 100`
- Batch B: `Q_B = 100`, Expiry `20 December` → `Days_Horizon_B = 20 days` → `D_B = 10 × 20 = 200`
- Batch C: `Q_C = 100`, Expiry `30 December` → `Days_Horizon_C = 30 days` → `D_C = 10 × 30 = 300`

| Batch | `Q_i` | `D_i` | `P_i` (`Σ earlier A_j`) | `A_i = min(Q_i, max(0, D_i − P_i))` | `At-risk quantity_i = Q_i − A_i` |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **A** | 100 | 100 | 0 | `min(100, 100) = 100` | **0 units** |
| **B** | 100 | 200 | 100 | `min(100, 100) = 100` | **0 units** |
| **C** | 100 | 300 | 200 | `min(100, 100) = 100` | **0 units** |

**Example B: Partial Depletion**
Same dates (`Days_Horizon_A = 10`, `Days_Horizon_B = 20`), `d = 10 units/day`, but Batch A has `Q_A = 130` and Batch B has `Q_B = 120`:
- **Batch A**: `D_A = 100`, `P_A = 0` → `A_A = min(130, 100) = 100` → **`At-risk quantity_A = 130 − 100 = 30 units`** (Batch A partially depletes by 100 units and expires on 10 Dec with 30 units unsold).
- **Batch B**: `D_B = 200`, `P_B = A_A = 100` (since only 100 units of demand were absorbed by Batch A before it expired) → `A_B = min(120, 200 − 100) = 100` → **`At-risk quantity_B = 120 − 100 = 20 units`**.

**Example C: Available + Reserved Stock (Pending Execution, Not Physically Resolved)**
Batch A has `100` physical units on hand, Expiry `10 December` (`D_A = 100`), `d = 10 units/day`. A resolution case reserves `40` units for a supplier return, but physical dispatch has **not** occurred yet:
- `AVAILABLE` (`Q_A`) = `60` physical units; `RESERVED` = `40` physical units.
- **Natural-Sale At-Risk Quantity** = `60 − min(60, 100) = 0` units (the 60 unreserved units are expected to sell).
- **Pending-Resolution Quantity** = `40` units (still physically on hand and exposed until dispatch).
- **Expired Unresolved Quantity** = `0` units.
- Total physical exposure still covers all `100` units on hand (`60 + 40 = 100`).

**Example D: Fully Reserved Batch (`AVAILABLE = 0`, `RESERVED = 100`)**
Suppose all `100` units of Batch A are reserved for a supplier return case not yet dispatched:
- **Natural-Sale At-Risk Quantity** = `0` units (`Q_A = 0`).
- **Pending-Resolution Quantity** = `100` units.
- **Expired Unresolved Quantity** = `0` units.
- Because `Pending-Resolution = 100`, the batch is **not** risk-free and remains visible on risk dashboards while reservations remain. After dispatch the off-branch quantity appears in custody reporting under §18.2.

**Example E: Partially Executed Supplier Return & Failed Return**
Continuing Example C (`60 AVAILABLE`, `40 RESERVED` for supplier return):
- *Partially executed return:* Dispatch 25 of the 40 reserved units (`SUPPLIER_RETURN_DISPATCH`). Then branch physical is 75 (60 available + 15 reserved), pending resolution is 15, and 25 are in supplier-return transit. The organisation still owns 100 units.
  - Supplier custody acceptance for the 25 (`SUPPLIER_RETURN_RECEIPT_CONFIRMED`) sets `RETURNED = 25` and clears transit. The 15 were declined before dispatch and are released at case completion. Branch and organisation physical quantity is 75, all unreserved.
  - `Pending-Resolution` is now 0. Assuming the 75 have no sale restrictions, they enter FEFO evaluation. The case outcome is `PARTIALLY_RESOLVED`.
- *Failed supplier return (0 returned):* The `40`-unit reservation is cancelled/released back to `AVAILABLE` (`AVAILABLE = 100`, `RESERVED = 0`), restoring `Q_A = 100` (`Pending-Resolution = 0`).

**Example F: Batch Expires While Reserved vs. Reservation Released After Expiry**
Suppose Batch A (`60 AVAILABLE`, `40 RESERVED` for a special supplier return) passes `10 December` without selling the 60 available units and without dispatching the 40 reserved units (`Today = 12 December`):
- *While reservation remains active:*
  - **Natural-Sale At-Risk Quantity** = `0` units (batch is `EXPIRED`; cannot be sold).
  - **Pending-Resolution Quantity** = `40` units (the 40 `RESERVED` units — flagged for immediate eligibility reassessment per Safety Rule 11, **not** counted in Expired Unresolved).
  - **Expired Unresolved Quantity** = `60` units (the 60 unreserved `AVAILABLE` expired units).
  - Check: `0 + 40 + 60 = 100` physical units on hand (**zero double-counting**).
- *If the 40-unit reservation is then cancelled/released after expiry:*
  - `40` units move from `RESERVED` to `AVAILABLE` (still `EXPIRED`).
  - **Pending-Resolution Quantity** = `0` units; **Expired Unresolved Quantity** = `100` units (`0 + 0 + 100 = 100`).

#### 6. Confidence and Fallback Rules

| Situation | Handling |
| :--- | :--- |
| Velocity data unavailable (< 30 days) | Natural-Sale At-Risk Quantity = full `Saleable_Quantity` under §16.5 (`CONSERVATIVE FALLBACK — velocity unavailable`). Pending-Resolution (`RESERVED`) remains reported separately. |
| Batch already expired (`Today > Interpreted_Expiry_Date`) | Natural-Sale At-Risk Quantity = `0` (cannot be sold). Unreserved `AVAILABLE` units go to **Expired Unresolved Quantity**; `RESERVED` units remain in **Pending-Resolution Quantity** (never double-counted). |
| Batch is `QUARANTINED`, `RECALLED`, or `DAMAGED` (non-expired) | Excluded from natural-sale FEFO depletion; unreserved units flagged for quarantine/disposal review, reserved units in Pending-Resolution. |
| Stockout periods detected in velocity data | Velocity may be understated. Confidence reduced. Flag with reason. |
| Returns or unusual periods distort velocity | Flag with reason. Confidence reduced. |

> **Important**: When velocity is unavailable, displaying the full available quantity as at-risk is a **conservative fallback**, not a validated prediction. It must be labelled clearly so users understand the absence of a demand-based estimate.

### 18.4 Consumption Velocity

- Velocity is calculated only when at least 30 calendar days of validated consumption or sales records exist for the product at the branch.
- Average daily demand = Total units consumed in the period ÷ Number of calendar days in the period.
- Periods with known stockouts must be identified; demand during those periods may be understated.
- If stockout periods are present: velocity is calculated but flagged with reduced confidence.
- Returns, adjustments, and unusual consumption periods that distort the average must be identified and reported.
- If fewer than 30 days of data exist: velocity is `null` and the depletion estimate is marked `UNAVAILABLE`.
- Velocity data gaps are reported explicitly. Industry averages must not substitute for missing branch data.

### 18.5 Calculation Record

Every exposure and at-risk quantity calculation records:

- Calculation timestamp.
- Rule version applied.
- All inputs used: quantity, cost, velocity, days remaining, existing reservations, batch count for the product.
- Confidence level and reasons for any reduction.
- Data gaps identified.
- FEFO allocation assumptions applied.

Calculations must be reproducible and auditable.

---

## 19. Business Rules — Resolution Eligibility

### 19.1 Eligible Actions

**Confirmed Decision**: Expired stock may be eligible for supplier return or recall-related reverse logistics, subject to documented eligibility. The blanket restriction that expired stock can never be returned has been replaced by an eligibility assessment requirement.

| Action | Code | Eligibility Conditions |
| :--- | :--- | :--- |
| Supplier return | `SUPPLIER_RETURN` | Supplier terms on record and verified, batch within documented return conditions, applicable eligibility assessed, authorised case exists. Separate claim allocations follow §13.4. |
| Recall-related return | `RECALL_RETURN` | Formal recall notice active, separate authorised recall workflow, regulatory guidance followed |
| Internal branch transfer | `INTERNAL_TRANSFER` | Destination branch identified and active, source batch expiry condition is `VALID` or `NEAR_EXPIRY`, quality condition is `NORMAL`, transfer authorised, receiving branch confirmed |
| Quarantine | `QUARANTINE` | Manager+ authorisation, reason documented |
| Authorised disposal | `DISPOSAL` | Applicable quality / regulatory condition for disposal, approved case, disposal procedure documented |
| Quantity adjustment | `ADJUSTMENT` | Authorised by Manager+; reason documented; discrepancy between recorded and physical count verified |

### 19.2 Action Eligibility Table

| Situation | Correct Handling |
| :--- | :--- |
| No supplier terms on record | Mark as `UNKNOWN — terms not documented` |
| Supplier terms exist but unverified | Mark as `UNKNOWN — terms not verified` |
| Return window has closed | Mark as `INELIGIBLE — return window closed on [date]` |
| Batch is `EXPIRED`; supplier return | Eligibility assessment required — depends on documented supplier terms and applicable regulatory requirements; not automatically prohibited |
| Batch is `EXPIRED`; ordinary sale or transfer for sale | `INELIGIBLE` — hard rule, never permitted |
| Batch is `RECALLED` | Recall workflow only; ordinary resolution prohibited until recall is resolved |
| Batch is `QUARANTINED` | No ordinary action; quarantine release (Manager+) or approved disposal only |
| Donation to NGO | Not in MVP scope |

### 19.3 Transfer Rules

- The system identifies which branches within the same organisation have stock deficits for the same product.
- A transfer suggestion requires a case and approval by an authorised approver distinct from its opener (§§12.7 and 20).
- New transfer reservations can select only eligible, uncommitted `AVAILABLE` source portions. Dispatch consumes the transfer's own `RESERVED` portions after the safety recheck in §16.5.
- Both branches must be in the same organisation and must be active.
- Destination branch must confirm the transfer before stock is dispatched.

### 19.4 Supplier-Return Physical Custody Lifecycle

An authorised case reserves identified, eligible quantities under §§10.4 and 20. Each dispatch has its own reference and tracks the exact portions, their last documented custodian, and evidence of changes. Record partial events separately by portion and apply each movement atomically. Let `q > 0` be the size of a previously unresolved portion in the specified source state.

| Event | Source → destination and deltas | Required evidence or control |
| :--- | :--- | :--- |
| `SUPPLIER_RETURN_DISPATCH` | Branch `RESERVED −q` → `SUPPLIER_RETURN_IN_TRANSIT +q` | Physical handover for the approved case, with dispatch evidence. Branch physical decreases by q and organisation-owned quantity is unchanged. |
| Supplier rejects while still with supplier or carrier | Record rejection on the portion, with zero quantity deltas. A known held portion stays in `SUPPLIER_RETURN_IN_TRANSIT`. A portion already under investigation stays pending. | Document rejection, known custodian and return arrangements. A physical scan or acknowledgement of location alone does not establish acceptance into supplier custody. |
| `SUPPLIER_RETURN_DISCREPANCY` | `SUPPLIER_RETURN_IN_TRANSIT −q` → `SUPPLIER_RETURN_PENDING_DISCREPANCY +q` | Document shortage, damage without confirmed acceptance, or uncertain custody. Known damage on rejected stock stays in transit if custody is confirmed and no investigation is needed. Otherwise the affected portion moves to pending. Record investigation updates against that pending portion with zero additional quantity delta. |
| `SUPPLIER_RETURN_RECEIPT_CONFIRMED` | `SUPPLIER_RETURN_IN_TRANSIT` or `SUPPLIER_RETURN_PENDING_DISCREPANCY −q` → terminal `RETURNED +q` | Evidence of documented supplier custody acceptance for those units. If the supplier accepts damaged units physically, record the accepted quantity and damage separately. A supplier who physically holds damaged units but refuses them follows rejection or discrepancy handling. Financial approval is independent. |
| `SUPPLIER_RETURN_REJECTED_RETURN_TO_BRANCH` | `SUPPLIER_RETURN_IN_TRANSIT` or `SUPPLIER_RETURN_PENDING_DISCREPANCY −q` → dispatching branch `AVAILABLE +q` | Branch confirms actual receipt, links the original portions and records condition. Apply `AWAITING_INSPECTION` on return and `DAMAGED`/`QUARANTINED` where applicable. Preserve expiry and existing restrictions. If a supplier later sends back units after terminal acceptance, block ordinary return-to-branch processing and route to authorised inventory and claim reconciliation. Preserve the original terminal record and prevent new claim rights while the original claim entitlement is consumed. |
| `SUPPLIER_RETURN_LOSS_RECORDED` | `SUPPLIER_RETURN_PENDING_DISCREPANCY −q` → terminal `LOST_IN_TRANSIT +q` | Authorised investigation confirms unrecovered loss with evidence and reason. Rejection, reported damage and a delivery shortage alone cannot establish loss. Finance assesses write-off independently (§21.3). |

Open rejected and discrepancy portions remain in organisation-owned custody and exposure. A partial receipt can settle one portion and leave distinct rejected, pending, or still-transiting portions open. Record damage at the actual receiving party. Stock found after a shortage can close through documented supplier custody acceptance or verified return to branch. Pending stock stays pending while the evidence is inconclusive.

Close-out requires effective branch permission and assignment under §7.5, with Manager+ reconciliation of custody exceptions and Administrator management of existing cases on disabled branches. For supplier returns, a disabled branch allows only the authorised close-out of existing dispatches. Explicit access denials still take precedence.

After any dispatch the case stays `IN_PROGRESS` and cannot be cancelled. It can close as `COMPLETED` only when every dispatch satisfies §10.3A with both off-branch supplier balances zero, all scoped outcomes are recorded, and remaining undispatched reservations are released. Use `RETURNED_TO_SUPPLIER` only when all case units have confirmed supplier custody acceptance. Use `RETURN_REJECTED_AND_RECOVERED` for full recovery of dispatched stock to the branch with zero supplier acceptances or losses, `RETURN_TRANSIT_LOSS_CONFIRMED` for full loss of dispatched stock, and `PARTIALLY_RESOLVED` for other mixed final results. Without dispatch, follow the pre-dispatch release and case rules in §12. The claim lifecycle and allocation rules remain independent (§13).

**Worked custody examples** (unless stated otherwise, start with 100 physical units and dispatch 40 after reservation)

1. **Full dispatch receipt.** Dispatch leaves 60 on hand + 40 return transit = 100 owned. Confirm supplier receipt of 40 and record 40 terminal `RETURNED`. Organisation custody falls to 60 and the 40-unit case may complete.
2. **Partial receipt and branch return.** Supplier accepts 30 and rejects 10 it still holds. There are 60 branch units and 10 off branch (70 owned). Verified physical return moves those 10 to branch pending inspection (70 physical, 0 off branch, 30 terminal `RETURNED`). The case closes as `PARTIALLY_RESOLVED`.
3. **Rejection while off branch.** Supplier rejects all 40, with documented carrier custody. Stock stays 60 branch + 40 return transit = 100 owned. The case stays open.
4. **Short receipt followed by confirmed loss.** Supplier accepts 35 and reports 5 missing. Balances are 60 branch + 0 return transit + 5 pending = 65 owned, plus 35 terminal `RETURNED`. At ₹10 per unit, that is ₹600 branch exposure and ₹50 pending exposure, or ₹650 total. On confirmed loss of 5, organisation exposure falls to ₹600 and terminal totals are 35 returned + 5 lost = 40 dispatched. Until then the case stays open.
5. **Physical branch recovery.** After example 3, the branch receives the 40. Physical returns to 100 (40 under inspection), both off-branch balances are zero, and the outcome is `RETURN_REJECTED_AND_RECOVERED`. See §13.4 for how those same portions become eligible for reuse after claim close-out.
6. **Claim before dispatch.** A claim for 40 held portions may be submitted with 60 available + 40 reserved on hand. Its submission has zero custody delta. Dispatch later moves the same 40 to return transit.
7. **First claim after receipt.** For example 1, a first claim for the 40 can be allocated against that specific receipt, subject to verified terms and §13.4. Physical on-hand stays at 60.
8. **Damage reported and reconciled.** Of the 40 dispatched, 30 are accepted (10 documented damaged) and 10 reported damaged but unreceived enter pending. Organisation custody is 60 + 10 = 70. The 10 are found and received back at the branch with `AWAITING_INSPECTION`, `DAMAGED` and applicable quarantine. Organisation custody remains 70, all at the branch, and terminal `RETURNED` stays 30.


---

## 20. Business Rules — Approval and Authorisation

### 20.1 Approval Basis by Action Type

Approval thresholds are calculated based on the specific action type, not a single generic "value at risk" figure.

**Confirmed Decision**: Approval requirements are defined by action type with the following bases.

| Action | Approval Basis |
| :--- | :--- |
| Supplier return | Quantity × documented purchase cost per unit of the proposed return |
| Internal transfer | Documented batch-level purchase cost per unit applied to the proposed transfer quantity (§9.3) |
| Disposal | Inventory cost exposure of the quantity to be disposed |
| Inventory adjustment | Value of the discrepancy (absolute value of the quantity adjustment × unit cost) |
| Quarantine | No monetary threshold — always requires Manager+ authorisation |
| Recall-related action | No monetary threshold — always requires Administrator+ authorisation |
| Other sensitive actions | Specified in the case; subject to Administrator review |

### 20.2 Threshold Configuration

- Each organisation configures a monetary approval threshold.
- Cases where the action value is **at or above** the threshold require Administrator or Owner approval.
- Cases where the action value is **below** the threshold can be approved by a Branch Manager.
- If action value cannot be calculated (missing cost data): requires Administrator approval by default.
- Changes to thresholds are logged in the audit trail.
- Threshold is **inclusive**: a case equal to the threshold requires the higher approval level.

### 20.3 Self-Approval Prohibition

- A user who opens a case cannot be the approver for that case.
- This applies regardless of role.
- The system must enforce this technically, not rely on process alone.
- This rule applies at both the application logic level and the database level.

### 20.4 Approval Record

An approval record is immutable and must capture:

- Approver identity (user ID and name at time of approval).
- Decision (approved / rejected).
- Approval basis (action type, calculated value, threshold applied).
- Timestamp.
- Notes or rejection reason (mandatory for rejections).

---

## 21. Business Rules — Financial Reconciliation

### 21.1 The Three-Stage Financial Model

```
SUBMITTED → SUPPLIER APPROVED → SETTLED
(What we claimed)   (What they agreed to)   (What was actually paid/credited)
```

These three values are **always stored and displayed separately**. They must never be merged or treated as equivalent.

### 21.2 Recovery Rate Metrics

**[Revised in v0.5 — distinguished Submitted Claim Recovery Rate vs. Approved Claim Recovery Rate]**

Recovery rates are calculated at the **claim level** (and kept independent of the aggregate claim lifecycle state) using two explicitly distinct reporting labels so users are never misled by differing denominators:

1. **Submitted Claim Recovery Rate (%)** — measures recovery against what the organisation originally claimed:
   ```
   Submitted Claim Recovery Rate = Confirmed Recovered Value (for this claim) ÷ Total Value Submitted (for this claim) × 100%
   ```
2. **Approved Claim Recovery Rate (%)** — measures recovery against what the supplier agreed to pay/credit:
   ```
   Approved Claim Recovery Rate = Confirmed Recovered Value (for this claim) ÷ Supplier Approved Amount (for this claim) × 100%
   ```

Where:
- **Confirmed Recovered Value** = `Total Confirmed Credit Applied + Total Confirmed Cash Settled` for this specific claim (with both components also reportable separately; `ISSUED` but unapplied credit notes are excluded).
- **Total Value Submitted** = sum of each submitted portion's quantity × its documented purchase cost per unit.

**Rules:**

- Both metrics are calculated only on claims with confirmed recovery (`FULLY_RECOVERED`, `CLOSED_PARTIAL`, or clearly labelled interim `PARTIALLY_RECOVERED`) — never on merely submitted or approved claims.
- Both metrics must always be labelled with their exact denominator (`Submitted` vs. `Approved`) and never conflated.
- For partial returns: recovery rates are calculated on the submitted/approved amounts for this claim, not the full batch quantity or full batch cost exposure.
- Calculate recovery for each distinct claim using the effective submitted and approved values. Retain amendment history without adding superseded versions to totals. Attribute confirmed recovery to the original allocated portions under §13.4.
- Count-based settlement/recovery rate (claims recovered ÷ claims submitted) and value-based recovery rates are always reported separately.
- **Closure authority:** `FULLY_RECOVERED` may be derived automatically once `Total Confirmed Recovered Amount ≥ Supplier Approved Amount` (with no open disputes). `CLOSED_PARTIAL`, `ABANDONED`, and `CLAIM_REJECTED` closure with an unrecovered balance always require explicit **Finance** user approval.

**Worked Example (Multiple Credit Notes, Partial Application & Non-Overlapping Direct Cash Settlement):**
Suppose a claim is submitted for **₹12,000** (100 units × ₹120) and the supplier approves **₹10,000**:
- **Credit Note 1**: ₹4,000 (`ISSUED`) → `₹4,000` `CREDIT_APPLIED` (`credit_note_id = CN-1`) → derived status: **`FULLY_RECOVERED`**.
- **Credit Note 2**: ₹3,000 (`ISSUED`) → `₹1,500` `CREDIT_APPLIED` (`credit_note_id = CN-2`) → derived status: **`PARTIALLY_RECOVERED`** (`₹1,500` unapplied).
- **Credit Note 3**: ₹1,500 (`ISSUED`) → `₹0` applied, `₹0` cash settled → derived status: **`ISSUED`** (unapplied; excluded from recovered total). *(Total face value of CN-1..CN-3 = `₹8,500`, leaving `₹1,500` of the `₹10,000` approved value not covered by any credit note.)*
- **Direct Claim Cash Settlement**: `₹1,500` `CASH_SETTLED` with `settlement_scope = DIRECT_CLAIM` (`credit_note_id = null`, direct bank refund for the `₹1,500` approved balance not covered by CN-1..CN-3).
- **Totals (Exact Reconciliation):**
  - `Total Value Submitted` = **₹12,000**
  - `Supplier Approved Amount` = **₹10,000** (`₹8,500` in credit notes + `₹1,500` direct cash = `₹10,000`)
  - `Total Credit Applied` = `₹4,000 + ₹1,500` = **₹5,500**
  - `Total Cash Settled` = **₹1,500** (`DIRECT_CLAIM`)
  - `Total Confirmed Recovered` = `₹5,500 + ₹1,500` = **₹7,000** (CN-3's `₹1,500` is *issued only* and **not** counted as recovered)
  - `Outstanding Approved Amount` = `₹10,000 − ₹7,000` = **₹3,000** (`₹1,500` unapplied on CN-2 + `₹1,500` unapplied CN-3)
  - `Submitted Claim Recovery Rate` = `₹7,000 ÷ ₹12,000 × 100%` = **58.33%**
  - `Approved Claim Recovery Rate` = `₹7,000 ÷ ₹10,000 × 100%` = **70.00%** (claim remains `PARTIALLY_RECOVERED` until settled or closed as `CLOSED_PARTIAL`).
  - *(Note: If CN-2's remaining `₹1,500` and CN-3's `₹1,500` are later recovered, `Total Confirmed Recovered = ₹10,000`, `Approved Claim Recovery Rate = 100.00%`, and the claim becomes `FULLY_RECOVERED`, while `Submitted Claim Recovery Rate = 83.33%`.)*

### 21.3 Financial Write-Off Recording

**[Revised in v0.7 — bounded recovery-event allocation across multiple write-offs to prevent double-allocation]**

- **Eligibility vs. Recognition:** Expiry without resolution, physical disposal (`DISPOSED`), confirmed transit loss (`LOST_IN_TRANSIT`), rejected/abandoned supplier claims, or `CLOSED_PARTIAL` claim balances make a batch or quantity **eligible for financial write-off**, but do **not** automatically create a write-off entry.
- **Trigger & Authority:** Only an authorised **Finance** user (or Administrator/Owner) records a financial write-off as an explicit, auditable operational accounting event with a mandatory reason, quantity/value in scope, and supporting reference.
- **Valuation & Partial Write-Offs:** Write-off value is calculated from the documented inventory cost basis (`max(0, Σ portion quantity × its documented purchase cost per unit − prior confirmed recovery attributable to those portions)`). Use the same fixed basis as §§9.3 and 18.2. Missing documented cost stays null and requires evidence before a cost-based amount can be booked. A write-off may apply to a partial quantity or partial financial balance (e.g., 20 of 100 units disposed, or the unapproved portion of a partially approved claim).
- **Supplier Approval vs. Confirmed Recovery & Dual Allocation Limits:**
  - **Supplier approval** (`CLAIM_APPROVED` / `CLAIM_PARTIALLY_APPROVED`) only updates `Supplier Approved Amount` — it is **not** recovery and must **never** reverse or adjust a previously recorded financial write-off.
  - Only **confirmed financial recovery** (`recovery_event_id` from `CREDIT_APPLIED` or `CASH_SETTLED`) triggers a separate **compensating recovery / write-off adjustment entry** recorded by Finance, linking both to `recovery_event_id` and to the specific prior `write_off_id` (preserving quantity-level attribution) while keeping the original write-off record immutable.
  - **Dual Allocation Invariants & Lineage Constraint (Hard Rules — P1-02):**
    1. *Mandatory lineage:* A compensating recovery adjustment linking `recovery_event_id` to `write_off_id` is permitted **only** when they share the same `organization_id`, matching `claim_id` and `batch_id` (and attributable quantity and financial basis traced to the §13.4 allocation and relevant physical movement). Applying Batch A's recovery to Batch B's unrelated write-off is **blocked** (`WRITE_OFF_LINEAGE_MISMATCH`).
    2. *Per-write-off cap:* `Σ Compensating_Recovery_Adjustments(write_off_id) ≤ Written_Off_Amount(write_off_id)`
    3. *Per-recovery-event cap (prevents allocating the same recovery twice across multiple write-offs):* `Σ Compensating_Recovery_Adjustments(recovery_event_id) ≤ Recovery_Event_Amount(recovery_event_id)`
    If a recovery event exceeds the total eligible written-off balance across linked write-offs, only the portion up to the written-off balance reduces write-offs; the excess remains normal claim recovery.
- **Worked Examples (Multiple Write-Offs & Bounded Recovery Allocation):**
  - *Single write-off partial recovery:* `WO-1 = ₹5,000` (50 expired units × ₹100). Later `₹3,000` cash settled (`RE-1`). Finance allocates `₹3,000` from `RE-1` to `WO-1` (`3,000 ≤ 5,000`, `3,000 ≤ 3,000`). Net write-off = `₹2,000`.
  - *One recovery event allocated across two write-offs:* Suppose Batch A has `WO-1 = ₹2,000` (20 units) and `WO-2 = ₹1,500` (15 units). Later a single `₹3,000` cash settlement (`RE-2`) arrives for those 35 units. Finance allocates `₹2,000` of `RE-2` to `WO-1` (net `WO-1 = ₹0`) and `₹1,000` of `RE-2` to `WO-2` (net `WO-2 = ₹500`). Total allocated from `RE-2` = `₹2,000 + ₹1,000 = ₹3,000` (`≤ 3,000` cap); attempting to allocate another `₹500` from `RE-2` to `WO-2` is **blocked** (`RECOVERY_EVENT_EXHAUSTED`).
- **Audit & Accounting Policy Scope:** All write-off creations, compensating adjustments, recovery allocations, reversals, and corrections are logged in the immutable audit trail. The platform provides an auditable operational record; final statutory accounting treatment remains subject to the organisation's accounting policy.

### 21.4 No Invented Projections

Financial reports must never present projected or estimated recovery amounts as confirmed. Labels must clearly distinguish projected, approved, and settled amounts. All financial figures must trace to actual records.

---

## 22. Data Import Requirements

**[PROPOSED]**

**Confirmed Decision**: Both stock snapshot imports and adjustment/delta imports are supported, with explicit import mode selection. Each mode has distinct semantics.

### 22.1 Import Modes

| Mode | Code | Description |
| :--- | :--- | :--- |
| Initial inventory import | `INITIAL` | Creates inventory records from an external system for the first time. No prior records exist for these batches. |
| Stock snapshot import | `SNAPSHOT` | The imported quantities represent the latest complete stock balance for the specified batch set. Used to synchronise inventory against an external system. |
| Adjustment / delta import | `ADJUSTMENT` | The imported quantities represent changes to existing inventory (positive or negative). Applied as movements on top of current records. |

**A snapshot must not silently behave like an adjustment import, or vice versa. The import mode is mandatory.**

### 22.2 Mode Semantics

**INITIAL import:**
- Creates new batch records for each valid row.
- Generates `IMPORT_INITIAL` inventory movement records.
- Rows matching an existing active batch by identity key → rejected with `DUPLICATE_BATCH` error.

**SNAPSHOT import:**

**[Revised in v0.7 — clarified physical on-hand semantics, reservation protection, and zero-quantity batch lifecycle]**

- Represents the current **Total Physical On-Hand Quantity (`AVAILABLE + RESERVED`)** for a **defined scope**: either (a) all batches at a specified branch, or (b) all batches for a specified product set at a branch. (If a source system exports available-to-sell instead of physical on-hand, it must be mapped/converted prior to import.) All off-branch custody states in §10.3A are excluded from branch snapshots.
- Each imported physical quantity is compared to the current `Physical quantity on hand` for matching batches.
- **Reservation protection:** Active reservations (`RESERVED`) are preserved. If `imported_physical_quantity < active_RESERVED_quantity`, the row is **blocked** (`RESERVATION_CONFLICT`) — it never silently reduces or releases `RESERVED`.
- Quantity differences generate `IMPORT_SNAPSHOT_RECONCILE` movement records updating `AVAILABLE` while keeping `RESERVED` intact. Apply origin and protected claim-portion rules in §13.4 to all snapshot and adjustment deltas.
- Batches included in the snapshot but absent from current records → new batch records created.
- **Zero quantities (`0`) & Zero-Balance Batch Lifecycle (P1-04):**
  - Non-negative integer `0` is permitted in `SNAPSHOT` mode (provided `active_RESERVED_quantity = 0`).
  - Reconciling branch physical on-hand to `0` sets the **branch-level stock state** to `BRANCH_DEPLETED` (excluding it from branch physical on-hand counts and branch FEFO), without inventing a `RETURNED` or `DISPOSED` event.
  - Apply the lifecycle in §16.4. A zero row alone proves branch depletion only. `ZERO_BALANCE` requires zero branch physical on-hand and zero attributable inter-branch transit, supplier-return transit and pending supplier-return discrepancies. Preserve batch identity and history.
  - Snapshot changes affect branch physical stock only. Receipt into a zero-balance branch batch through a linked transfer, or a subsequent authorised positive adjustment or snapshot delta, can reactivate it. A branch return resolves existing off-branch custody on a batch that was already `ACTIVE`.
- Batches currently on record and within the declared scope (with `Physical quantity on hand > 0`) but absent from the snapshot: system flags them for manual review. It does not automatically set them to zero.
- **In-file duplicate handling**: if the same batch identity key appears more than once within a single snapshot file, all duplicate rows are rejected and flagged with a `DUPLICATE_IN_FILE` error. The import must be corrected and re-uploaded. The system does not silently accept the first or last occurrence.
- **Timestamp & replay safety**: Every `SNAPSHOT` import must provide a mandatory, timezone-aware `source_snapshot_effective_at` timestamp (validated against future-date and stale-snapshot rules). All replay, stale-detection, and Administrator+ override rules are governed authoritatively by **Section 22.10** — a generic user confirmation must **never** bypass stale-snapshot protection.
- Snapshot confirmation follows §22.10 after preview. Unverified or stale snapshots require the authorised Administrator+ reconciliation path.

**ADJUSTMENT import:**
- Each row specifies a signed non-zero quantity delta (positive for additions, negative for reductions; `0`-delta rows are rejected as no-op).
- Generates `IMPORT_ADJUSTMENT_DELTA` movement records.
- Requires a reason for each adjustment.
- Negative adjustments that would take `Physical quantity on hand` below `active_RESERVED_quantity` (or below `0`) are **rejected** (`RESERVATION_CONFLICT` / `NEGATIVE_BALANCE`).

### 22.3 Supported Formats

- CSV (comma-separated, UTF-8 encoding).
- XLSX (Microsoft Excel, first sheet used).

### 22.4 Required Columns

**[Revised in v0.7 — mode selected at import-job level; mode-specific quantity format]**

`Import mode` (`INITIAL`, `SNAPSHOT`, or `ADJUSTMENT`) is selected once at the **import-job level** (never per file row, preventing mixed-mode files).

| Column | Format | Required |
| :--- | :--- | :---: |
| Medicine name | Text | ✅ |
| Batch number | Text | ✅ |
| Expiry source value | Text (original label value) | ✅ |
| Expiry precision | `EXACT_DATE` or `MONTH_YEAR` | ✅ |
| Quantity | Mode-specific: `INITIAL` = positive integer (`> 0`); `SNAPSHOT` = non-negative integer (`≥ 0`); `ADJUSTMENT` = signed non-zero integer (`≠ 0`) | ✅ |
| Branch identifier | Text (must match a known branch) | ✅ |

### 22.5 Optional Enrichment Columns

| Column | Format |
| :--- | :--- |
| Manufacturing date | YYYY-MM-DD or DD/MM/YYYY |
| Purchase cost per unit | Decimal number |
| Supplier name | Text |
| Shelf location | Text |
| Therapeutic category | Text |
| Adjustment reason | Text (required when mode is ADJUSTMENT) |

### 22.6 Batch Identity and Duplicate Detection

A batch is uniquely identified by:

- Branch identifier
- Medicine product reference (linked by name or product code)
- Batch number

A duplicate is a row that matches all three identity fields for an existing active batch in the same mode context. Duplicate handling differs by mode:

| Mode | Duplicate within same import file | Duplicate matching existing record |
| :--- | :--- | :--- |
| `INITIAL` | Reject all duplicate rows; flag each with `DUPLICATE_IN_FILE` error; require re-upload | Reject with `DUPLICATE_BATCH` error |
| `SNAPSHOT` | Reject all duplicate rows; flag each with `DUPLICATE_IN_FILE` error; require re-upload | Treat as reconciliation update against current recorded quantity |
| `ADJUSTMENT` | Reject all duplicate rows; flag each with `DUPLICATE_IN_FILE` error; require re-upload | Treat as a delta movement (each row is a separate adjustment) |

> **Revised in v0.3**: For all modes, in-file duplicates are **rejected** and require re-upload. The previous description that SNAPSHOT would "use first occurrence" has been removed — accepting any occurrence of a duplicate without user awareness is an unsafe default.

### 22.7 Import Preview and Validation

Before an import is applied:

1. File is uploaded to a secure staging area.
2. Column mapping is validated against required columns.
3. Row-level validation is applied (see Section 22.8).
4. A preview report is generated:
   - Number of valid rows.
   - Number of rejected rows with reasons.
   - For SNAPSHOT mode: a reconciliation summary (new batches, quantity changes, flagged omissions).
   - For ADJUSTMENT mode: a list of proposed movements.
5. An authorised user reviews the preview and confirms or cancels. For stale or unverified snapshots, an Administrator+ must first complete the §22.10 reconciliation.
6. The import is applied only after user confirmation.

### 22.8 Validation Rules

- Empty required fields → record rejected with specific field reason.
- Invalid or impossible date formats → record rejected.
- Expiry date in the past → record accepted but immediately assigned `EXPIRED` expiry condition.
- Expiry date before manufacturing date → record rejected.
- Negative or zero quantity in `INITIAL` mode → record rejected (initial batches must have a positive quantity).
- Negative quantity in `SNAPSHOT` mode → record rejected (a snapshot represents a current stock balance, which cannot be negative).
- Zero quantity in `SNAPSHOT` mode → record accepted (zero is a valid current stock position, meaning the batch is on hand with no physical units at the branch, subject to protection of reserved and claim-held portions under §§10.4 and 13.4).
- Negative result quantity in `ADJUSTMENT` mode → record rejected if the resulting batch quantity on hand would go below zero.
- Unrecognised branch identifier → record rejected.
- In-file duplicate batch → rejected per Section 22.6 rules.
- Cross-import duplicate batch → handled per Section 22.6 rules.
- Currency inconsistency in cost data → row flagged with warning; not silently converted.

### 22.9 Validation, Intentional Partial Acceptance, and Transaction Model

**[Revised in v0.4 — replaced ambiguous "atomic" wording with an explicit mode-specific transaction and failure model]**

The platform distinguishes four failure categories:
1. **File-level validation failure** (unsupported format, missing required headers, invalid import mode, missing branch target metadata): the entire import is rejected before preview or application (`0` records created).
2. **Row-level validation failure** (missing required cell, invalid date, negative quantity where disallowed, unrecognised branch, in-file duplicate): handled under an **intentional partial-acceptance policy** — invalid rows are excluded from the confirmation preview and recorded in a downloadable rejection report, while valid rows remain eligible for confirmation. (Because invalid rows are excluded, row-level partial acceptance is **not** full-file atomicity.)
3. **Infrastructure or database transaction failure** (connection drop, database error, transaction timeout during application): the entire application transaction rolls back completely (`0` movements or batch changes committed).
4. **Interrupted client request / timeout after server commit**: governed by the idempotency rules in Section 22.10.

**Mode-Specific Transaction Model:**

| Aspect | `INITIAL` | `SNAPSHOT` | `ADJUSTMENT` |
| :--- | :--- | :--- | :--- |
| **Validation phase** | File-level + row-level checks; existing active batch identity matches rejected (`DUPLICATE_BATCH`) | File-level + row-level checks; compares against current recorded quantities; flags omitted in-scope batches | File-level + row-level checks; checks adjustment reason and verifies resulting quantity ≥ 0 |
| **Application phase** | Creates new batch records + `IMPORT_INITIAL` movements for confirmed valid rows | Applies `IMPORT_SNAPSHOT_RECONCILE` movements and new batches for confirmed valid rows | Applies `IMPORT_ADJUSTMENT_DELTA` movements for confirmed valid rows |
| **File-level failure** | Whole import rejected (`FAILED`); `0` rows applied | Whole import rejected (`FAILED`); `0` rows applied | Whole import rejected (`FAILED`); `0` rows applied |
| **Row-level failure** | Invalid rows rejected with reasons; valid rows proceed to preview (intentional partial acceptance) | Invalid rows rejected with reasons; valid rows proceed to preview (intentional partial acceptance) | Invalid rows rejected with reasons; valid rows proceed to preview (intentional partial acceptance) |
| **Transaction boundary** | Single atomic DB transaction covering all confirmed valid rows | Single atomic DB transaction covering all confirmed valid rows (with inventory version check) | Single atomic DB transaction covering all confirmed valid rows |
| **Rollback behaviour** | Any DB/transaction error rolls back 100% of confirmed rows | Any DB/transaction error or version conflict rolls back 100% of confirmed rows | Any DB/transaction error rolls back 100% of confirmed rows |
| **Retry behaviour** | Same `idempotency_key` returns prior result or resumes safely without duplicating batches | Same `idempotency_key` returns prior result without re-reconciling | Same `idempotency_key` returns prior result without re-applying deltas |
| **Final import status** | `COMPLETED` (all confirmed rows applied), `COMPLETED_WITH_REJECTIONS` (valid rows applied, invalid rows reported), or `FAILED` | `COMPLETED`, `COMPLETED_WITH_REJECTIONS`, or `FAILED` | `COMPLETED`, `COMPLETED_WITH_REJECTIONS`, or `FAILED` |

### 22.10 Idempotency, Replay Rules, Concurrent Changes, and Correction / Rollback

**[Revised in v0.4 — separated all 7 identity/state concepts, added mode-specific replay rules and interrupted-import handling]**

**1. Seven Distinct Concepts:**
- **File identity (`file_content_hash`)**: SHA-256 (or equivalent) hash of the uploaded file bytes. Detects whether the exact same file has been uploaded before; **not** sufficient as the sole idempotency mechanism.
- **Import job identity (`import_job_id`)**: Unique identifier for a single import workflow from upload through completion.
- **Import attempt / retry identity (`attempt_id`)**: Identifier for a specific network submission or execution attempt of an `import_job_id`.
- **Execution idempotency key (`idempotency_key`)**: Deterministic key bound to the confirmation/execution step of an `import_job_id` so retries cannot execute twice.
- **Successful application state (`APPLIED_AT`, `APPLICATION_STATUS`)**: Immutable marker on the import job recording that its transaction committed.
- **Deliberate user-authorised re-import**: An explicit new `import_job_id` initiated by an authorised user (with Administrator+ approval where required), distinct from a network retry.
- **Reconciliation against current inventory**: Comparing a snapshot's quantities against the live inventory state at a verified inventory version/timestamp.

**2. Mode-Specific Idempotency & Replay Rules:**

- **Adjustment imports (`ADJUSTMENT`) — Semantic Payload Protection:**
  - Each accepted adjustment row carries a stable row identity `(import_job_id, row_index)` within its import job.
  - Once an adjustment import job reaches `COMPLETED` / `COMPLETED_WITH_REJECTIONS`, retrying that `import_job_id` or `idempotency_key` returns the existing result and **never** applies the delta again.
  - Concurrent submission of the same `import_job_id` or `idempotency_key` is serialised/locked so the delta can never be applied twice.
  - **Canonical semantic payload identity (`canonical_adjustment_hash`):** In addition to `file_content_hash`, the system computes a canonical hash over the normalised job scope and deterministically sorted adjustment rows `(branch_id, product_id, batch_number, signed_delta, normalised_reason)`. Re-uploading semantically identical adjustment data under a **new `import_job_id`** — even if CSV whitespace, column order, file formatting, or file metadata changed — is **blocked by default** (preventing `+50` from accidentally becoming `+100`). Deliberate re-application requires explicit **Administrator+** authorisation, a new `import_job_id` + `idempotency_key`, and a mandatory recorded reason.

- **Snapshot imports (`SNAPSHOT`) — Authoritative Timestamp, Stale-Data & Replay Policy:**
  - Replaying or retrying the same `import_job_id` / `idempotency_key` after it has been applied returns the original import result and **never** re-reconciles.
  - **Five distinct timestamps** are tracked for every snapshot import:
    1. **`source_snapshot_effective_at`** (mandatory): Timestamp when the uploaded snapshot's inventory figures were actually captured in the source system.
    2. **`uploaded_at`**: Server-recorded UTC timestamp when the file was uploaded.
    3. **`import_job_created_at`**: Server-recorded UTC timestamp when the import job was created.
    4. **`preview_baseline_timestamp`**: Server-recorded UTC timestamp of the live inventory version when the confirmation preview was generated.
    5. **`movement_timestamp`**: Server-recorded UTC timestamp on every inventory movement record in the platform.
  - **Timestamp provenance and rollout dependency.** The MVP manual CSV/XLSX path defaults to `USER_DECLARED` and follows Administrator+ reconciliation below. A plain header, claimed ERP/POS origin, authenticated uploader, or file hash alone can never establish source authenticity. `VERIFIED_SOURCE_METADATA` is reserved for the successful server verification path below, which requires an approved source, registered signing key, source export support and an implemented verifier. The MVP does not depend on these being available. No API integration is assumed.
  - **Conditional trust mechanism for signed exports.**
    1. **Register and verify the issuer.** An authorised organisation Administrator+ records a source system instance and issuer, approved organisation/branch scope, and keys. Verify control of the source and bind its key fingerprint through a separately authenticated channel with the issuer's authorised operator before activating it. Uploaded issuer IDs and attached keys are untrusted until matched to that registry. An organisation cannot use another organisation's issuer registration.
    2. **Bind the exact payload and scope.** The issuer supplies a detached Ed25519 signature over the exact bytes of a versioned UTF-8 manifest containing issuer/source ID, key ID, organisation and branch/snapshot scope, export ID, issue and expiry times, timezone-aware capture timestamp, and SHA-256 digest of the original CSV/XLSX bytes. Require all fields and reject ambiguous or duplicate fields for verification. The issuer holds the private key. The application stores and uses only registered public verification keys.
    3. **Verify on the server.** Look up the registered issuer/key for the authorised import scope. Verify the signature against the original manifest bytes and match the digest to the uploaded file before using the manifest timestamp. Match the signed scope to the authorised job, enforce manifest and key validity windows at both preview and confirmation, and check issuer/key revocation at preview and confirmation. A previously seen export ID bound to different bytes or scope fails verification. Identical retries still follow the existing idempotency and snapshot replay rules.
    4. **Rotate and revoke through the registry.** Activate replacement keys only after issuer verification, permit documented validity overlap for rotation, and retain retired key IDs and fingerprints for historical audit. Expired or revoked keys cannot clear an uncommitted import. Audit key changes with actor, UTC time, evidence and reason. Rechecking an uncommitted job never changes prior committed import records.
    5. **Fail closed.** Missing signature, invalid signature or payload digest, unknown issuer, scope mismatch, expired/revoked key or manifest, or unavailable verifier yields `USER_DECLARED`, a recorded reason, and zero automatic clearance. If there is no valid timezone-aware timestamp for manual reconciliation, block as `MISSING_OR_AMBIGUOUS_SNAPSHOT_TIMESTAMP`. The failure classification never bypasses future timestamp rejection.
  - **Automatic stale-check clearance** requires successful verification as `VERIFIED_SOURCE_METADATA`, a capture timestamp within the future-tolerance rule and at least as recent as the latest movement in scope, and a still-current preview. Commit only after the existing confirmation and quantity controls.
  - **Verification audit.** Record provenance, verification result/reason, claimed issuer/key identifiers where present, verified issuer/source and key fingerprint on success, verifier/manifest version, scope, export ID, file and manifest digests, evaluation time and evidence references in the job and immutable audit trail. Record failed verification at confirmation as well as successful verification. Never record private keys or credentials.
  - **Future timestamp rejection & clock-skew allowance:**
    - If `source_snapshot_effective_at > uploaded_at + 5 minutes` (configurable clock-skew tolerance, default `5 minutes`), the import is **rejected** (`FUTURE_SNAPSHOT_TIMESTAMP`) for both provenance states.
  - **Comparison with subsequent movements & stale detection:**
    - At preview and confirmation, compare the effective timestamp and preview baseline against all movements in the authorised snapshot scope, including new or omitted batches. Check reservation and claim-allocation versions before commit so a claim hold created after preview cannot be silently overwritten.
    - If `movement_timestamp > preview_baseline_timestamp`: preview is rejected as stale (`STALE_PREVIEW`) and must be regenerated.
    - If `movement_timestamp > source_snapshot_effective_at`: the snapshot is flagged as **stale** (`STALE_SNAPSHOT`) and **blocked by default** so older source figures cannot overwrite newer platform movements.
  - **Administrator+ override for stale / unverified snapshots:**
    - A generic replay confirmation must **never** bypass `STALE_SNAPSHOT` or `UNVERIFIED_SNAPSHOT_TIMESTAMP`.
    - An **Administrator+** may override **only** after reviewing a mandatory **Stale-Conflict Reconciliation Report** listing the exact snapshot/live baseline and proposed deltas, all movements after the captured timestamp for a verified source, and the complete movement history in scope through preview confirmation for `USER_DECLARED` so a declared timestamp cannot conceal conflicts, providing a mandatory recorded reason, and making an **explicit per-batch resolution choice** (retain live balance vs. apply explicit reconciliation adjustment).
    - Bind each override to the exact report and preview version, and require a new review after any scope, provenance or ledger change affecting the preview. Every override and `timestamp_provenance` value is recorded in the immutable audit trail and **never** silently overwrites newer movements.

**Snapshot Worked Examples:**
- *Stale snapshot:* Snapshot captured `10 Nov 18:00` (`source_snapshot_effective_at`), uploaded `30 Nov`. Assume verified source evidence is available. The platform has a `MANUAL_ADJUSTMENT` on `15 Nov`. Blocked as `STALE_SNAPSHOT`; Admin+ must review the `15 Nov` movement in the Stale-Conflict Reconciliation Report and explicitly choose per batch.
- *Future timestamp:* Snapshot uploaded `30 Nov 10:00 UTC` with `source_snapshot_effective_at = 30 Nov 14:00 UTC` (> `uploaded_at + 5 min`). Rejected immediately with `FUTURE_SNAPSHOT_TIMESTAMP`.
- *Duplicate upload / interrupted retry:* Same `import_job_id` retried after client timeout returns the committed `COMPLETED` result without re-reconciling. Same `file_content_hash` uploaded as a new job is blocked from automatic application if the file is unverified or any movement occurred since `source_snapshot_effective_at`.
- *Concurrent movement during preview:* Preview generated at `10:00` (`preview_baseline_timestamp = 10:00`). Another user reserves/adjusts a batch at `10:02`. Confirmation at `10:03` detects `10:02 > 10:00` and rejects as `STALE_PREVIEW`.

- **Initial imports (`INITIAL`):**
  - Retrying the same `import_job_id` / `idempotency_key` returns the original result.
  - Re-uploading the same file under a new `import_job_id` fails duplicate batch identity checks (`DUPLICATE_BATCH`) for any already-created batches.

**3. Interrupted Imports & Network Failures:**

| Scenario | Required Behaviour |
| :--- | :--- |
| **Failure before any row is applied** | Import job remains `PREVIEW_READY` or `FAILED`; `0` movements written; safe to retry. |
| **Failure after validation but before application** | Validation results preserved; user may retry confirmation with the same `import_job_id`. |
| **Failure during transactional application** | Database transaction rolls back 100% of changes (`0` partial rows committed); job marked `FAILED` and may be safely retried. |
| **Client timeout after server committed** | Server records `APPLIED_AT` and `idempotency_key`; client retry with the same `idempotency_key` receives the original `COMPLETED` result without re-applying movements. |
| **Retry after unknown response** | Server checks `idempotency_key` first: if already applied, returns existing result; if not applied, executes once under lock. |
| **Concurrent submission of same `import_job_id`** | First request acquires execution lock; second concurrent request is rejected or waits and returns the first request's committed result. |

**4. Import correction and rollback behaviour:**
- An already-committed import must never be silently deleted or overwritten in place.
- Before confirmation (`PREVIEW_READY`), an import can be cancelled with zero impact on inventory.
- After confirmation (`COMPLETED` / `COMPLETED_WITH_REJECTIONS`), if an import contained erroneous data:
  - Corrections are performed via a compensating `ADJUSTMENT` import, manual authorised adjustment, or a corrected `SNAPSHOT` import — each creating new movement records and preserving the full audit history.
  - A full automated "rollback" of a committed import is only permitted if no subsequent movements, reservations, or cases reference the imported batches; otherwise, compensating movements are required.

### 22.11 Import Job Record

Each import creates a job record capturing:

- File name and `file_content_hash`.
- `import_job_id`, `idempotency_key`, `uploaded_at`, `import_job_created_at`, `preview_baseline_timestamp`, and `source_snapshot_effective_at` (with provenance; mandatory for `SNAPSHOT` mode).
- Upload timestamp and uploader identity.
- Source verification evidence and decisions from §22.10, including reason and report reference for any Administrator+ override, and the per-batch choices.
- Import mode.
- Branch target.
- Total rows, rows accepted, rows rejected.
- Rejection reasons (downloadable as a report).
- Completion timestamp.
- Import status (`PENDING`, `PROCESSING`, `PREVIEW_READY`, `CONFIRMED`, `COMPLETED`, `COMPLETED_WITH_REJECTIONS`, `FAILED`, `CANCELLED`).
- Preview reconciliation report (for SNAPSHOT mode).

### 22.12 Import Does Not Auto-Approve

A successful import creates or updates batch records. It does not automatically create risk assessments or resolution cases.

---

## 23. Notifications and Task Escalation

**[PROPOSED — New in v0.2]**

### 23.1 MVP Notification Scope

In-app notifications are sufficient for the initial MVP scope. External notification integrations (email, SMS, messaging platforms) are future scope unless a specific integration is separately approved.

### 23.2 Notification Triggers

| Trigger | Recipients | Priority |
| :--- | :--- | :--- |
| Resolution case submitted for approval | Authorised approvers for that branch / org | High |
| Resolution case approved | Case opener and assignees | Medium |
| Resolution case rejected | Case opener | High |
| Task assigned | Assignee | Medium |
| Task overdue | Assignee and their Manager | High |
| Supplier claim status changed | Procurement and Finance users for that org | Medium |
| Supplier return window closing (≤ 14 days) | Manager and Procurement users for that branch | High |
| Import failed | Uploader and Administrator | High |
| Import preview ready for confirmation | Uploader | Medium |
| Resolution case status changed | Case participants | Medium |
| Batch expiry condition changes to `EXPIRED` | Manager for that branch | High |
| Escalation: case pending approval > N hours | Administrator | High |

### 23.3 Notification Rules

- Notifications are informational. They must not automatically trigger any action.
- Notification delivery failure must not affect the operational record.
- Notifications must respect branch and organisation scope (users only receive notifications for their authorised branches/organisations).
- Escalation time (`N hours`) is configurable per organisation.

---

## 24. Non-Functional Requirements

**[PROPOSED — New in v0.2]**

Requirements that do not describe a specific feature but constrain how the system must behave.

### 24.1 Security and Tenant Isolation

- Every API request must verify authentication before processing.
- Every API request that accesses organisation or branch data must verify organisation membership and branch scope.
- PostgreSQL RLS must enforce tenant isolation at the database level as a last-resort boundary.
- No API route may rely solely on frontend claims (e.g., organisation_id from a request body) without server-side verification.
- Cross-organisation data access must be verifiably impossible in automated testing.
- No `service_role` or admin database credentials may be exposed to client-side code.
- All file uploads (imports, evidence attachments) must be stored in a private bucket; never in a publicly accessible location.

### 24.2 Branch-Level Access Control

- Access to branch-scoped data follows the authoritative policy in Section 7.5: non-admin roles (`Manager`, `Pharmacist`, `Procurement`, `Finance`, `Viewer`) may only access branches to which they are explicitly assigned; `Owner` and `Administrator` have organisation-wide branch access unless narrowed by a branch-level restriction.
- Cross-branch access for non-admin roles must be explicitly granted via branch assignment by an Administrator or Owner.
- Branch-level access restrictions must be enforceable independently of organisation-level role and must take effect immediately upon revocation.

### 24.3 Data Integrity

- All multi-step state changes (reservation + case creation, transfer dispatch + quantity movement) must be wrapped in database transactions.
- Concurrent updates to the same batch quantity must be handled safely. The system must reject reservations that would exceed available quantity, even under concurrent access.
- Audit records must be created as part of the same transaction as the event they record. A transaction that creates a batch change without an audit record must be rejected.

### 24.4 Import Reliability

- The import system must handle files with up to 10,000 rows without silent failure. (Target to be validated during pilot — mark as open for performance confirmation.)
- Import processing must be resumable or restartable in case of infrastructure interruption.
- Failed imports must not leave inventory in a partial or inconsistent state.

### 24.5 Idempotent Operations

- Key operations (import submission, case status transitions, claim submission) must be safe to retry without producing duplicate records.
- API routes that change state must be designed with idempotency in mind.

### 24.6 Audit Integrity

- Audit records are append-only. No application logic may modify or delete an audit record.
- The audit log must be accessible to Auditors without any ability to modify it.
- Audit events must record the actor, timestamp, entity, and change — not just the new value.

### 24.7 Performance Expectations

The following are initial targets, to be validated during the pilot:

| Operation | Initial Target |
| :--- | :--- |
| Page load (inventory list) | < 3 seconds for typical branch sizes |
| Risk assessment run | < 60 seconds for up to 1,000 active batches |
| Import preview generation | < 30 seconds for a 1,000-row file |
| Report generation | < 10 seconds for typical date ranges |

> These targets are hypotheses. They must be measured under realistic conditions during the pilot and revised accordingly. Do not treat them as confirmed SLAs.

### 24.8 Accessibility and Usability

- The web application must meet WCAG 2.1 AA accessibility requirements for core workflows.
- The application must be functional on modern desktop browsers.
- The application must be usable on tablet-sized screens for common inventory and case workflows.
- Core operational workflows (viewing inventory, submitting a case, completing a task) must be operable without requiring custom CSS or complex navigation.

### 24.9 Monitoring and Observability

- Application errors must be logged with sufficient context to diagnose the failure.
- Failed import jobs must be surfaced to Administrators via the notification system.
- Database connectivity failures must be surfaced, not silently ignored.
- Security-relevant events (failed authentication, cross-org access attempts) must be logged.

---

## 25. Data Governance and Privacy

**[PROPOSED — New in v0.2]**

### 25.1 Data Ownership

- Each organisation owns the data it creates within the platform.
- The platform operator does not use organisation inventory data for any purpose other than delivering the service.
- Specific terms of data ownership and use must be defined in the platform's terms of service (outside this PRD's scope).

### 25.2 Personal Data & No-Patient-Data Boundary (P1-13)

- The platform stores user identity information (name, email) for authentication and audit purposes.
- **No patient-identifiable data (PHI/PII) is permitted anywhere in the MVP**, including CSV/XLSX imports and resolution/claim evidence attachments.
- **Upload controls:** User-facing upload screens must explicitly warn against uploading patient records, prescriptions, or invoices containing patient names/IDs. Evidence uploads are restricted to permitted operational and supplier documents (e.g., supplier RA notices, credit notes, disposal certificates, damage photos without patient labels).
- **Incident handling (if prohibited data is accidentally uploaded):**
  1. Authorised staff or Administrator immediately flags and **quarantines/removes** the file from operational visibility.
  2. Administrator executes permanent deletion of the prohibited file from private storage (preserving a metadata-only security incident audit entry without retaining the patient data).
  3. Administrator notifies the Organisation Owner and follows applicable internal privacy escalation procedures.

### 25.3 Data Retention

**[Open Decision — See Section 32]**

The following areas require explicit retention policy decisions:

- Audit log retention period.
- Closed resolution case retention period.
- Import job record retention period.
- Inactive organisation data retention.
- Deleted user record handling.

Until retention policies are defined, no automated deletion must occur.

### 25.4 Data Deletion

- Deleting an organisation must follow a defined data deletion process (not simply a database row delete).
- User accounts may be deactivated; full deletion must follow a defined process.
- Audit records must not be deleted as part of normal user or organisation removal.

### 25.5 File Storage Security

- Import files and evidence attachments must be stored in private, access-controlled storage.
- Files must not be accessible via public URLs.
- Access to files must require an authenticated, authorised session.

---

## 26. Edge Cases and Error Conditions

| Scenario | Required Behaviour |
| :--- | :--- |
| Import file contains no valid rows | Import fails; preview shows all rejections with reasons; no records created |
| Batch expires while a resolution case is open | Case is not auto-cancelled; system flags the state change; manager must reassess eligibility before execution continues |
| Batch expires while in transit | Flagged immediately; destination may reject; transfer outcome recorded |
| Duplicate batch number within same import | Rejected per Section 22.6 rules; never silently accepted |
| Duplicate batch number across two import files | Flagged per import mode rules; not auto-merged |
| User removed from organisation while a case is assigned to them | Case remains open; re-assignment required by an Administrator |
| A branch is disabled with open cases | Cases are preserved; no new cases can be opened; in-progress cases must be managed by Administrator |
| Supplier terms expire while a claim is in progress | Claim is flagged; do not automatically reject; require manual review |
| Network failure during import | If failure occurs before commit, transaction rolls back completely with `0` partial records (`FAILED` / retryable); if failure occurs after server commit (client timeout), retry with the same `idempotency_key` returns the committed result without duplicating movements |
| Currency inconsistency in cost data | Row flagged with warning; not silently converted |
| Quantity in import exceeds physical stock | Accepted but flagged as a data-quality warning |
| Two users attempt to reserve the same quantity concurrently | One succeeds; the other receives an error that the available quantity is insufficient |
| Multiple resolution cases for one batch | Permitted if quantities do not overlap; total reservations cannot exceed available quantity |
| Batch with zero available quantity (all reserved) | Cannot be reserved for a new case until an existing reservation is released |
| Supplier partially approves a claim | Approved amount and quantity recorded separately from submitted amounts |
| Credit note issued but not settled | Claim remains in `CREDIT_PENDING` / `PARTIALLY_RECOVERED`; a credit note is not proof of recovery or settlement |
| Transfer partially received | Received quantity and outstanding/discrepancy quantity recorded separately |
| Resolution case completed with partial outcome | Resolved and unresolved quantities both recorded |
| Recall issued for an active batch with an open resolution case | Recall workflow takes priority; existing case is flagged; eligibility must be reassessed |
| Approval threshold changed while cases are pending | Existing pending cases use the threshold at the time of submission; new submissions use the new threshold |
| Organisation owner becomes inactive | Emergency access process required (procedure to be defined — see Section 32) |
| Supplier rejects dispatched stock or reports missing units | Track known rejection off branch or move unresolved portions to pending under §19.4. Keep exposure and case open until confirmed custody outcome. |
| Unauthenticated snapshot source | Classify as `USER_DECLARED` and block automatic clearance under §22.10. |
| Import retried with the same file or job | Interrupted retry with same `idempotency_key` returns existing result; new `import_job_id` with same `file_content_hash` is blocked by default for `ADJUSTMENT` and blocked if stale for `SNAPSHOT` (Section 22.10) |

---

## 27. Medicine Safety Rules — Non-Negotiable

These rules cannot be overridden by configuration, role assignment, or code changes without explicit product and regulatory review.

1. **Expired medicine is never saleable.** Retaining unreserved physical units in `AVAILABLE` allocation does **not** make expired stock saleable; `Sale_Eligible` must always be `FALSE` for `EXPIRED` stock, and no workflow may move expired stock into a saleable state.
2. **Near-expiry medicine requires human evaluation.** The system flags it; it does not automatically restrict or approve action.
3. **Supplier return eligibility requires documented and verified terms.** It is never inferred, assumed, or approximated.
4. **Internal transfers require documented authorisation.** The batch expiry condition must be `VALID` or `NEAR_EXPIRY`, the quality condition must be `NORMAL`, the case must be approved, and both branches must be active.
5. **Quarantine is not disposal.** Quarantined stock must follow a separate approval process before disposal.
6. **Disposal is irreversible.** Once recorded as `DISPOSED`, the affected quantity cannot be restored.
7. **A recommendation is not an approval.** No system-generated recommendation, risk assessment, or eligibility evaluation substitutes for human authorisation.
8. **A submitted claim is not settled.** Settlement must be explicitly confirmed and recorded as a separate event.
9. **Regulatory requirements are not invented.** Any regulatory interpretation must come from authoritative, current sources and must be reviewed before implementation.
10. **AI must not make regulated decisions.** If AI is later introduced, it assists in presenting information — it does not approve, reject, or execute regulated or financially consequential actions.
11. **If a batch expires while a resolution case is active, eligibility must be reassessed before execution continues.** No execution may proceed based on a pre-expiry eligibility assessment that is now invalid.
12. **Missing eligibility information must be surfaced, not hidden.** `UNKNOWN` eligibility is not `ELIGIBLE`. The user must be informed and must make the determination, with human review as required.

---

## 28. Out-of-Scope — Initial MVP

Any addition to this list requires a PRD amendment with explicit approval:

| Capability | Notes |
| :--- | :--- |
| Pharmacy POS / dispensing | Existing systems handle this |
| Prescription management | Requires clinical and regulatory scope |
| Patient diagnosis or treatment guidance | Outside product scope entirely |
| Patient-facing features or notifications | No patient-facing UI in MVP |
| NGO donation marketplace | Requires separate regulatory and logistics assessment |
| Medicine price changes | No automatic pricing |
| Flash-sale discount automation | Human-initiated only |
| Autonomous supplier negotiation | All decisions require human approval |
| Automatic financial transactions | No autonomous payments |
| External ERP/POS integration | Phase 8+ |
| Advanced ML / AI demand forecasting | Phase 8+; only after validated data exists |
| Multi-currency reconciliation | Single-currency per organisation for MVP |
| Barcode / QR scanning | Phase 8+ or future scope |
| Mobile native application | Web-first; native mobile not in MVP |
| OCR for label reading | Future scope; not an MVP capability |
| Email / SMS notification integrations | Future scope; in-app notifications only for MVP |

---

## 29. User Journeys

**[PROPOSED — High-level journeys by persona]**

### 29.1 Branch Manager — Reviewing At-Risk Inventory

1. Manager logs in and views their branch's inventory dashboard.
2. Manager sees a list of batches in `Critical — Near Expiry` and `Warning — Approaching Expiry` categories.
3. Manager selects a batch and views its risk assessment, including data gaps and confidence level.
4. Manager views resolution options evaluated for the batch (`ELIGIBLE`, `INELIGIBLE`, `UNKNOWN`).
5. Manager decides to initiate a supplier return case and opens a new resolution case.
6. Manager selects the proposed action (`SUPPLIER_RETURN`), the quantity in scope, and reviews the calculated approval requirement.
7. Manager submits the case for approval.
8. Administrator (or Manager within threshold) reviews and approves the case.
9. Manager is notified of approval; execution begins.
10. Assigned pharmacist records the physical return and uploads supporting evidence.
11. Case is marked `COMPLETED`; outcome recorded.
12. Finance user records the claim status as the supplier responds.

### 29.2 Procurement Analyst — Tracking Supplier Claims

1. Analyst reviews submitted claims **for their assigned branches** (consistent with Section 7.5 branch-scoped access).
2. Analyst filters by `CLAIM_SUBMITTED` status to identify claims awaiting supplier acknowledgement.
3. Analyst records supplier acknowledgement (`CLAIM_ACKNOWLEDGED`) when received.
4. Finance user (distinct from the claim preparer/submitter) records the supplier's approval or rejection outcome (`CLAIM_APPROVED`, `CLAIM_PARTIALLY_APPROVED`, or `CLAIM_REJECTED`).
5. Finance user records credit note details (`ISSUED`), credit applications (`CREDIT_APPLIED`), and cash settlements (`CASH_SETTLED`).
6. Finance user approves any `CLOSED_PARTIAL` closure or records financial write-offs (`WRITE_OFF`). For rejected, amended or partially approved claims, Finance reconciles affected allocations under §13.4 without changing physical custody.
7. Report shows separate submitted, approved, credit-applied, and cash-settled totals.

### 29.3 Inventory Staff — Completing an Import

1. Staff member downloads the branch's import template.
2. Staff member prepares an import file with current stock balances (SNAPSHOT mode).
3. Staff member uploads the file and selects import mode `SNAPSHOT`.
4. System validates the file and generates a preview reconciliation report.
5. Staff member reviews: new batches, quantity changes, flagged omissions.
6. Staff member routes the manual snapshot to Administrator+ for the §22.10 reconciliation and per-batch decisions. A future successfully verified and current source can follow ordinary authorised confirmation.
7. System applies only the authorised reconciliation movements.
8. Import job record is created with full audit trail.
9. Staff member downloads the rejection report for any rows that failed.

---

## 30. Acceptance Criteria by Phase

Acceptance criteria are written as product-behaviour tests, not engineering commands.

### Phase 0 — Foundation Documentation

- [ ] Repository fully inspected; audit findings documented.
- [ ] `AGENTS.md`, `README.md`, `docs/PRD.md`, `docs/ARCHITECTURE.md`, `docs/SCHEMA.md`, `docs/STACK.md`, `docs/TASKS.md`, `.env.example`, `.gitignore`, `.aiignore` created.
- [ ] Legacy documentation archived.
- [ ] No application code modified; no dependencies changed; no production systems accessed.

### Phase 1 — Clean Engineering Foundation

- [ ] The application starts without errors when all required environment variables are present.
- [ ] The application fails clearly with a descriptive error when required environment variables are absent.
- [ ] No hardcoded credentials, fallback secrets, or plaintext passwords exist in source code.
- [ ] TypeScript compilation passes with zero errors.
- [ ] Linting passes with zero errors.
- [ ] The production build completes without errors.
- [ ] A CI workflow runs and passes on every push.

### Phase 2 — Database and Authentication

| Scenario | Expected Result |
| :--- | :--- |
| User from Organisation A requests Organisation B's inventory | Access denied |
| Branch-scoped user requests another branch's data in the same org | Access denied |
| Deactivated member attempts to access organisation | Access denied |
| User is authenticated but organisation membership is pending | Access denied to org resources |
| Branch-level role override attempts to exceed org-level ceiling | Rejected at setup; effective role capped at org ceiling |
| Membership or branch assignment revoked | Access denied immediately on next request; no stale client persistence |
| `service_role` key is searched for in client bundle | Not found |
| Supabase Auth is the only active auth mechanism | Custom JWT and localStorage auth do not exist |
| Sign-in and sign-out events | Both appear in audit log |
| All migrations applied from scratch | Apply cleanly without errors |

### Phase 3 — Core Inventory

| Scenario | Expected Result |
| :--- | :--- |
| Import file with all required fields (INITIAL mode) | Batch records created; import job record created |
| Import file with missing required field | Rows with missing field rejected; accepted rows committed |
| Import file with no valid rows | No records created; import job marked FAILED |
| Duplicate batch in same INITIAL import | Both rows rejected; error report generated |
| Same import job (`import_job_id` / `idempotency_key`) submitted twice | Second submission returns existing committed result; zero duplicate movements |
| Client times out after server commits import; client retries with same `idempotency_key` | Server returns original `COMPLETED` result without re-applying movements |
| Two concurrent submissions of the same `import_job_id` | One executes under lock; second receives existing result or conflict without duplicating movements |
| Same `ADJUSTMENT` payload uploaded with different CSV formatting/whitespace under a new `import_job_id` | Blocked by `canonical_adjustment_hash`; Admin+ override with reason required |
| `SNAPSHOT` or `ADJUSTMENT` would reduce physical quantity below `RESERVED` | Blocked/rejected (`RESERVATION_CONFLICT`); active reservations never silently modified |
| `SNAPSHOT` import missing `source_snapshot_effective_at` or timezone | Blocked (`MISSING_OR_AMBIGUOUS_SNAPSHOT_TIMESTAMP`) |
| `SNAPSHOT` import with future `source_snapshot_effective_at` (> `uploaded_at + 5 min`) | Rejected (`FUTURE_SNAPSHOT_TIMESTAMP`) |
| `SNAPSHOT` import with `USER_DECLARED` timestamp provenance | Blocked from automatic clearance (`UNVERIFIED_SNAPSHOT_TIMESTAMP`); Admin+ provenance & stale-conflict reconciliation required |
| `SNAPSHOT` signed export cannot be verified | Store failed reason and `USER_DECLARED`, deny automatic stale clearance, require Administrator+ report and per-batch choices. Future timestamp rejection and stale preview rules still apply. |
| Verified source dependency enabled | Exact bytes, signed scope and registered active key verify server-side at preview and confirmation. Stale snapshot and concurrent movement checks still apply. |
| `SNAPSHOT` import replayed after subsequent inventory movements | Blocked as `STALE_SNAPSHOT`; Admin+ override requires Stale-Conflict Reconciliation Report and per-batch resolution |
| `SNAPSHOT` import with zero quantity row (`0`, no protected on-hand quantities) | Branch becomes `BRANCH_DEPLETED`. Any off-branch custody keeps the branch batch `ACTIVE`; all balances must be zero for `ZERO_BALANCE` (§16.4). |
| `SNAPSHOT` import with omitted batch | Batch flagged for manual review; not auto-zeroed |
| `SNAPSHOT` import reconciliation confirmed by user | Movements created in one atomic transaction; previous quantities updated |
| `ADJUSTMENT` import with negative delta | Valid: movement recorded; Invalid if result < 0: row rejected |
| Quantity change without inventory movement record | Not permitted; transaction rejected |
| Expiry date in MONTH_YEAR format | Stored with precision `MONTH_YEAR`; interpreted per configured policy |
| Import of batch with past expiry date | Record created; expiry condition set to `EXPIRED` immediately |

### Phase 4 — Inventory Intelligence

| Scenario | Expected Result |
| :--- | :--- |
| Batch with purchase cost: risk assessment runs | Inventory cost exposure calculated and displayed |
| Batch missing purchase cost | Exposure shown as `Cost data missing`; not estimated |
| Batch with insufficient consumption data (< 30 days) | Velocity `null`; natural-sale at-risk quantity defaults to `Saleable_Quantity` with data-gap flag |
| Product with multiple batches | FEFO allocation applied in at-risk quantity calculation |
| Batch is `EXPIRED` with both `AVAILABLE` and `RESERVED` units | `Natural-Sale At-Risk = 0`, `Expired Unresolved = AVAILABLE`, `Pending-Resolution = RESERVED`; zero double-counting; no sale or transfer-for-sale option presented |
| Batch is fully reserved (`AVAILABLE = 0`, `RESERVED = 100`) | `Natural-Sale At-Risk = 0`, `Pending-Resolution = 100`; batch remains visible on risk reports (not risk-free) |
| Resolution options evaluated | Each option has `ELIGIBLE`, `INELIGIBLE`, or `UNKNOWN` status with reason |
| Supplier terms not on record | Supplier return option shows `UNKNOWN — terms not documented` |
| Return window closed | Supplier return option shows `INELIGIBLE — window closed` |
| Assessment run a second time | A new point-in-time record is created; previous assessment is preserved |

### Phase 5 — Resolution Workflows

| Scenario | Expected Result |
| :--- | :--- |
| Case opened by user, submitted for approval | Case moves to `PENDING_APPROVAL`; approvers notified |
| Case opener attempts to approve their own case | Blocked at application and database level |
| Case approved below threshold by Manager | Approved; case moves to `APPROVED` |
| Case at or above threshold submitted | Requires Administrator or Owner approval |
| Two users attempt to reserve the same quantity concurrently | One succeeds; the other receives insufficient-quantity error |
| Total reservations would exceed available quantity | Reservation rejected |
| Case cancelled before dispatch | Reservation released to `AVAILABLE`. Supplier-return cancellation is blocked after any dispatch; case stays open until operational close-out. |
| Case rejected | Reason recorded; rejection immutable |
| Batch expires while case is `IN_PROGRESS` | Case flagged; eligibility must be reassessed before proceeding |
| Transfer partially received | Received and discrepancy quantities recorded separately |
| Recall issued while case is open | Case flagged; recall workflow takes precedence |
| Resolution outcome recorded | Resolved, reserved, and remaining quantities all stored |
| Supplier returns rejected, partly accepted, damaged or short after dispatch | Preserve each open custody portion and exposure under §19.4. Apply receipt, branch return or confirmed loss only to matching portions. |
| Supplier-return case closure attempted with open custody | Block. On final settlement of all dispatched portions, record actual supplier receipt, branch return, loss and unexecuted remainder and release residual reservations. Claim status remains independent. |

### Phase 6 — Supplier Claims and Reconciliation

| Scenario | Expected Result |
| :--- | :--- |
| Claim created without verified supplier terms or authorised user | Not permitted |
| Claim submitted with missing supplier terms | Cannot proceed; supplier terms must be on record |
| Supplier partially approves a claim | Approved amount and quantity recorded separately from submitted amounts |
| Credit note issued | Credit note recorded with `ISSUED` status; claim remains `CREDIT_PENDING` / `PARTIALLY_RECOVERED` (not recovered) |
| Multiple credit notes with partial application and cash settlement | Each credit note tracks its own derived status; `AGAINST_CREDIT_NOTE` cash settlement updates that note, `DIRECT_CLAIM` updates claim-level recovery only; unapplied credit notes excluded from recovery rate |
| Claim partially recovered and closed (`CLOSED_PARTIAL`) | Requires Finance approval and documented reason; remaining balance eligible for write-off |
| Recovery rate presented before any confirmed recovery | Not permitted |
| Submitted, approved, credit-applied, and cash-settled amounts displayed | Always stored and displayed in separate fields/columns |
| Write-off recorded and later supplier recovery occurs | Write-off is separate from physical disposal; supplier approval alone does not reverse write-off; confirmed recovery creates a compensating adjustment capped at the prior written-off balance |
| Claim amended after submission | Amendment recorded with reason; amendment history preserved |
| Claim allocation overlaps another claim or incompatible physical action | Reject atomically even with aggregate spare quantity. Verify branch transfer lineage, negative adjustments and confirmed loss against exact portions. |
| Rejected claim stock physically returns to branch | Restore original portion identity and release only after §13.4 close-out conditions. A later eligible claim may reuse those portions without counting duplicate entitlement. |

### Phase 7 — Reporting and Analytics

| Scenario | Expected Result |
| :--- | :--- |
| Inventory Risk Summary report generated | Displays risk distribution across categories, inventory cost exposure (where cost data exists), and estimated at-risk quantity (with conservative fallback clearly labelled when velocity is absent); portions missing cost are excluded from cost totals and flagged |
| Case and Workflow Status report generated | Displays resolution status counts (by case status and outcome category) and median resolution time (creation to approval, approval to completion) |
| Supplier Claim Summary report generated | Displays supplier claim status breakdown; submitted, approved, and settled amounts appear in three separate columns; count-based settlement rate and value-based recovery rate appear separately |
| Inventory Exposure and Loss report generated | Unresolved expiry losses, physical disposals, and financial write-offs are reported separately; no estimated figures presented as confirmed |
| Custody remains under investigation | Include off-branch balances exactly once in organisation-owned valuation, disclose pending separately and use documented cost with unknown cost flagged. |
| Data Quality report generated | Shows import success rates and data completeness metrics (missing purchase costs, missing supplier terms, insufficient velocity data) |
| Branch-scoped user views reports | Report data is strictly scoped to the user's authorised branches |
| Report exported or viewed for a date range | Methodology, date range, and branch scope are explicitly stated in the report output |

### Cross-Cutting — Medicine Safety

| Scenario | Expected Result |
| :--- | :--- |
| Expired batch subjected to any sale or transfer-for-sale workflow | Blocked (`Sale_Eligible = FALSE`); unreserved units may remain in physical `AVAILABLE` allocation without becoming saleable |
| Expired batch → `Sale_Eligible = TRUE` transition attempted | Blocked; hard constraint (even after reservation release) |
| Expired batch supplier return | Requires eligibility assessment; not automatically blocked |
| Recommendation generated | Cannot be acted upon without human-initiated case creation and approval |
| AI-generated suggestion (future) | Cannot approve, reject, or execute any action autonomously |

---

## 31. Success Metrics and Baselines

No success targets are set here. Baselines will be measured during the pilot.

Metrics are grouped into categories. Count-based rates and value-based rates are always reported separately.

### 31.1 Data Quality Metrics

| Metric | Definition |
| :--- | :--- |
| Import success rate | Rows accepted ÷ total rows × 100 |
| Required-field completeness | Batches with all required fields ÷ total active batches × 100 |
| Cost data coverage | Batches with documented purchase cost ÷ total active batches × 100 |
| Consumption data coverage | Products with ≥ 30 days of consumption data ÷ total active products × 100 |
| Supplier terms coverage | Active supplier relationships with verified terms ÷ total active supplier relationships × 100 |

### 31.2 Risk Assessment Metrics

| Metric | Definition |
| :--- | :--- |
| Risk assessment coverage | Batches assessed ÷ active batches × 100 (should be 100% for active batches) |
| Risk assessment precision | (True positives ÷ (True positives + False positives)) — measurable only after pilot validation against known outcomes |
| Risk assessment recall | (True positives ÷ (True positives + False negatives)) — measurable only after pilot validation |
| Branch physical inventory cost exposure | Sum of `(AVAILABLE + RESERVED) × unit cost` for batches at that branch (in `Critical` and `Warning` categories, or total) |
| Branch reserved inventory cost exposure | Sum of `RESERVED × unit cost` (subset of branch physical exposure — never added on top) |
| Organisation-owned inventory cost exposure | §18.2 total: branch physical cost + inter-branch transit cost + supplier-return transit cost + pending supplier-return discrepancy cost. Count each portion once. Flag quantity with missing cost separately. |
| Total natural-sale at-risk quantity | Sum of FEFO natural-sale at-risk quantities across non-expired `AVAILABLE` units |
| Total pending-resolution quantity | Sum of `RESERVED` physical quantities not yet physically resolved (tracked separately; never hidden) |
| Total expired unresolved quantity | Sum of `EXPIRED` unreserved `AVAILABLE` physical quantities (disjoint from Pending-Resolution) |

### 31.3 Resolution Workflow Metrics

*(All rates below specify numerator, denominator, unit, time period, zero-denominator handling (`N/A — no eligible denominator`), and exclusions.)*

| Metric | Numerator | Denominator | Unit | Scope / Exclusions |
| :--- | :--- | :--- | :---: | :--- |
| **At-risk batch coverage (%)** | Distinct batches in `Critical`/`Warning` with ≥ 1 resolution case opened | Distinct batches entering `Critical`/`Warning` in period | `%` (≤ 100%) | Prevents > 100% from multiple cases per batch |
| **Cases per at-risk batch** | Total resolution cases opened in period | Distinct batches entering `Critical`/`Warning` in period | Ratio | Excludes `ZERO_BALANCE` batches |
| **Resolution completion rate (%)** | Cases reaching `COMPLETED` in period | Cases opened in cohort (excluding `CANCELLED` drafts if specified) | `%` | Zero denominator → `N/A` |
| **Partial resolution rate (%)** | Cases with `PARTIALLY_RESOLVED` outcome | All `COMPLETED` cases in period | `%` | Zero denominator → `N/A` |
| **Unresolved expiry loss rate (%)** | Physical units reaching `EXPIRED` without resolution | Total physical units entering `Critical — Near Expiry` in cohort | `%` | Excludes `RECALLED` stock |
| **Median time to resolution** | Median calendar days from `case_opened_at` to `outcome_recorded_at` | `COMPLETED` cases in period | Days | Excludes open cases. Supplier-return dispatch alone does not close a case (§19.4). |
| **Median approval turnaround** | Median hours from `submitted_at` to `approval_decision_at` | Approved/rejected cases in period | Hours | Excludes `DRAFT` cases |

### 31.4 Supplier Claim Metrics

| Metric | Numerator | Denominator | Unit | Scope / Exclusions |
| :--- | :--- | :--- | :---: | :--- |
| **Supplier claim batch coverage (%)** | Distinct eligible batches with ≥ 1 claim submitted (`CLAIM_SUBMITTED`+) in period | Distinct batches eligible for supplier return in period | `%` (≤ 100%) | Multiple claims on same batch count once in numerator; use eligible scoped batch/portion lineage under §13.4; zero denominator → `N/A` |
| **Claim approval rate (count %)** | Claims reaching `CLAIM_APPROVED` or `CLAIM_PARTIALLY_APPROVED` | Distinct claim IDs submitted in cohort | `%` | Excludes `CLAIM_PREPARED` drafts. Amendment versions do not increase claim count. |
| **Full recovery rate (count %)** | Claims reaching `FULLY_RECOVERED` | Approved claims in cohort | `%` | `PARTIALLY_RECOVERED` and `CLOSED_PARTIAL` reported separately, not counted as fully recovered |
| **Partial recovery rate (count %)** | Claims in `PARTIALLY_RECOVERED` or `CLOSED_PARTIAL` | Approved claims in cohort | `%` | Zero denominator → `N/A` |
| **Claimed vs. approved vs. recovered value** | Sum of `Total Value Submitted`, `Supplier Approved Amount`, `Total Credit Applied`, `Total Cash Settled` | — | Currency | Always 4 separate columns; excludes `ISSUED` unapplied credit notes |
| **Submitted vs. Approved recovery rate (%)** | `Total Confirmed Recovered` (`Applied + Cash Settled`) | `Total Value Submitted` (Submitted rate) OR `Supplier Approved Amount` (Approved rate) | `%` | Always labelled with exact denominator; zero denominator → `N/A` |
| **Rejection rate (count %)** | Claims reaching `CLAIM_REJECTED` | Claims submitted in cohort | `%` | Zero denominator → `N/A` |

### 31.5 Operational Metrics

| Metric | Definition |
| :--- | :--- |
| Cross-organisation isolation | Automated test: 0 cross-org records accessible — must always be 100% pass |
| Active workflow adoption | Organisations with at least one case opened ÷ total active organisations × 100 |
| Staff coordination efficiency | Pilot measurement: estimated change in coordination time per batch resolved |

### 31.6 Important Notes on Metrics

- **100% risk assessment coverage ≠ accurate risk detection.** Assessing every batch does not mean every assessment is correct. Precision and recall require validated pilot data.
- **A 50% claim count settlement rate ≠ 50% of claimed value recovered.** Both rates are always reported separately.
- **No baseline targets are set here.** Baselines will be measured during the pilot phase. Do not invent targets.

---

## 32. Open Decisions and Unresolved Questions

These items require explicit decisions before the relevant implementation phase begins. The MVP valuation basis is fixed in §9.3 and applies to exposure and write-offs under §§18.2 and 21.3. Alternative valuation methods are future scope.

| Decision | Context and Why It Matters | Required By |
| :--- | :--- | :--- |
| Month/year expiry interpretation policy | Affects expiry date calculations and near-expiry flagging accuracy. Must be validated against applicable product labelling and regulatory requirements. | Before Phase 3 |
| Initial customer segment prioritisation | Affects feature prioritisation and design decisions. Requires customer discovery interviews. | Customer discovery phase |
| Country-specific regulatory workflows | Return eligibility, disposal procedures, and audit requirements vary by country. Must be defined before implementing eligibility logic for a specific market. | Before Phase 5 |
| Demand-based loss estimation methodology | The approach to estimating at-risk quantity under FEFO must be validated against real pilot data before it is used for consequential decisions. | Phase 7+ |
| Risk threshold calibration | The near-expiry threshold default (90 days) and the velocity data minimum (30 days) must be validated against pilot data to confirm they produce useful signals without excessive noise. | Pilot phase |
| Supplier-terms verification process | How the platform verifies that supplier terms are accurate and current. Manual entry is the starting point; a structured verification process must be defined. | Before Phase 5 |
| Import format priorities | Whether to support additional formats (e.g., API import from ERP) in addition to CSV/XLSX, and in what order. | Phase 3 planning |
| Audit log retention period | How long audit events are retained. This affects storage, compliance, and legal discovery. | Before Phase 2 |
| Data retention and deletion policy | How long inactive organisation data, closed cases, and import records are retained before deletion. | Before Phase 2 |
| Final product name and branding | Viala is a temporary repository name. Final branding has not been decided. | Separate branding phase |
| Pricing and commercial model | Affects onboarding, feature gating, and future billing requirements. | Pre-pilot planning |
| Emergency owner access process | What happens if the only Organisation Owner becomes inactive. Must define the process for restoring access. | Before Phase 2 |
| Pilot performance targets | Current performance targets are hypotheses. Actual targets to be defined after measuring under realistic pilot conditions. | Pilot phase |

---

## 33. Glossary and Definitions

**[New in v0.2]**

| Term | Definition |
| :--- | :--- |
| **Active batch (`ACTIVE`)** | Organisation-owned branch batch with positive physical or attributable off-branch custody (§16.4). |
| **Branch-depleted (`BRANCH_DEPLETED`)** | Zero physical on-hand at that branch. The batch can still have active off-branch custody. |
| **Zero-balance batch (`ZERO_BALANCE`)** | Physical and all attributable off-branch balances are zero (§16.4). Retains movement and financial history. |
| **At-risk batch** | A batch in the `Critical — Near Expiry`, `Critical — Expired`, `Warning — Approaching Expiry`, or `Warning — Slow Moving` risk category |
| **Audit event** | An immutable record of a material action, its actor, timestamp, and context |
| **Availability** | Unreserved branch physical stock (`AVAILABLE = Physical on hand − RESERVED`). The exact portions eligible to reserve additionally depend on commitments and action rules (§§10.4, 13.4, 16.5). |
| **Saleable quantity (`Saleable_Quantity`)** | Sum of portions satisfying the physical allocation, expiry, flags, branch and commitment checks in §16.5. |
| **Supplier-return transit (`SUPPLIER_RETURN_IN_TRANSIT`)** | Open custody for dispatched units awaiting supplier acceptance or physical return, including known rejected stock off branch (§19.4). |
| **Pending supplier-return discrepancy (`SUPPLIER_RETURN_PENDING_DISCREPANCY`)** | Open custody for affected portions pending investigation. Included once in organisation quantity and exposure. |
| **Supplier receipt / `RETURNED_TO_SUPPLIER`** | `RETURNED` is the portion-level terminal movement outcome when supplier custody acceptance is confirmed. The case outcome requires it for all case units under §19.4. |
| **Claim allocation** | Stable claim-to-portion record linking original quantity lineage, custody and applicable case and dispatch records (§13.4). |
| **Snapshot provenance** | `VERIFIED_SOURCE_METADATA` requires server verification under §22.10. `USER_DECLARED` is an unverified assertion requiring the manual path. |
| **Branch** | A single physical pharmacy location belonging to an organisation |
| **Case** | A formal resolution case created by an authorised user to address an at-risk batch |
| **Claim** | A formal request to a supplier for a credit or return |
| **Confirmed Decision** | A product decision explicitly approved for incorporation into the PRD |
| **Cost exposure** | See *Inventory Cost Exposure* |
| **Credit applied** | A credit note (or portion thereof) whose value has been offset against the organisation's supplier payable balance; distinct from cash settlement |
| **Credit note** | A document issued by a supplier acknowledging a credit; not proof of recovery or settlement |
| **Cash settlement** | Direct cash or bank refund received from a supplier; tracked separately from credit application |
| **FEFO** | First Expiry, First Out — the allocation assumption that earlier-expiring batches are consumed before later-expiring ones |
| **Inventory Cost Exposure** | Recorded batch quantity × documented purchase cost per unit. A risk metric, not a confirmed financial loss |
| **Estimated At-Risk Quantity** | The portion of a batch's quantity estimated to remain unresolved before its expiry date, using documented methodology |
| **Import mode** | The declared purpose of an import: `INITIAL`, `SNAPSHOT`, or `ADJUSTMENT` |
| **Near-expiry threshold** | The number of days before expiry at which a batch is flagged as `NEAR_EXPIRY`. Configurable per organisation |
| **Open Decision** | A product decision that has not yet been approved; must remain explicit and unresolved in the PRD until formally approved |
| **Organisation** | A fully isolated tenant in the platform, representing a pharmacy company or group |
| **PROPOSED** | A requirement or capability that has been defined but not yet implemented or commercially validated |
| **Reservation** | An explicit quantity allocation from a batch to an active resolution case |
| **Resolution case** | See *Case* |
| **Resolution outcome** | The formal record of what actually happened to the inventory addressed by a case |
| **Settled** | A financial amount confirmed as received or irrevocably applied. Distinguished from submitted and approved amounts |
| **Snapshot import** | An import representing the current full stock position; reconciles with existing records |
| **Stock exposure** | The total inventory cost exposure across all batches in a specified scope |
| **Supplier terms** | Documented contractual terms governing return eligibility, return windows, and credit percentages |
| **Tenant isolation** | The requirement that no data from one organisation is accessible to another organisation under any workflow |
| **Velocity** | Average daily consumption of a product at a branch, calculated from validated historical data |
| **Write-off** | The financial recognition of an unrecovered inventory loss |

---

## 34. Dependencies and Assumptions

**[New in v0.2]**

### 34.1 External Dependencies

| Dependency | Description | Risk if Unavailable |
| :--- | :--- | :--- |
| Supabase Auth | User identity and session management | Authentication not possible |
| Supabase PostgreSQL | Primary data store | No persistence |
| Supabase Storage | Import file and evidence attachment storage | Imports and attachments not possible |
| Organisation's inventory data | Import files or inventory records to work with | No meaningful risk assessments |
| Supplier terms documentation | Contracts or term sheets from suppliers | Eligibility always `UNKNOWN` |
| Snapshot source verification (conditional) | Approved issuer registry and server verifier supporting signed export evidence (§22.10) | Manual reconciliation only. The MVP does not require an external source integration. |
| Consumption / sales history | Transaction records for velocity calculation | At-risk quantity estimates unavailable |

### 34.2 Assumptions

The following assumptions have been made in designing these requirements. If any assumption is incorrect, the affected requirements must be revisited:

| Assumption | Impact if Wrong |
| :--- | :--- |
| Pharmacy teams have access to digitised inventory records (even if only in spreadsheet form) | Import capability is the primary onboarding path; without accessible data, onboarding is blocked |
| Purchase cost per unit is recorded somewhere in the customer's existing system | Inventory cost exposure cannot be calculated without it |
| Supplier return terms exist in documented form | Eligibility will be `UNKNOWN` for all returns until terms are documented |
| A single currency per organisation is sufficient for the MVP | Multi-currency requirements would require significant schema and reporting changes |
| The web application (desktop/tablet) is the right form factor for MVP users | Native mobile is excluded; if key users primarily use phones, this assumption needs revisiting |
| FEFO is the prevailing allocation assumption for the target customer segments | If segments use FIFO or LIFO, the at-risk quantity calculation methodology needs adjustment |
| 30 days of consumption data is a reasonable minimum for velocity calculation | If pilot data shows this is too low or too high, the threshold needs recalibration |

---

---

## 35. Verification Test Scenarios

**[New in v0.6 — end-to-end logical verification scenarios covering core invariants]**

| # | Scenario | Initial State | Action | Expected Transition & Calculation | Expected Audit Event | Permitted / Blocked |
| :---: | :--- | :--- | :--- | :--- | :--- | :--- |
| **1** | **Expired batch with available & reserved units** | Batch `EXPIRED`, `AVAILABLE = 60`, `RESERVED = 40` (special return) | Run risk assessment | `Natural-Sale At-Risk = 0`; `Pending-Resolution = 40`; `Expired Unresolved = 60` (`40 + 60 = 100`, zero double-counting) | `RISK_ASSESSMENT_GENERATED` | Permitted (read/assess) |
| **2** | **Reserved supplier return fails** | `AVAILABLE = 60`, `RESERVED = 40` (`SUPPLIER_RETURN` case `APPROVED`) | Case cancelled before dispatch following supplier refusal | Reservation released: `RESERVED` `40 → 0`, `AVAILABLE` `60 → 100` | `RESERVE_RELEASE` + `CASE_CANCELLED` | Permitted |
| **3** | **Reservation released after expiry** | Batch `EXPIRED`, `AVAILABLE = 60`, `RESERVED = 40` | Cancel reservation | `Pending-Resolution` `40 → 0`; `Expired Unresolved` `60 → 100` (remains `EXPIRED`, never saleable) | `RESERVE_RELEASE` | Permitted |
| **4** | **Partial inter-branch transfer** | Source `100` `AVAILABLE`; `30` dispatched (`IN_TRANSIT = 30`, Source = `70`) | Destination confirms `25` (`TRANSFER_IN`), reports `5` short | Destination linked batch `AVAILABLE = 25`; Source `TRANSFERRED_OUT = 25`; `5` units remain in `PENDING_DISCREPANCY_RECONCILIATION` (`70 + 25 + 5 = 100`) | `TRANSFER_PARTIAL_RECEIPT` + `TRANSFER_IN_DISCREPANCY` | Permitted |
| **5** | **Lost in-transit quantity** | `5` units in `PENDING_DISCREPANCY_RECONCILIATION` (`IN_TRANSIT = 5`) | Manager records confirmed transit loss (`TRANSFER_LOSS_RECORDED`) | `5` leaves `IN_TRANSIT` → terminal `LOST_IN_TRANSIT` (**not** `DISPOSAL`); Finance write-off eligibility created (`Org-owned = 95`) | `TRANSFER_LOSS_RECORDED` | Permitted (Manager+) |
| **6** | **Snapshot captured before subsequent movement** | Verified-source `SNAPSHOT` captured 10 Nov; platform adjustment on 15 Nov | Upload snapshot on `30 Nov` | Blocked as `STALE_SNAPSHOT`; Admin+ must review Stale-Conflict Reconciliation Report | `IMPORT_STALE_BLOCKED` / `IMPORT_STALE_OVERRIDE` | Blocked by default |
| **7** | **Snapshot with future effective timestamp** | Uploaded `30 Nov 10:00 UTC`; `source_snapshot_effective_at = 30 Nov 14:00 UTC` | Validate snapshot upload | Rejected immediately (`14:00 > 10:00 + 5 min` clock skew) | `IMPORT_FAILED` (`FUTURE_SNAPSHOT_TIMESTAMP`) | Blocked |
| **8** | **Duplicate snapshot upload** | `import_job_id = J1` already `COMPLETED` (`idempotency_key = K1`) | Client retries `J1/K1`; or uploads same file as `J2` | `J1/K1` retry returns committed result (`0` new movements); `J2` blocked as `STALE_SNAPSHOT` if newer movements exist, or blocked as unverified if provenance fails | `IMPORT_IDEMPOTENT_REPLAY` / `IMPORT_STALE_BLOCKED` | Safe replay / Blocked |
| **9** | **Interrupted adjustment import** | `ADJUSTMENT` (`+50`) confirmed; server commits, client times out | Client retries with same `idempotency_key` | Server returns existing `COMPLETED` result; balance increases by `+50` once, never `+100` | `IMPORT_ADJUSTMENT_DELTA` (once) | Permitted (idempotent) |
| **10** | **Concurrent reservations for same units** | Batch `AVAILABLE = 50` | User A & User B each reserve `40` concurrently | One succeeds (`AVAILABLE = 10`, `RESERVED = 40`); second fails with insufficient-quantity error | `RESERVE` (winner only) | 1 Permitted, 1 Blocked |
| **11** | **Partial credit applied + partial cash refund** | Claim approved `₹10,000`; `CN-1 = ₹5,000` | Apply `₹2,000` (`CN-1`) + settle `₹3,000` cash (`AGAINST_CREDIT_NOTE`, `CN-1`) | `CN-1` derived status = `FULLY_RECOVERED` (`2,000 + 3,000 = 5,000`); Claim = `PARTIALLY_RECOVERED` (`50%` Approved, `₹5,000` outstanding) | `CREDIT_APPLIED` + `CASH_SETTLED` | Permitted (Finance) |
| **12** | **Partial recovery after financial write-off** | `WO-1 = ₹2,000` written off for 20 units | Later `₹4,500` cash settled, with ₹2,000 attributable to those 20 units and ₹2,500 to 30 other units | Compensating adjustment against `WO-1` capped at `₹2,000` (`2,000 ≤ 2,000`); `WO-1` immutable; net write-off = `₹0` | `WRITE_OFF_COMPENSATING_ADJUSTMENT` | Permitted (Finance) |
| **13** | **Org role without branch assignment** | User has org role `Manager`, no branch assignment for Branch B | Access Branch B inventory | `P_branch(view, B) = DENY` → `P_effective = DENY` | `ACCESS_DENIED` | Blocked |
| **14** | **Conflicting org & branch permissions** | Org role `Manager` (can approve, cannot settle); Branch B role `Finance` (can settle, cannot approve) | Approve case or record settlement at Branch B | `P_effective(approve, B) = ALLOW ∩ DENY = DENY`; `P_effective(settle, B) = DENY ∩ ALLOW = DENY` | `ACCESS_DENIED` | Blocked |
| **15** | **Two organisations with identical product & batch IDs** | Org A & Org B both have `Paracetamol / BATCH-001` | User in Org A queries or imports `BATCH-001` | Org A sees/updates only Org A's batch; Org B's batch is completely invisible via server + PostgreSQL RLS | Tenant-scoped audit only | Isolated (Org B Blocked) |
| **16** | **Expired batch remains physically `AVAILABLE` but unsaleable** | Batch `EXPIRED`, `AVAILABLE = 50`, `RESERVED = 0` | Attempt ordinary sale or transfer-for-sale | `AVAILABLE = 50` preserved; `Sale_Eligible = FALSE`; sale/transfer blocked | `SALE_BLOCKED_EXPIRED` | Blocked |
| **17** | **Recalled stock is also quarantined** | Batch `VALID`, `Quality_Flags = ∅` | Admin+ applies `RECALLED` | `Quality_Flags = {RECALLED, QUARANTINED}`; `Sale_Eligible = FALSE`; clearing `RECALLED` later keeps `QUARANTINED` | `BATCH_RECALLED` + `BATCH_QUARANTINED` | Permitted (Admin+) |
| **18** | **Snapshot quantity lower than active reservations** | `AVAILABLE = 60`, `RESERVED = 40`, `Physical = 100` | Upload `SNAPSHOT` with `Physical = 30` | `30 < 40 (RESERVED)` → blocked; `RESERVED` stays `40`, `Physical` stays `100` | `IMPORT_RESERVATION_CONFLICT` | Blocked |
| **19** | **Adjustment would reduce physical below reserved** | `AVAILABLE = 60`, `RESERVED = 40`, `Physical = 100` | Submit `ADJUSTMENT` `-80` | `100 − 80 = 20 < 40` → rejected; `Physical = 100`, `RESERVED = 40` | `IMPORT_ADJUSTMENT_REJECTED` | Blocked |
| **20** | **Expired stock received from transit** | `30` units `IN_TRANSIT` expire before arrival | Destination confirms `TRANSFER_IN = 30` | Destination linked batch `AVAILABLE = 30`, `EXPIRED`, `{QUARANTINED}`, `Sale_Eligible = FALSE`; `IN_TRANSIT = 0` | `TRANSFER_IN` + `BATCH_EXPIRED_IN_TRANSIT` | Receipt Permitted / Sale Blocked |
| **21** | **Recalled or damaged stock received from transit** | `20` units `IN_TRANSIT` damaged/recalled | Destination confirms `TRANSFER_IN = 20` | Destination linked batch `AVAILABLE = 20`, `{DAMAGED/RECALLED, QUARANTINED}`, `Sale_Eligible = FALSE` | `TRANSFER_IN` + `BATCH_RESTRICTED` | Receipt Permitted / Sale Blocked |
| **22** | **Transfer returned to source** | Branch A 70 on hand; 30 in transit from original 100 | Destination refuses 30; `TRANSFER_RETURN_OUT` then `TRANSFER_RETURN_IN` | Refusal has zero quantity delta. Branch A receives original 30 and has 100 eligible portions if terms and holds permit. No duplicate origin or entitlement. | `TRANSFER_RETURN_OUT` + `TRANSFER_RETURN_IN` | Permitted (authorised branch actors) |
| **23** | **Zero-quantity snapshot and lifecycle** | 15 available, no reservations, claim holds or off-branch custody | Authorised `SNAPSHOT` reconciles to 0 | Branch depleted and batch zero-balance. Fifteen portions retired by adjustment. No disposal or supplier return created. | `IMPORT_SNAPSHOT_RECONCILE` | Permitted after §22.10 checks |
| **24** | **Same adjustment payload, different CSV formatting** | `ADJUSTMENT` (`+50`) already `COMPLETED` (`canonical_adjustment_hash = H1`) | Upload re-formatted CSV with same `+50` delta under new job | Blocked by `canonical_adjustment_hash = H1` match without Admin+ override | `IMPORT_DUPLICATE_SEMANTIC_BLOCKED` | Blocked by default |
| **25** | **Two claims attempt the same portions** | 100 origin units; A holds 1–40 | B requests 31–50, then separately 41–50 | First request overlaps 10 and is blocked although 40 + 20 < 100. Second allocates 10 disjoint portions, leaving 50 free under the stated terms. | `CLAIM_OVERLAP_BLOCKED` + claim allocation recorded | First blocked, second permitted |
| **26** | **Credit note voided after partial application** | `CN-1 = ₹5,000`, `amount_applied = ₹2,000` | Attempt to set `CN-1` to `VOIDED` directly | Blocked until Finance records compensating reversal of `₹2,000` | `CREDIT_NOTE_VOID_BLOCKED` | Blocked |
| **27** | **Direct cash settlement alongside issued credit notes** | Approved `₹10,000`; `CN-1 = ₹4,000` applied, `CN-2 = ₹3,000` (`₹1,500` applied), `CN-3 = ₹1,500` (`ISSUED`) | Record `₹1,500` `DIRECT_CLAIM` cash settlement | `Recovered = 4,000 + 1,500 + 1,500 = ₹7,000`; `Outstanding = ₹3,000` (`70.00%` Approved, `58.33%` Submitted; `8,500 + 1,500 = 10,000`) | `DIRECT_CLAIM_CASH_SETTLED` | Permitted (Finance) |
| **28** | **One recovery event allocated across multiple write-offs** | `WO-1 = ₹2,000`, `WO-2 = ₹1,500`; single `₹3,000` recovery `RE-2` (same batch/claim) | Allocate `₹2,000` to `WO-1` + `₹1,000` to `WO-2`; attempt `+₹500` more from `RE-2` | First two allocations succeed (`WO-1 = ₹0`, `WO-2 = ₹500`); `+₹500` blocked (`RE-2` exhausted at `₹3,000`) | `WRITE_OFF_COMPENSATING_ADJUSTMENT` (×2) | 2 Permitted, 1 Blocked |
| **29** | **Completed `NO_ACTION_TAKEN` case releases reservation** | `AVAILABLE = 60`, `RESERVED = 40` | Manager completes case as `NO_ACTION_TAKEN` | `RESERVED` `40 → 0`, `AVAILABLE` `60 → 100`; case terminal (`COMPLETED`) | `CASE_COMPLETED` + `RESERVE_RELEASE` | Permitted (Manager+) |
| **30** | **Procurement Analyst attempts supplier outcome update** | Claim in `CLAIM_ACKNOWLEDGED` | Procurement Analyst attempts `CLAIM_APPROVED` | Blocked (`Finance` / `Admin+` only; separates preparer from outcome recorder) | `ACCESS_DENIED` | Blocked |
| **31** | **Month/year expiry with no configured policy** | Org has no `MONTH_YEAR` policy; batch has `06/2025` | Run FEFO assessment or attempt sale | Preserves `06/2025`; blocks expiry-dependent assessment & sale (`CONFIGURATION_REQUIRED`) | `CONFIGURATION_BLOCK` | Blocked |
| **32** | **Incorrect expiry date corrected after `EXPIRED`** | Batch `EXPIRED` due to typo (`2024-06-30` vs `2026-06-30`) | Admin+ uploads label evidence & corrects date; Manager clears `AWAITING_INSPECTION` | System auto-applies `AWAITING_INSPECTION` (`Saleable_Quantity = 0`); becomes saleable only after Manager+ clears inspection | `EXPIRY_CORRECTED` + `INSPECTION_FLAG_APPLIED` + `INSPECTION_CLEARED` | Controlled (Admin+ & Manager+) |
| **33** | **Patient-identifiable attachment upload attempt** | Case attachment upload screen | User attempts to upload patient prescription/PII | Upload warning shown; if uploaded accidentally, quarantined & permanently deleted by Admin+ | `PROHIBITED_PATIENT_DATA_INCIDENT` | Blocked / Quarantined & Deleted |
| **34** | **Supplier-return case completion gate** | 100 on hand with 40 reserved for approved return | Dispatch 40, attempt completion, then confirm supplier acceptance of 40 | Dispatch leaves 60 branch + 40 transit and case open. Receipt leaves 60 owned + 40 terminal returned. Case can complete as `RETURNED_TO_SUPPLIER` regardless of financial claim status. | `SUPPLIER_RETURN_DISPATCH` + `SUPPLIER_RETURN_RECEIPT_CONFIRMED` + `CASE_COMPLETED` | Completion blocked until custody closes |
| **35** | **Rejected 40 physically return and may be claimed again** | Claim A holds dispatch portions 1–40 of 100; 60 remain on hand | Supplier and Finance reject; branch later receives 40; inspect and recheck eligibility; submit B for those 40 | Upon branch return, original 100 portions on hand, 40 initially under inspection. A retains historical 40 and releases the hold. B reuses original eligible 40, leaving 60 free with no new origin. | Supplier rejection + `SUPPLIER_RETURN_REJECTED_RETURN_TO_BRANCH` + allocation release and reuse | Reuse allowed only after return, release and eligibility |
| **36** | **Claim rejection after confirmed supplier receipt** | A allocated 60 of original 100 and all 60 are supplier receipt-confirmed | Finance records rejection; attempt new claim B against those same 60 | 40 on hand; 60 terminal returned and consumed for new claims. A can be disputed/amended on its own lineage. | Claim outcome + `CLAIM_OVERLAP_BLOCKED` | New claim blocked |
| **37** | **`USER_DECLARED` snapshot timestamp blocked from auto-clearance** | Old snapshot uploaded with `USER_DECLARED` recent timestamp (`≤ uploaded_at + 5 min`) | Attempt automatic snapshot application | Blocked (`UNVERIFIED_SNAPSHOT_TIMESTAMP`); requires Admin+ Provenance & Stale-Conflict Reconciliation | `IMPORT_UNVERIFIED_TIMESTAMP_BLOCKED` | Blocked by default |
| **38** | **Recovery for Batch A cannot reverse Batch B's write-off** | `WO-B = ₹3,000` on Batch B; `RE-A = ₹2,000` recovery on Batch A | Finance attempts to allocate `RE-A` to `WO-B` | Blocked (`WRITE_OFF_LINEAGE_MISMATCH`: batch/claim lineage mismatch) | `WRITE_OFF_LINEAGE_BLOCKED` | Blocked |
| **39** | **Zero branch physical stock with active `IN_TRANSIT`** | Batch `AVAILABLE = 0, RESERVED = 0`, `IN_TRANSIT = 20` | `SNAPSHOT` confirms branch physical `= 0` | Branch = `BRANCH_DEPLETED`; Org batch stays **active** (not `ZERO_BALANCE`) because `IN_TRANSIT = 20 > 0` | `IMPORT_SNAPSHOT_RECONCILE` | Permitted |
| **40** | **Disabled destination branch with `IN_TRANSIT > 0`** | Transfer `IN_TRANSIT = 25` to Branch B; Branch B is disabled | Attempt new sale/import at Branch B vs. confirm `TRANSFER_IN = 25` | New ordinary ops blocked; close-out `TRANSFER_IN = 25` (or `TRANSFER_RETURN_OUT` / Admin+ reroute) permitted | `TRANSFER_IN` (close-out) | Close-out Permitted / New Ops Blocked |
| **41** | **Post-dispatch rejection with known custodian** | 60 on hand, 40 return transit; A holds the 40 | Supplier rejects while carrier holds stock; Finance rejects A; attempt cancellation and reuse | Zero movement delta: 60 + 40 = 100 owned. A's hold and dispatch history remain, case open. | Rejection and attempted reuse audited | Cancellation and reuse blocked |
| **42** | **Partial receipt and pending exposure** | 60 on hand and 40 return transit at ₹10 per unit | Supplier accepts 35, reports 5 missing | 60 branch + 5 pending = 65 owned (₹650), with 35 terminal returned. Open supplier transit is zero, case remains open and no loss is booked. | `SUPPLIER_RETURN_RECEIPT_CONFIRMED` + `SUPPLIER_RETURN_DISCREPANCY` | Receipt/discrepancy permitted, completion blocked |
| **43** | **Confirmed supplier-return transit loss** | Scenario 42 pending 5 | Investigate and confirm loss of 5 | Move 5 pending to terminal loss. 40 dispatched = 35 returned + 5 lost. Exposure ₹600. Case can close with mixed outcome; write-off is separate. | `SUPPLIER_RETURN_LOSS_RECORDED` + case outcome | Permitted with evidence |
| **44** | **Negative adjustment and new stock** | 100 physical units, claim holds 1–40 | Remove free 91–100, attempt removal of held units, then add 5 genuinely new units | 90 physical after reduction; held removal blocked. Then 95 physical = 40 held + 55 free, with only one new origin for the 5 added units. | Adjustment recorded + rejected reduction audited | Free removal and addition permitted |
| **45** | **Transfer lineage at receipt, return and loss** | A dispatches 30 of 100; 70 on hand | B receives 20; A receives 6 back; 4 confirmed lost | No active supplier allocation of any units while in transit. A ends with 76; B 20 original linked portions; 4 lost; no duplicate origin. | `TRANSFER_IN` + `TRANSFER_RETURN_IN` + `TRANSFER_LOSS_RECORDED` | In-transit claim blocked |
| **46** | **Incompatible claim and physical workflow** | 100 physical, claim holds 1–40 for supplier return | Concurrently attempt sale, transfer, disposal or negative adjustment on 31–50; attempt claim on a separate already-reserved disposal portion | Reject each overlapping request atomically. Matching approved supplier return for 1–40 remains possible, and valid disjoint actions are unaffected. | Blocked allocation audited | Incompatible requests blocked |
| **47** | **Failed or unavailable source verification** | Snapshot with timezone-aware recent timestamp and a plain header, bad signature, wrong scope, or expired/revoked signing key | Attempt automatic clearance | Result is `USER_DECLARED` with audited reason and no automatic clearance; Administrator+ complete report and per-batch decisions required. Future timestamp still rejected. | Source verification result + `IMPORT_UNVERIFIED_TIMESTAMP_BLOCKED` | Blocked by default |
| **48** | **Branch depleted with active supplier-return custody** | All 40 dispatched; zero branch physical | Confirm zero snapshot, move 40 into pending, then supplier confirms acceptance | Branch stays depleted throughout. Batch stays active in transit and pending, then zero-balance only after final acceptance. Open financial claim does not keep custody active. | Snapshot, discrepancy and receipt audit | Premature zero-balance blocked |
| **49** | **Partial supplier approval preserves consumed allocations** | A's 40 receipt-confirmed; 60 remain on hand | Finance approves 25 and rejects 15; attempt separate claim on 15, then dispute original claim | All 40 remain attributed to A. Duplicate blocked; dispute adds a version to A with preserved allocations. No credit or cash recorded by approval alone. | Partial approval + blocked duplicate + dispute | Same-claim dispute permitted |
| **50** | **Damage received versus damage reported** | 40 dispatched, 60 physical | Supplier accepts 30 including 10 damaged; reports 10 damaged but unreceived; branch later receives those 10 | 30 terminal returned and 10 pending at first, then 70 branch physical with 10 restricted. No loss or duplicate exposure. | Receipt + discrepancy + branch return | Permitted with evidence |
| **51** | **Verified source evidence and recheck** | Conditional signed export path enabled, registered issuer and an in-scope signed manifest | Verify preview, then revoke key before confirmation | Preview verifies, confirmation recheck falls back to `USER_DECLARED`. Prior completed jobs stay immutable. A still-valid in-scope signature may clear only if stale and preview checks also pass. | Verification at preview and confirmation + registry revocation | Automatic clearance blocked after revocation |

---

## 36. Canonical Domain Invariants and Traceability Matrix

Each row identifies the governing rules, acceptance criteria in §30 and logical verification scenarios in §35.

| ID | Domain & Invariant | Formal Definition | Operations Affecting It | Blocking Condition | Reconciliation / Correction Procedure | Normative Sections | Acceptance Criteria & Scenarios |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **INV-01** | Branch physical conservation | `Physical = AVAILABLE + RESERVED` and movement equation in §10.3A. Off-branch balances excluded. | Imports, adjustments, reservations, dispatches, receipts and disposals | Negative balances, missing lineage or movement, or count duplicated on receipt | Use evidence-linked compensating movement subject to reservation and claim checks | §§10.2–10.4, 16.3, 22.2 | §30 Phases 3, 5; §35 #1–#5, #18–#23, #34, #35, #44, #45 |
| **INV-02** | Reservation safety | Every reserved portion has one active case. `RESERVED ≤ Physical`. Matching supplier claim may share that commitment under §13.4. | Reserve, release, corrections, dispatch and completion | Overlap or adjustment reducing protected inventory | Release or amend case allocation with authorisation and independently reconcile linked claim holds | §§10.4, 12.2, 12.5, 13.4, 22.2 | §30 Phases 3, 5; §35 #10, #18, #19, #29, #46 |
| **INV-03** | Inter-branch custody | Per dispatch `dispatched = received + source returns + open transit + confirmed loss`. Destination receipt carries original portions. | Dispatch, receipt, return direction, discrepancy and confirmed loss | Duplicate receipt, cancellation after dispatch, claiming in-transit units or recording loss as disposal | Track pending quantities within transit until verified receipt, source return or confirmed loss | §§10.3A, 12.8, 13.4 | §30 Phases 5, 6; §35 #4, #5, #20–#22, #39, #40, #45 |
| **INV-04** | Supplier-return custody | Per dispatch `dispatched = supplier received + branch returns + transit + pending discrepancy + confirmed loss`. Inter-bucket moves use the same portions. | Dispatch, rejection, discrepancy, receipt, branch return and loss confirmation | Replayed or duplicated settlement, unsupported loss, omission of unresolved quantities | Record zero-delta rejection when custody is known, hold discrepancy separately, then resolve with evidenced movements | §§10.3A, 16.3, 19.4 | §30 Phases 5, 7; §35 #34, #35, #41–#43, #48, #50 |
| **INV-05** | Quantity-aware sale eligibility | `Saleable_Quantity` sums only exact portions satisfying all §16.5 predicates. | Stock movements, condition changes, claims, reservations and expiry correction | Sale of ineligible or held portion even if other quantities are available | Reassess exact portions and require authorised evidence for clearing flags or releasing commitments | §§13.4, 16.1–16.5, 18.3, 27 | §30 Phase 4 and Cross-Cutting; §35 #16, #17, #20, #21, #32, #35, #46, #50 |
| **INV-06** | Supplier claim allocation | New allocations select a subset of distinct entitled portions under §13.4. Two simultaneous claims have disjoint held portions. Each claim and physical commitment must match on the exact portion and supplier return. | Preparation, dispatch, transfer receipt, reductions, loss, rejection, amendment, dispute, approval, branch return | Overlap, incompatible workflow, no eligible lineage, consumed or retired right | Apply per-portion close-out, document release or reuse and retain original dispute/amendment history | §§10.3A, 10.4, 12.8, 13.2–13.4, 19.4 | §30 Phases 3, 5, 6; §35 #22, #25, #35, #36, #41, #44–#46, #49 |
| **INV-07** | Financial recovery and write-off | `Applied + Cash Settled ≤ effective approved amount`. Compensating adjustments cannot exceed the specific original write-off or the confirmed recovery event, with matching organisation, claim, batch and attributable quantity. | Credit application, cash, forward adjustments, credit note voiding and write-off | Over-allocation, voiding with nonzero recovery totals, cross-lineage recovery | Finance appends explicit amendments or compensating records and preserves immutable history | §§13.2, 13.4, 21.2–21.3 | §30 Phase 6; §35 #11, #12, #26–#28, #38, #43, #49 |
| **INV-08** | Replay and snapshot provenance | Retry never reapplies movements. Automatic freshness clearance requires verified registered source evidence, in-scope freshness and a current preview. | Upload, preview, confirmation, key changes and retry | Invalid provenance, stale/future snapshot, stale preview or duplicate semantic adjustment | Regenerate stale preview, reject future timestamp, or use Administrator+ per-batch manual reconciliation for stale/unverified snapshots | §§14.1, 22.2, 22.9–22.11 | §30 Phase 3; §35 #6–#9, #23, #24, #37, #47, #51 |
| **INV-09** | **Tenant Isolation & Per-Action Permissions** | `P_effective(a, b) = P_organisation(a) ∩ P_branch(a, b)` with explicit `DENY` precedence; strict `organization_id` RLS isolation | All API requests, queries, approvals, claims, reports | Missing org/branch assignment, cross-org query, self-approval, Procurement updating claim outcomes | Admin+ branch assignment or role update; immediate revocation on membership deactivation | §§6, 7, 24.1–24.2, 29.2 | §30 Phases 2, 5, 6, 7; §35 #13–#15, #30, #40 |
| **INV-10** | Organisation-owned exposure and batch lifecycle | Owned quantity counts branch physical and three off-branch balances once. Exposure uses documented cost per portion. Batch is `ACTIVE` iff any attributable balance is positive; `ZERO_BALANCE` iff all are zero. | Dispatch, discrepancy, loss, adjustments, supplier acceptance and branch receipts | Dropped or doubled custody, premature zero balance, guessed cost | Reconcile movements per portion, flag unknown cost, recompute projections with the fixed §9.3 basis | §§9.3, 10.3A, 15.1, 16.4, 18.2, 22.2, 31.2 | §30 Phases 3, 4, 7; §35 #23, #34, #35, #39, #41–#43, #48, #50 |
| **INV-11** | Supplier-return case completion | For any case with dispatch, completion requires zero open supplier custody per dispatch, no remaining reservation and an evidence-backed outcome for every scoped portion. Claim status is independent. | Dispatch, rejection, discrepancy, receipt, return, confirmed loss, completion | Completion or cancellation while custody is open; marking supplier receipt at dispatch | Resolve each dispatch through §19.4 and then release undispatched reservations and record final outcome | §§12.4–12.5, 13.4, 19.4, 31.3 | §30 Phases 5, 6; §35 #2, #29, #34, #35, #41–#43, #48, #50 |

---

*End of PRD v0.9*
