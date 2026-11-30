# System Architecture

## 1. Document Control

| Item | Record |
| --- | --- |
| Document | System Architecture |
| Version | 0.1 |
| Status | **Approved** |
| Date | 1 December 2026 |
| Requirements baseline | [PRD v0.9, approved 1 December 2026](./PRD.md) |
| Scope | Phase 0 technical design for the approved MVP and controlled pilot |
| Audience | Product and independent architecture reviewers, implementation engineers, security reviewers and operators |
| Approval authority | Project owner approval following independent architecture review, 1 December 2026 |
| Change history | v0.1, 1 December 2026. Initial technical design and repository assessment. Approved after independent review. |

This document is the approved technical architecture baseline. Implementation and pilot readiness require separate verification and approval. The approved PRD governs domain rules. Schema, API contracts, implementation plans and rollout approvals follow their own review gates.

**Baseline checked.** The working PRD is marked Approved, has 36 numbered sections, 51 verification scenarios and 11 invariants. Its requirements match the final v0.9 revision delivered for review. The approved PRD is present as an untracked working-tree file.

### Repository baseline and migration findings

Inspected `main` at `d24e6f2b6be53fedf80736f8d85837cefa16d8f7`. The starting worktree had a modified README, archived legacy documentation and untracked `AGENTS.md` and `docs/PRD.md`. The lockfile resolves Next.js 16.0.10, React 19.2.1, TypeScript 5.9.3, Tailwind CSS 4.1.18, Zod 4.2.1 and Supabase JS 2.108.2. npm uses a v3 lockfile and `legacy-peer-deps=true`. TypeScript is strict. `@supabase/ssr`, the proposed SSR adapter, is absent from the lockfile. Next.js headers and local scripts are present. No versioned Supabase migration directory, CI workflow or hosting configuration was found. A hosting asset alone supplies no evidence of a deployment.

| Evidence | Current behaviour and risk | Target and migration requirement | Evidence before retirement or release |
| --- | --- | --- | --- |
| [App providers](../src/components/providers/app-providers.tsx), [Supabase provider](../src/components/providers/auth-provider.tsx), [legacy provider](../src/components/providers/production-auth-provider.tsx), [JWT service](../src/lib/auth.ts), [demo auth](../src/lib/demo-auth.ts), [legacy sign-in](../src/app/api/auth/signin/route.ts) | The mounted browser provider uses Supabase Auth. The legacy provider and auth routes use a separate demo JWT identity. A localStorage demo path also exists. Browser user metadata supplies role and organisation hints. These identities and hints have different trust semantics. | Move operational identity and sessions to Supabase Auth, build database-backed membership authority, then retire the custom tokens, demo identity stores and legacy auth endpoints. Treat metadata as display-only. | Inventory callers are moved or disconnected. Valid Supabase sessions work. Demo tokens, forged metadata and stale memberships fail through both application and data boundaries. |
| [Proxy](../src/proxy.ts), [login](../src/app/%28marketing%29/login/page.tsx), [test page](../src/app/test/page.tsx) | Proxy checks presence of the legacy cookie for dashboard/admin in production and skips that check in development. The Supabase OAuth helper redirects to the dashboard. The tree has no server-side OAuth callback and no dashboard or admin App Router pages. Redirects therefore do not prove supported session continuity. | Replace proxy responsibility with supported SSR refresh, enforce identity at protected entry points, and verify destination routes. Approve OAuth separately, with a server-side code exchange if enabled. | Missing, altered and expired sessions are exercised with production-like configuration. An enabled OAuth flow returns to a real authorised route. No legacy cookie is accepted. |
| [Supabase client](../src/lib/supabase.ts), [config validator](../src/lib/config-validator.ts), [Next.js configuration](../next.config.ts) | Browser client permits placeholder configuration. Existing headers include permissive script directives and connections for legacy AI services. This provides neither reliable deployment validation nor the intended CSP. | Fail closed for protected paths with missing required settings, remove placeholder fallbacks, and review CSP against actual approved Auth, Storage and optional Realtime origins. | Misconfiguration tests fail clearly. A deployed browser smoke test covers normal Auth and Storage traffic with approved origins and no secret in client output. |
| [JWT service](../src/lib/auth.ts), [demo booking](../src/app/api/book-demo/route.ts) | Source contains embedded demo passwords and a fallback for `JWT_SECRET`, and demo booking has literal fallbacks for `GMAIL_USER` and `GMAIL_PASS`. Assume exposed credentials need revocation or rotation. | Rotate or revoke affected credentials, then remove fallbacks in an authorised phase. Keep demo marketing and email outside operational workflows. | Rotation is confirmed, deployment fails closed for missing server settings, and secret scanning verifies the replacement uses deployment configuration. |
| [Inventory route](../src/app/api/inventory/route.ts), [admin route](../src/app/api/admin/route.ts), [rescue route](../src/app/api/rescue-actions/route.ts), [stock requests](../src/app/api/stock-requests/route.ts), [forecasting route](../src/app/api/demand-forecasting/route.ts), [mock data](../src/lib/db.ts), [legacy types](../src/types/db.ts) | Operational handlers use the mock data abstraction, including server-process data and browser persistence in some paths. The inventory route uses legacy identity. The admin handler lists mock users and reports mock inventory without a request-level membership check. | Disconnect mock operational handlers before exposure. Build Postgres-backed operations with RLS, exact lineage, scope checks and transaction boundaries. Keep synthetic fixtures isolated. | Tests deny direct and cross-tenant access, show persistence after process restart, and prove writes and audit commit together. Verify no operational route imports the mock. |
| [Demo SQL](../supabase-setup-demo.sql), [demo booking](../src/app/api/book-demo/route.ts), [README](../README.md), [sample upload UI](../src/components/data/excel-upload.tsx), [demo parser](../src/lib/dataset-processor.ts) | The SQL setup covers demo requests. Booking uses Supabase and SMTP. The existing upload UI invokes a demo processor that substitutes values for missing inputs. README still lists the PRD as planned and separates implemented demo functionality from target capabilities. Auth and demo booking do not establish operational inventory persistence or a PRD-compliant parser. | Use validated server-side CSV/XLSX intake and versioned operational migrations in their phases. Keep any preserved marketing store separate from tenant data. Reconcile onboarding claims after cutover. | Import tests show rejects, preserved source values and ledger-backed writes. Review public claims against verified capabilities before pilot. |

**Phase sequencing.** Phase 1 establishes engineering controls and removes or isolates accessible legacy paths. Phase 2 establishes identity, memberships, RLS and migration verification. Phase 3 establishes inventory, ledger and import. Phase 4 introduces reproducible risk. Phase 5 introduces cases and physical resolution with the ledger and permissions already in place. Phase 6 adds claims and finance without changing physical custody semantics. Phase 7 builds reporting and operational readiness. Each gate requires explicit approval. No mock stock or browser demo identity becomes pilot data or a production account.

## 2. Architecture Objectives and Principles

| Principle | Technical consequence |
| --- | --- |
| Correct, conserved custody | Every quantity-changing command acts on exact portions and writes the immutable movement and current projections in one database transaction. |
| Isolation and explicit authority | A verified subject is resolved to current scoped permissions. Server checks and database policy use the same action semantics and deny by default. |
| Reproducible decisions | Risk and eligibility functions evaluate explicit inputs and rule versions. Assessments retain the inputs used, including missing evidence and data quality. |
| Human authorisation | Options are advisory. Named users approve, execute, record receipt or loss and confirm financial events under separation of duties. |
| Durable provenance | Import approval binds to original bytes and a live baseline. Evidence and audit remain attributable through correction and replay. |
| Predictable recovery | Commands have stable identities and deterministic conflict outcomes. Compensating events preserve records and allow projections to be reconciled. |
| Maintainability | Use one deployment and typed module boundaries. Place cross-module updates in explicit application commands, with database enforcement for invariant-sensitive transitions. Introduce infrastructure only against measured needs. |

## 3. System Context and Boundaries

The platform complements pharmacy ERP, POS and billing systems. It accepts stock records and supporting evidence, evaluates risk, coordinates approved inventory actions and records the result. Core users are organisation owners and administrators, branch managers, pharmacists or inventory staff, Procurement, Finance, and viewers or auditors. Suppliers and carriers provide documentary evidence to authorised users. They have no assumed platform access or integration.

Inputs include CSV/XLSX inventory files, validated consumption evidence where available, supplier terms, dispatch and receipt evidence, and Finance records. Outputs include scoped inventories, risk snapshots, decision and custody histories, in-app notices and authorised reports or exports. Patient data, clinical decisions, automated payments, open redistribution, and ERP/POS replacement are outside scope. Live source connectors and external notification integrations require separate approval.

```mermaid
flowchart LR
  ERP["Existing ERP or POS"] -->|User obtains CSV or XLSX| Staff["Authorised pharmacy staff"]
  Supplier["Supplier or carrier"] -->|Dispatch and receipt evidence| Staff
  Staff -->|HTTPS and tenant-scoped requests| App["Next.js application"]
  Review["Managers, Finance and auditors"] -->|HTTPS and scoped decisions| App
  App -->|Verified identity and authorised data requests| Supa["Supabase project"]
  App -->|Scoped views, notices and exports| Review
```

The browser, imported files, source identifiers and attachment contents cross an untrusted boundary. Each organisation is a tenant. Branch permission narrows access inside it, including reports and evidence. Organisation context selected in the UI is a routing hint. The server and database independently resolve actual ownership.

## 4. High-Level System Architecture

```mermaid
flowchart TB
  Browser["Browser and presentation"] -->|HTTPS| Entry["Next.js request entry points"]
  Browser -.->|Optional private invalidation channel| RT["Supabase Realtime"]
  Entry --> Session["Request-local session adapter"]
  Session --> Auth["Supabase Auth"]
  Entry --> App["Application services"]
  App --> Policy["Effective permission resolver"]
  App --> Domain["Domain services"]
  App --> Data["Scoped data access and command adapters"]
  Policy --> Data
  Data -->|User session context| PG["PostgreSQL with constraints and RLS"]
  Data --> Store["Private Supabase Storage"]
  PG -.->|Committed scoped updates| RT
```

- Presentation collects input, displays eligible operations and handles pending, denied and stale responses. Request handlers and server-rendered data entry points establish identity and validate input.
- The session adapter uses Supabase Auth. The permission resolver reads current membership and verifies relationship scope. Typed application services own orchestration, purpose-specific permission checks and command selection.
- Pure domain services own deterministic calculations, state planning and interpretation of evidence. Persistence adapters execute scoped reads and atomic commands. PostgreSQL owns committed invariants, movement and financial history, RLS and current projections.
- Storage holds private files with separate access checks. Realtime is optional after scoped in-app notifications work from durable records. Background work starts in existing request paths or a bounded Supabase-hosted scheduled job if approved. It shares command contracts and idempotency with interactive flows.

## 5. Modular Monolith Design

Application modules expose queries and commands. Each module owns writes to its concepts. A coordinator can invoke multiple owners in one database transaction for a recognised operation. UI and transport layers depend on application interfaces. Domain functions consume explicit values and have no dependencies on handlers, persistence or notifications. Read dependencies below follow the direction of the arrows. Shared immutable IDs, scope, validation and transaction context are contracts, with business decisions staying in their owning modules.

| Module | Owns and writes | Reads and main operations | Authority, output and invariant |
| --- | --- | --- | --- |
| Identity and authentication | Session adapter and identity-to-profile linkage through Supabase Auth and verified subject | Sign in, restore, refresh, sign out, recover and confirm identity | Auth authority verifies subject. Membership module determines tenant access. |
| Organisation and membership | Organisation settings, profiles and organisation membership decisions | Identity reference, organisation setup, role changes, suspension and ownership actions | Authorised Owner/Admin according to action. Audit changes, preserve immediate revocation and sole-owner safeguards. |
| Branch and access | Branch setup, branch membership and explicit restrictions | Organisation membership, branch assignment, deactivation and effective-scope resolution | Organisation/branch administration permission. Emit scope changes, honour denial precedence. |
| Inventory | Product and branch batch metadata, condition evidence and configuration-backed interpretations | Branch and ledger projections, batch lookup, metadata corrections and condition updates | Scoped read/write actions. Audit restrictions, preserve original label values and historical identity. |
| Imports | Private upload job, mapping, preview, row results and application outcome | Inventory identities, scope and live movements/holds. Stage, validate, preview and confirm through ledger | Import permission and applicable Administrator+ review. Emit outcomes and preserve replay and reservation protections. |
| Movement and quantity ledger | Immutable origins, portion lineage, movements and balance projections | Branch/batch references, workflow and hold prerequisites passed through command context. Reserve, release, transfer, return, adjust, dispose or record confirmed loss | Scoped, evidence-backed commands. Enforce conservation, single custody and exact non-overlap. |
| Inventory intelligence | Immutable risk and option assessments and current report pointers | Scoped inventory, ledger, consumption and verified supplier evidence. Assess risk and proposed options | Scoped view or assessment permission. Return deterministic explainable results without authorising execution. |
| Resolution | Cases, tasks, approval and operational outcomes | Risk and eligibility evidence, inventory and ledger. Open, submit, decide, execute, record outcomes | Distinct approver, effective case/task permissions, correct threshold and case state. Emits case transitions and evidence references. |
| Supplier return and claims | Supplier terms, dispatch workflow, claim versions and allocation decisions | Batch and movement lineage, case authority and claim decision history. Assess terms, reconcile dispatch, prepare or update claims | Physical close-out and claim authority checked separately. Ledger commits custody, claim history preserves disjoint allocation and release rules. |
| Financial reconciliation | Credit notes, applied credit, cash, write-off, reversal and recovery allocations | Effective claim approval, exact quantity/financial lineage and evidence. Confirm or reverse financial events | Finance/Admin and separation of duties. Preserve caps and append-only records. No stock mutation. |
| Audit and history | Append-only audit records and restricted review/export view | Transaction event context and controlled records of failures. Query by correlation and scope | Scope-checked auditors and operators. Captures attributable outcomes, preserves history. |
| Notifications and task escalation | Durable notification and delivery state | Committed events, due tasks and current recipient scope. Create, mark read, retry and escalate | Deliver and disclose only in current scope. Failure does not reverse source activity. |
| Reporting and analytics | Authorised reports, derived totals and export state | Scoped queries over committed movement, risk, workflow, finance and audit data | View/export authority. Preserve measurement definitions, quantity scope and missing-data lineage. |

```mermaid
flowchart LR
  Entry["Next.js entry points"] --> Commands["Application commands and queries"]
  Commands --> IAM["Identity, organisation and branch access"]
  Commands --> Modules["Owning domain modules"]
  Commands --> Tx["Transaction coordinator"]
  Modules --> Inputs["Explicit domain inputs"]
  Tx --> Owners["Permitted persistence adapters"]
  Owners --> PG["PostgreSQL and RLS"]
  PG --> Events["Committed history and events"]
  Events --> Reports["Reporting queries"]
  Events --> Notices["Notification delivery"]
```

A risk assessment may read supplier terms via a query interface, and a case may reference the assessment. Neither calls back into the caller. Claim, resolution and ledger consistency is coordinated by the application command and enforced at commit. The ledger does not call Finance or cases to update itself. Notification or reporting failures never call back into the originating mutation.

## 6. Authentication and Session Architecture

- **Identity lifecycle.** Supabase Auth owns sign-up or invitation, identity verification, password sign-in, password recovery and sign-out. Sign-up alone grants no organisation access. New organisation setup and accepted invitations are separate authorised membership operations. The bootstrap command creates a tenant and its initial owner atomically for an eligible verified subject. Invitation acceptance is bound to the verified invitee and existing tenant, consumes the invitation once and appends the membership and audit record in one transaction. Errors for recovery or sign-in should avoid account enumeration and allow safe retries.
- **SSR session lifecycle.** Use request-local Supabase clients and the Next.js cookie adapter from a reviewed `@supabase/ssr` release. Choose and verify the package pair, cookie writing/refresh behaviour and supported API against the installed versions in Phase 2. The documented Next.js pattern refreshes with `getClaims` in Proxy and forwards resulting cookies to both the server render and response. Protected entry points verify identity independently with the supported verified-claims API or a fresh Auth lookup where current account state is required. Cookie presence and `getSession` on their own are insufficient. Protected pages, refresh responses and tenant data must never use shared public caches. [Supabase SSR guide](https://supabase.com/docs/guides/auth/server-side/creating-a-client)
- **OAuth and recovery.** If OAuth is approved, use Supabase's PKCE flow and an allowlisted callback that exchanges the code server-side and redirects only to validated local destinations. Recovery links establish a bounded recovery session through Supabase, validate intent and expiry, permit password reset and return to normal authentication. Rate limits and callback validation apply to both. [Supabase PKCE flow](https://supabase.com/docs/guides/auth/sessions/pkce-flow)
- **Expiry and revocation.** Expired sessions refresh using the provider or return to sign-in. Sign-out clears local state and calls Supabase to end the intended session. A cryptographically valid token may outlive server-side session revocation, so check current membership and account-operation status for each protected request and again in a mutation transaction. Account deactivation gates access immediately in the application and RLS, then uses an explicitly approved Auth administrative path to disable further sign-in or revoke sessions. Membership removal alone affects only its scope. Authentication outages deny operations that require live identity checks. They never activate a demo fallback.
- **Migration.** Establish fail-closed Supabase configuration, supported SSR sessions and protected app shell. Verify bootstrap, recovery and scoped invitation flows. Transfer only independently verified identities if needed. Switch approved callers, drain or invalidate legacy sessions and remove custom JWT routes and demo auth once replacement denial and success tests pass. Do not put user or branch authority in metadata.

```mermaid
sequenceDiagram
  actor U as User
  participant N as Next.js
  participant A as Supabase Auth
  participant P as Membership and RLS
  U->>N: Sign in or return from approved callback
  N->>A: Establish provider session
  A-->>N: Auth session result
  N-->>U: Set session cookies and redirect
  U->>N: Protected request
  N->>A: Verify session and refresh if required
  A-->>N: Verified subject or rejection
  alt Identity verified
    N->>P: Resolve current membership for requested action
    P-->>N: Scoped allow or deny
    N-->>U: Scoped result or access denial
  else Invalid session
    N-->>U: Require sign-in
  end
```

## 7. Multi-Tenant Authorisation and RLS

For branch-scoped action `a` at branch `b`, apply PRD §7.5 exactly:

```text
P_effective(a, b) = P_organisation(a) ∩ P_branch(a, b)
```

An explicit user/branch or user/branch/action `DENY` wins. A suspended, removed or ambiguous organisation membership denies the operation. For Owner and Administrator, absence of a branch record allows eligible actions on active branches unless a restriction narrows them. For Manager, Pharmacist, Procurement, Finance and Viewer, absence of an active branch assignment denies. A branch role can only narrow the organisation role. An organisation-only action still requires active organisation membership and its own permission. Organisation-wide queries on branch data aggregate only the branches and action scopes the actor can access. Changing selected organisation or branch never inherits another membership.

1. **UI.** Show actions from scoped capabilities and refetch after denial or scope change. Cached affordances have no authority.
2. **Server.** Verify provider identity, derive membership from current data, resolve entity relationships and apply per-action checks. Browser IDs select records and are never proof. Unauthorised object reads should avoid revealing cross-tenant existence.
3. **Domain command.** Check exact business roles, state and evidence, including distinct actor IDs for approvals. Inventory adjustment review, disposal approval, claim-preparer/outcome separation, and separate capture/confirmation of credit settlement follow PRD §7.4. Procurement can prepare, submit and acknowledge claims within scope. Finance or authorised Admin records outcomes and financial entries. Viewer and Auditor access is read-only within approved scope.
4. **PostgreSQL.** RLS checks current verified subject, active memberships, organisation and branch linkage, action and relationship rules. Read policies cover rows and export sources. Mutation policies check both existing and proposed scope. Direct writes to protected state are restricted to vetted command entry points (§18). No ordinary user can modify or delete audit, movement or financial event history. Use separate grants for Finance details, audit and user administration. Broad row access must not expose sensitive fields through the Data API or projections. Ownership and cross-record lineage must also be enforced by schema constraints.

For branch transfers, source authorisation and destination confirmation are evaluated independently. A destination actor receives only the scoped dispatch details needed to confirm a receipt. A narrow database command can update both sides by following the authorised, same-organisation handoff and exact linked portions. It confers no general permissions on the other branch. Disabled branches allow historical access within scope and only the existing close-out exceptions in PRD §§9.4, 12.8 and 19.4. Explicit denies still apply. Revocation is rechecked per operation, including exports, attachment links and notification reads. Recheck current access before serving a stored export. Revocation governs subsequent accesses and cannot retract bytes already delivered.

```mermaid
sequenceDiagram
  actor U as User
  participant N as Next.js entry
  participant A as Permission resolver
  participant D as Postgres with RLS
  U->>N: Request action on an organisation or branch record
  N->>N: Verify subject and validate request
  N->>A: Resolve actual record scope and action
  A->>D: Read live membership and relationship facts
  D-->>A: Authorised facts or no access
  alt Effective permission allows action
    A-->>N: Scoped context
    N->>D: Read or execute command with caller context
    D->>D: Recheck action, relationship and membership
    D-->>N: Scoped result or denial
    N-->>U: Result
  else Missing assignment or explicit denial
    N-->>U: Denied with no foreign record details
  end
```

Keep `service_role` outside ordinary web request clients and modules. A privileged exception, if needed for recovery or Auth administration, requires named ownership, narrow capability, isolated credentials, logging and independent approval. RLS is still mandatory for ordinary commands and related records. Test two tenants with identical business batch references, two branches with mixed assignments, one user with different roles across tenants, explicit deny, suspended membership and disabled-branch close-out. Check real authenticated data calls, direct permitted command invocation, exports and private objects. Exercise both reads and mutation attempts against adversarially selected scope. [Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security)

## 8. Domain Architecture and Data Ownership

Logical concepts below express ownership and history. Physical schema design belongs to the next deliverable.

| Concept | Scope, lifecycle and relationships | Authority and history |
| --- | --- | --- |
| User profile | One verified Auth subject, may join multiple organisations | Auth subject is identity authority. Profile display properties can change. Decisions capture actor at event time. |
| Organisation and membership | Tenant root, settings, user relationship, role assignment, suspension and ownership | Current policy facts are authoritative. Preserve change history and attributable decisions. |
| Branch and branch membership | Branch belongs to one tenant. Membership or restrictions narrow an existing organisation membership. Branch can be disabled. | Authoritative scope, with auditable changes and historical references. |
| Product and batch | Tenant catalogue, branch-scoped batch linked to product, evidence, condition and movement lineage | Product and batch facts are authoritative. Preserve source expiry evidence and traceable corrections. |
| Inventory balance | Current physical and off-branch buckets attributable to a branch batch | Derived from committed movements and reservations. Rebuild by replay. |
| Inventory movement and portion | Origin, split, custody change or terminal disposition linked to accountable evidence | Movement and lineage are immutable authority. Current custody is a projection. |
| Import job and row | Tenant and branch upload, source bytes, staged validation, preview, row decisions and applied outcome | Staged preview can be replaced by a new version. Committed result, replay marker, source evidence and decisions are historical authority. |
| Risk assessment and risk snapshot | Branch/product context and batch result at a point in time, with rule and input versions | Derived immutable analytical record. Latest-risk view can be superseded. |
| Resolution option, case and task | Advisory option references risk. Authorised case sets scope and tracks work. Tasks have assignees and status. | Option stays an assessment. Case/task transitions are auditable operational facts and current state is projected. |
| Reservation and approval | Exact portions held for the approved case. Decision references case scope and threshold version. | Live holds are derived from reservation events. Approval record is immutable. |
| Supplier terms | Tenant/supplier-specific conditions, validity and verification evidence read within scope | Documented authoritative terms and their verification history. Unknown terms stay unknown. |
| Supplier-return dispatch and custody | Approved case and branch, exact dispatched portions, custodian/evidence and reconciled movements | Immutable dispatch and movement authority, current custody projection. |
| Supplier claim and allocation | Tenant, supplier, branch batch, exact portions, relevant dispatch and claim versions | Claim, split allocations and history are authoritative. Outstanding value and current holds are projections. |
| Credit, cash, write-off and recovery | Financial events with claim and exact amount/portion lineage. Reversals link to original event. | Immutable settlement evidence and history. Effective balances and rates are derived. |
| Audit event | Scoped record of material action, time, actor, source, reason and references | Append-only authority for accountability. |
| Notification | Recipient and tenant/branch context derived from committed events or due tasks | Derived delivery record with read state and retained source reference. |

## 9. Inventory Quantity Ledger Architecture

Maintain independent expiry, quality restrictions, allocation and disposition. Per branch batch, physical on-hand is `AVAILABLE + RESERVED`. Sale eligibility is the sum of exact `AVAILABLE` portions with valid or near-expiry condition, no restriction, an active branch and no incompatible hold. A portion reserved for a transfer can only be dispatched by that transfer after the approved action recheck. A claim hold may protect a physical portion that is still unreserved. Moving stock out of a branch is distinct from applying a quality restriction.

| Concept | System handling |
| --- | --- |
| Physical change | A ledger movement records precise quantity, current and next custody, branch or dispatch, evidence and portions. |
| Reserve or release | Moves exact portions between branch allocations with zero change to physical total. Release preserves other holds and quality/expiry blocks. |
| Inter-branch `IN_TRANSIT` | Leaves source physical at dispatch. Remains organisation-owned through partial receipt, discrepancy and return transit. Deltas occur only on actual dispatch, verified receipt or confirmed loss. |
| Supplier-return transit and pending discrepancy | Separate balances outside branch physical and sale pools, both still organisation-owned. See §13. |
| Physical dispositions | Supplier acceptance, physical disposal and confirmed loss are terminal factual dispositions. Transfer receipt creates a historical source transfer outcome and current destination custody. Confirmed transit loss is recorded separately from disposal. |
| Claim, settlement and write-off | Linked claim allocations and Finance events. They may change eligibility, holds or financial exposure while leaving physical custody unchanged. |
| Active and historical view | `BRANCH_DEPLETED` means branch physical zero. A branch batch is `ACTIVE` while attributable physical or off-branch custody remains. `ZERO_BALANCE` requires all four custody components to be zero. Linked consolidated views stay active while any linked custody remains. Committed terminal history and open claims remain visible. |

### 9.1 Immutable movement lineage

An immutable origin records initial stock or evidenced new additions. A partial operation addresses disjoint descendants of the original portion. Persist the parent link, quantity, supplier and cost attribution through splits, transfers and corrections. A receiving branch records exact linked portions into its branch batch. A return-to-source or supplier rejection physically returned to branch moves the same portions back. Neither creates an origin. An evidenced correction of an erroneous reduction may restore the original retired portions, provided no duplicate custody exists and no terminal disposition reopens. Block automatic posting when source evidence cannot distinguish eligible portions or reconcile existing commitments.

For each command, verify that exact portions are in the required current state and that the sum of any child quantities matches the affected parent quantity. Confirm that no two active claims hold the same portion and no incompatible physical case, sale, disposal or adjustment consumes it. A claim and matching supplier-return case may share one commitment on those portions. Inter-branch transit, confirmed loss and duplicate claim against receipt-confirmed returned stock cannot create new entitlement. §13 describes the dispatch-specific claim path.

### 9.2 Quantity conservation and reconciliation

- **Branch physical:** Start with initial quantity, add incoming transfers, branch returns and authorised positive adjustments, and deduct physical dispatch, sales where supported, disposal and authorised negative adjustments. Reservations and changes of quality have zero physical delta.
- **Per inter-branch dispatch:** Dispatched quantity equals destination-confirmed receipts plus source-confirmed returns, open transit and confirmed transit loss. A return direction change has zero quantity delta; the quantity remains in transit until receipt or confirmed loss.
- **Per supplier dispatch:** Dispatched quantity equals supplier-accepted receipt, actual return to branch, open supplier transit, open supplier discrepancy and confirmed loss. Use only one current bucket per open portion.
- **Organisation owned:** Add physical on-hand, inter-branch transit, supplier-return transit and pending supplier discrepancy exactly once. Evaluate scope before aggregating. Attribute transit to the dispatching batch until the next recorded movement. Preserve terminal history outside the owned total.

Commit the immutable movement, affected projections, open allocations, command result and audit together. Lock the exact scope and affected portions, recheck invariants under lock, and bind a command identity to its payload and result (§18). If balances disagree, block further mutations for the affected scope until reconciled, replay historic movements, compare projections to evidence and rebuild derived state or append an authorised compensating movement. Preserve original event and non-negativity checks.

```mermaid
sequenceDiagram
  actor M as Authorised transfer actor
  participant C as Transfer command
  participant D as PostgreSQL transaction
  M->>C: Dispatch approved transfer with command identity
  C->>D: Verify scope and lock case, batch and exact portions
  D->>D: Recheck live approval, eligibility and reservations
  alt Valid and first execution
    D->>D: Move reserved portions into inter-branch transit
    D->>D: Check balances and commit movement, audit and result
    D-->>C: Committed dispatch
  else Duplicate or conflict
    D-->>C: Prior result or conflict with no new movement
  end
  C-->>M: Authorised result
```

## 10. Inventory Import Architecture

| Step | Boundary and result |
| --- | --- |
| Upload | Authorise branch, create a scoped job and stage bounded CSV/XLSX bytes privately. Identify original bytes by content hash. Check file size, type and integrity before parsing. A job can resume or fail without writing stock. |
| Parse and validate | Decode safely, map required columns and preserve original values and date precision. Validate scope, units, identity, mode, quantity, duplicates and required fields. No inferred cost, unit, expiry or supplier terms. Unsupported file format or missing required headers blocks the file. Rejected rows and reasons remain visible. |
| Preview | Return accepted candidates, rejects, used mappings and proposed deltas. Capture present/omitted batches, ledger/hold versions and snapshot provenance. A preview only updates job state. Zero and omitted rows remain distinct. |
| Confirm | Reauthenticate and authorise execution, bind the exact approved preview, derive current scope again and compare versions. Commit all confirmed valid rows, movements, projections, committed outcome and audit in one transaction. Intentional row rejection happens before commit. Infrastructure failure rolls back all accepted writes and is recorded outside the aborted transaction. |
| Retry and correct | A retry of the applied job returns the authorised original outcome. A new upload is a distinct job and still obeys duplicate, stale and semantic protections. Fix committed errors through authorised compensating movements, preserving source and job history. Any PRD-permitted full rollback must be expressed as audited compensation and require no later references. |

Separate content hash, job identity, attempt identity, stable row reference, canonical adjustment identity, execution idempotency and successful application state. In `INITIAL`, reject duplicate and in-file conflicting batch identities as specified by PRD §22.6. In `SNAPSHOT`, reconcile physical on-hand only, omit off-branch custody, and never silently zero an omitted batch. In `ADJUSTMENT`, require signed nonzero quantity and a reason. Canonical normalised scope and sorted adjustment rows detect formatting-only duplicates. A deliberate semantic reapply needs a new job, new key, explicit Administrator+ approval and reason. Neither snapshot nor adjustment may reduce protected exact portions or duplicate a portion still accounted for elsewhere.

```mermaid
sequenceDiagram
  actor U as Inventory importer
  participant I as Import service
  participant S as Private Storage
  participant P as PostgreSQL
  U->>I: Create scoped job and upload evidence
  I->>S: Stage and identify immutable original bytes
  I->>P: Record validation results and baseline
  I-->>U: Preview with accepted rows, rejects and provenance
  U->>I: Submit confirmation or authorised override
  I->>P: Lock scope and job, validate current versions
  alt Same committed request
    P-->>I: Original authorised result
  else Current and authorised preview
    P->>P: Commit accepted rows, ledger, audit and job result
    P-->>I: Committed result
  else Stale or blocked
    P-->>I: Conflict without inventory mutation
  end
  I-->>U: Result or reconciliation required
```

### 10.1 Snapshot provenance

Ordinary uploads are `USER_DECLARED`. Track capture time, upload time, job creation, preview baseline and movement times distinctly. Require a timezone-aware capture time. Future timestamps beyond the configured default five-minute tolerance are rejected for both provenance states. A newer movement than the claimed capture time blocks a stale snapshot by default. Changes after preview, including membership, new or omitted batches, reservation/claim version changes and changed verification evidence, prevent blind confirmation. The product rule for stale preview is enforced with database scope-version protection so newly inserted records cannot escape the check.

For stale or unverified snapshots, Administrator+ reviews a Stale-Conflict Reconciliation Report. Include the snapshot/live baseline, proposed deltas and complete scoped movement history for unverified timestamps. For verified stale input, list all newer movements. Bind the reason, explicit choice per batch and evidence to the exact preview, scope and provenance. Where a change affects that review, require a new report or preview. Override never bypasses future rejection, authorisation or protected quantity rules.

Signed-source verification is conditional. An approved issuer is registered within a tenant and scope after independent verification of its control and key fingerprint. The server verifies a detached Ed25519 signature over the exact versioned manifest bytes with a registered public key, validates the manifest fields and validity, checks organisation, branch and snapshot scope, and compares the SHA-256 digest of original file bytes. Check registry status and key windows at preview and confirmation. Reject export ID reuse with changed payload or scope. Rotation keeps fingerprint history and supports documented overlap. Revocation or verification failure downgrades uncommitted jobs to `USER_DECLARED` and blocks automatic clearance. Audit verified and claimed identities, key fingerprint on success, digests, result, reason, versions, scope, evaluation time and evidence reference. Only verified, fresh, in-scope source metadata with a current preview can clear the stale check automatically. Source verification capability was not found in the repository.

## 11. Inventory Intelligence and Risk Engine

The application service reads a consistent committed snapshot of product/branch batches, exact saleable and reserved portions, restrictions, documented cost, effective supplier terms, consumption history, business date and configuration. The engine receives these as explicit inputs and returns a versioned explanation. Reassessment writes a new snapshot and never rewrites the previous evidence. Mark input changes by comparing recorded versions and treat stale outputs as provisional. Execution rechecks live safety regardless of the previous result.

- Preserve label expiry precision and resolve calendar dates in the organisation timezone. Expiry starts after the interpreted label date. If month/year policy is missing, preserve the source and hold expiry-dependent decisions as specified in PRD §17.3.
- Apply PRD §11.3 category precedence from expired and near expiry through approaching, slow moving, return-window watch and healthy. Use the recorded threshold configuration within PRD bounds. Slow movement requires qualifying consumption evidence.
- For each product in a branch, use at least 30 calendar days of validated consumption before estimating velocity. Daily demand is consumed units divided by calendar days. Report stockouts, returns and other distortions with reduced confidence. No industry-average substitution.
- For sequential FEFO, sort eligible batches by interpreted expiry, then creation time and batch identity. Let `Q_i` be saleable quantity. Set `D_i` to daily demand times the inclusive selling horizon in days. Set `P_i` to the sum of allocations already absorbed by earlier batches. The allocation is `A_i = min(Q_i, max(0, D_i − P_i))` and Natural-Sale At-Risk is `max(0, Q_i − A_i)`. If velocity is unavailable, label the full saleable quantity as the conservative fallback.
- Report Pending-Resolution as physical `RESERVED`, and Expired Unresolved as expired unreserved `AVAILABLE`. These pools and natural-sale risk do not overlap. Off-branch custody and restricted on-hand remain visible in exposure/context. Costs use documented per-portion purchase cost, with missing cost separately identified.
- Keep detection, eligibility evidence, recommendations, approval, execution and outcome in separate records. An unknown eligibility rule needs human review. Store the exact ordered inputs, configuration, rule version, assumptions, gaps and output so the computation can be replayed.

```mermaid
sequenceDiagram
  actor M as Branch user
  participant A as Risk application service
  participant P as Scoped PostgreSQL queries
  participant R as Deterministic risk engine
  M->>A: Assess a branch product
  A->>P: Read authorised consistent inputs and versions
  P-->>A: Ledger, conditions, terms and consumption
  A->>R: Evaluate expiry, FEFO and category rules
  R-->>A: Results, uncertainty and evidence
  A->>P: Append assessment snapshot with input and rule versions
  A-->>M: Explain result and show advisory options
```

## 12. Resolution Workflow Architecture

Visibility and risk feed eligibility and suggested options. An authorised human opens a case for specific portions. The PRD defines reservations for approved cases. Previewing quantities in a draft is selection only. Submit the case with proposed quantity, option, action basis and evidence. Approval validates the action-specific monetary basis, inclusive threshold and applicable minimum role. Missing cost requires Administrator approval. The opener never approves their own case. Use the threshold captured at submission and audit decisions and evidence. A commitment can be placed with approval in the same transaction when the approved workflow expects reservation at that point.

```mermaid
sequenceDiagram
  actor M as Case opener
  actor A as Distinct approver
  actor E as Execution actor
  participant S as Resolution service
  participant D as Ledger and approvals
  M->>S: Submit scoped case and proposed action
  A->>S: Approve or reject using evidence and threshold
  S->>D: Verify actors and commit approval decision
  E->>S: Reserve approved portions and begin execution
  S->>D: Protect exact portions and recheck live eligibility
  E->>S: Record partial execution or final evidence
  S->>D: Commit movements and case outcome when eligible
```

Use `DRAFT`, `PENDING_APPROVAL`, `APPROVED`, `REJECTED`, `IN_PROGRESS`, `COMPLETED` and `CANCELLED` as in PRD §12.4. Only rejected cases reopen to draft under the documented controls. Completed and cancelled cases are terminal. Tasks and their reassignment or escalation do not approve work. Multiple cases may coexist if reservations are disjoint. On cancellation or completion release unused reservations under applicable custody and claim rules. Post-dispatch supplier work must follow the close-out path. Completion records actual affected quantities, remainder, actor and authorisation, supporting evidence and linked financial reference where applicable.

Expiry, recall, quality, membership or branch changes force live re-evaluation before further execution. Close-out records factual custody events for stock already dispatched. Failed, rejected or partial transfers preserve outstanding transit until received, recovered or confirmed lost. Cases, reservations, physical terminal facts and claim states are related records with independent meanings.

## 13. Supplier-Return and Claim Architecture

Verify supplier terms, scope, eligibility and case approval before reserving and dispatching. Record the physical handover and the exact portions in a distinct dispatch. Record movement evidence independently from supplier financial decisions.

| Event | Ledger and workflow effect |
| --- | --- |
| `SUPPLIER_RETURN_DISPATCH` | Move exact authorised `RESERVED` portions to `SUPPLIER_RETURN_IN_TRANSIT`. The case stays `IN_PROGRESS`. |
| Supplier rejects with known custodian | Record rejection and custodian with zero quantity delta. Known held stock stays in transit, and stock already pending remains pending until resolved. |
| `SUPPLIER_RETURN_DISCREPANCY` | Move the affected portion from return transit to `SUPPLIER_RETURN_PENDING_DISCREPANCY`. A reported shortage or unresolved condition adds investigation evidence. Subsequent investigation updates have zero additional quantity delta. |
| `SUPPLIER_RETURN_RECEIPT_CONFIRMED` | Move from the applicable open supplier bucket to terminal `RETURNED` on documented supplier custody acceptance. A delivery scan, rejection or claim approval alone cannot establish that acceptance. Record damage on accepted stock separately. |
| `SUPPLIER_RETURN_REJECTED_RETURN_TO_BRANCH` | On evidence of actual branch receipt, move the original portions from their open bucket to dispatching branch `AVAILABLE`. Apply inspection and applicable damage/quarantine flags, preserving existing restrictions and expiry. |
| `SUPPLIER_RETURN_LOSS_RECORDED` | Move a pending portion to `LOST_IN_TRANSIT` after authorised investigation confirms unrecovered loss. The linked write-off decision is separate. |

Resolve partial quantities independently. Accepted damaged stock is recorded as received. Damage reported without receipt may require pending investigation. Known damaged rejected stock can remain in transit when custody is confirmed and no investigation is needed. A return after the supplier's terminal acceptance goes to authorised exception reconciliation, preserving the original dispatch and consumed entitlement. Once dispatch has occurred, cancellation is blocked. Completion requires zero open supplier custody per dispatch, recorded results on each scoped portion and release of residual reservations. `RETURNED_TO_SUPPLIER` requires supplier acceptance for all case units. Use `RETURN_REJECTED_AND_RECOVERED` for full recovery of rejected dispatched stock, `RETURN_TRANSIT_LOSS_CONFIRMED` for all dispatched stock confirmed lost, and `PARTIALLY_RESOLVED` for other mixed final outcomes under §19.4 of the PRD. Claim approval or settlement neither closes custody nor delays a completed physical close-out.

**Claim allocation lifecycle.** Check verified supplier terms and eligible immutable portions from `CLAIM_PREPARED`. Record exact allocation units, branch/organisation, supplier, claim version and dispatch/movement references when present. An eligible first claim may target qualifying supplier-return transit, pending or accepted portions for that specific dispatch. Inter-branch transit cannot be allocated to a new claim. Lock affected portions and allocations, reject overlap and conflicting activity, and commit claim updates and audit together. Closing or disputing a claim never moves stock. Apply the PRD §13.4 rules per portion:

- Rejection, abandonment or removal before dispatch releases applicable unapproved and unrecovered allocations. Independently reconcile a matching case reservation.
- After dispatch, preserve holds and association for unresolved off-branch portions. Accepted and already claimed portions remain consumed for any new claim even if the original claim is denied. A confirmed loss is retired from new entitlement. Use the same claim for an eligible dispute or amendment.
- Actual branch return preserves lineage. Release for a new eligible claim only when the prior portion is finally rejected, abandoned or formally removed with zero effective approval and zero net confirmed recovery. Apply inspection, current commitments and terms. If it needs redispatch, obtain a new approved return commitment.
- Partial approval records exact approved and unapproved portions and amounts. Disputed portions stay held. Amendments retain allocation history and stable IDs for retained portions. Released or additional portions must pass current eligibility and non-overlap before allocation. Finance reconciles approval and previously confirmed recovery before any affected hold is released.

```mermaid
sequenceDiagram
  actor E as Authorised branch actor
  participant R as Supplier-return command
  participant L as Ledger transaction
  E->>R: Confirm handover of reserved portions
  R->>L: Dispatch to supplier-return transit
  E->>R: Record supplier acceptance for part and report shortage
  R->>L: Settle accepted part and move shortage to pending
  L-->>R: Outstanding pending custody prevents completion
  E->>R: Provide branch receipt or confirmed loss evidence
  R->>L: Reconcile exact pending portions and audit outcome
  L-->>R: All custody settled and unused reservations released
  R-->>E: Case can complete independently of claim
```

## 14. Financial Reconciliation Architecture

Keep proposed recovery, submitted amount, approved amount, issued note, credit application, cash receipt, confirmed recovery and write-off distinct. Procurement submits and records acknowledgement where authorised. Finance/Admin records supplier outcome and Finance records later events within granted scope, subject to distinct confirmation of settlement. An issued note has no recovered value until applied or cash-settled. Protect original evidence and make reversals and amendments new events.

- **Valuation.** Use documented batch-level purchase cost on each portion, including after a transfer receipt joins an existing batch. Preserve the source and cost attribution. Missing cost stays null and is excluded from known-cost monetary totals, with missing quantities disclosed. A cost-based write-off cannot be booked until the cost is evidenced. Never use selling price or an alternate valuation rule.
- **Money.** Use exact decimal arithmetic under the project's single-currency MVP rule. Validate currency and quantity before operations. Specify scale, rounding boundaries and currency handling in schema/Finance review. No implicit currency conversion or binary floating-point arithmetic in postings.
- **Credit and cash.** Each credit application references a specific note. Cash is either against a specific note or direct to the claim. A note's effective applications plus cash cannot exceed face value. Effective claim recovery cannot exceed the approved amount unless explicitly changed by the PRD-authorised amendment. Under lock, verify caps and duplicate evidence, including a stable command identity. Derive the credit-note status and effective recovery state from valid confirmed totals within the approved claim lifecycle. Preserve supplier decisions, disputes and authorised closure as separate facts. Reverse confirmed events explicitly before voiding a note with recovery. Pending entries do not count.
- **Write-off.** Finance records an explicit event with authorisation, reason, scope, basis and relevant terminal movement/claim where applicable. Derive the eligible amount using documented cost less attributable prior confirmed recovery, with no negative write-off. Approval does not reverse a write-off. Allocate only actual confirmed later recovery to matching organisation, claim, batch and attributable quantity/financial basis, capped on both the original write-off and the recovery event. Preserve original and compensating records. Unallocated confirmed recovery remains claim recovery.
- **Reporting.** The effective claim and separate net recovery values support the PRD's submitted and approved recovery rates. Amendment versions do not inflate counts. Clearly label zero-denominator and missing-data cases. Present financial recovery, physical loss and write-off as separate measures with period, branch scope and method.

```mermaid
sequenceDiagram
  actor P as Procurement
  actor F as Finance recorder
  actor G as Distinct Finance or Admin confirmer
  participant S as Claim and finance services
  participant D as Postgres claim and finance history
  P->>S: Submit claim with exact allocation
  S->>D: Commit claim event and audit
  F->>S: Record supplier decision and issued credit note
  S->>D: Commit approval and note without recovery
  F->>S: Record settlement evidence
  G->>S: Confirm credit application or cash receipt
  S->>D: Lock references, check caps and commit effective recovery
  D-->>S: Updated derived totals
```

## 15. Audit and Event Architecture

A **domain event** records a committed fact and may drive following work. An **audit event** records accountability for a business decision or security-relevant request. A **notification** is a derived message to an authorised recipient. A **projection** is a query model derived from committed sources. One occurrence can produce domain and audit records without conflating their access or retention.

Capture actor/actor type, organisation/branch, action, server UTC timestamp, action outcome, relevant before/after state, reason, evidence reference and command/correlation identifiers. Link affected lineage, dispatch, claim version and financial events where relevant. Record source/provenance for imports and Auth or application events. Maintain append-only audit grants and policies. Commit the allowed business mutation and audit together. Denials and transaction failures require a separately secured audit path because the source transaction may roll back. Minimise failed-event data, avoid foreign object details and correlate with logs. Corrections use new records with references to the superseded action. Database privileges and operational review protect the audit history. This design does not promise cryptographic immutability.

## 16. Notifications and Realtime

Use in-app notices for assignment, approvals/rejections, overdue tasks and escalations, import preview/terminal status, expiry, supplier window and scoped claim/resolution changes. Generate from committed domain events or deterministic due-item evaluation under PRD §23. Recheck recipient membership on generation and retrieval, including Procurement/Finance branch scope. Use a deduplicated event/recipient delivery identity. Treat notification delivery as retryable work separate from operational transactions. Polling or manual refresh reads durable notices and current state.

If measured latency warrants Realtime, subscribe only to an authorised private scope and send minimal invalidation signals. Revalidate data on every fetch. Unsubscribe on tenant changes and sign-out. Require a verified access strategy for revoked memberships during a live subscription before rollout. Do not send sensitive payloads on this channel. If Realtime is unavailable or cannot meet revocation requirements, use normal authenticated reads and scoped polling. Time-driven escalation initially evaluates when authorised views refresh. If timely reminders without active users are required, approve a bounded schedule on Supabase without introducing separate infrastructure. [Supabase Realtime authorisation](https://supabase.com/docs/guides/realtime/authorization)

## 17. API and Application-Service Architecture

Use server-rendered queries, server actions and route handlers as transport adapters over common application services. The future API contract determines exact endpoints and wire shapes. Each entry point verifies identity, validates runtime input, resolves tenant and action scope, calls a typed query or command, and maps the result to a client-safe response with correlation reference. Validate allowlisted operations, quantity, size and version before expensive work. A caller cannot provide a trusted actor, role, approval or tenant scope. UI uses the same service results and duplicates no domain policy.

| Module | Entry and authorisation | Persistence, audit and response |
| --- | --- | --- |
| Identity | Auth forms or approved callback, provider verification and intent validation | Provider owns sessions. Record attributable Auth outcome or correlation. Return signed-in state, generic rejection or recovery prompt. |
| Organisation and membership | Authenticated tenant administration or authorised bootstrap/invitation | Transactional membership/settings command and RLS. Audit role and ownership changes. Return scoped membership or conflict. |
| Branch and access | Scoped administration action or capability query | Apply per-action resolver and RLS. Branch changes audit and commit together. Return scoped action facts only. |
| Inventory | Scoped catalogue and batch query or approved metadata correction | Validate source evidence and references. Audit mutation and return derived stock under RLS. |
| Imports | Job upload, preview or confirm action | Authorise file and scope. Validation stages preview; atomic apply audits the confirmed job and returns immutable outcome or stale/conflict. |
| Quantity ledger | Internal command from an approved operation such as adjustment, transfer or resolution | Validate exact portions, evidence and encompassing permissions. Transaction commits movement, audit and balances and returns authoritative outcome. |
| Inventory intelligence | Scoped evaluation or saved assessment query | Read consistent inputs, append versioned assessment and attribution. Return results and gaps within scope. |
| Resolution | Case, task, approval and execution commands | Check role, state, actor separation and live eligibility. Atomically update approved scope, reservations, movements or outcome when relevant. |
| Supplier return and claims | Dispatch, receipt/discrepancy or claim command with separate action permissions | Commit custody or claim transition and ledger associations as relevant. Audit exact portions and return applicable lifecycle state. |
| Financial reconciliation | Scoped outcome, posting, confirmation or correction command | Verify claim/portion association and actor separation. Atomically apply caps, history and audit. Return derived totals and explicit reason on failure. |
| Audit | Scoped read, export or internal append | Protect immutable grants and action visibility. Keep failure evidence separately. Return redacted, authorised result. |
| Notifications | Inbox query and read-state action, plus internal due/delivery commands | Authorise current recipient and scope, deduplicate delivery and audit security-relevant failures. Return authorised notices. |
| Reporting | Scoped dashboard or export query | Use safe projections and filters under RLS. Bind exports to evaluated scope and record sensitive access. Return methodology and known-data limits. |

Use stable error categories for invalid input, missing authentication, permission denied or scoped resource unavailable, conflicts (including stale preview, replay mismatch and overlap), domain rule rejection, and retryable service failures. Idempotent replay of the same committed request returns the original outcome only after current authorisation. A key with changed payload is a conflict. Do not return provider errors, raw SQL errors, attachment paths or foreign record details. Use private/no-store responses for tenant-sensitive data and cookie refreshes. Mutating browser requests use safe HTTP methods for reads and validate origin on cookie-bearing mutations, with additional CSRF controls where the chosen entry point requires them.

## 18. Data Consistency and Concurrency

**Proposed write boundary.** Send an invariant-sensitive mutation as one named database command under the authenticated Supabase request context. Splitting it into several independent Data API calls would lose atomicity. Keep raw protected state writes unavailable to ordinary callers. Submit a narrow set of action-specific database commands through the scoped data adapter. When a protected command needs write grants beyond the caller's general grants, use a dedicated non-login execution role with only command-required privileges, no table ownership and no RLS bypass. Keep RLS applicable under that role and use the verified request subject for current scoped action checks. Restrict execute grants, fix the function search path and qualify references. Callers can invoke exposed commands directly, so every authorisation and invariant must hold inside the database command, including audit actor attribution and any cross-branch handoff. Ordinary web requests never use a service-role client. Prove this boundary with actual local Supabase grants and JWT contexts before Phase 2 schema approval. [Supabase database functions](https://supabase.com/docs/guides/database/functions) · [Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security)

| Atomic operation | What commits together |
| --- | --- |
| Scope and policy change | Membership or branch decision, resulting policy version and audit. Concurrent mutations recheck applicable policy under the same consistency boundary. |
| Approve, reserve, release or close case | Case state/version, distinct actor check, affected reservation/portion changes, outcome when applicable and audit. |
| Transfer, supplier dispatch/receipt or confirmed loss | Custody changes, exact portions and balances, dispatch references, case/claim links where applicable, audit and replay result. |
| Import confirmation | Valid selected rows, batch identities, movement/quantity, job state, replay record and audit. No partial commit of the confirmed set. |
| Claim allocation or version change | Exact held/consumed/released portions, approved outcome if part of the command, claim version and audit. |
| Financial confirmation, reversal or recovery allocation | Confirmed evidence, capped amount and lineage, derived totals or corresponding projection update, audit and replay result. |

Use pessimistic locking for contended custody, allocations, claims and monetary caps. Lock a stable scope coordinator before records where phantom rows matter, for example branch/product import scope and validation of new or omitted batches. All quantity and hold writers, including narrower commands and transfers, must participate in the relevant scope protection. Establish a consistent lock order across multiple scopes and portions. Proposal for schema review: a branch-scoped write guard first, deterministic branch ordering for cross-branch commands, and refine by product only if broader snapshots can guard all relevant keys and measured contention warrants it. Within the guarded transaction, re-read active membership/restrictions and synchronise their revocation with command authorisation. Retain optimistic versions for case approval, preview and amendments.

Enforce unique semantic identities for movement commands, import job application, accepted batch origin and financial posting evidence at schema design. Use database constraints or locked checks for exclusive active hold/portion splits, cross-tenant references and monetary caps. For transient serialization failures or deadlocks retry the whole command with bounded backoff and the same key, subject to current permission and baseline. Do not retry a domain conflict as if it were transient. Key records bind tenant, action and canonical payload to a committed result. Re-read that result after uncertain network completion. File staging and notice delivery are outside the business transaction and have separate retries. [PostgreSQL transaction isolation](https://www.postgresql.org/docs/current/transaction-iso.html) · [PostgreSQL explicit locking](https://www.postgresql.org/docs/current/explicit-locking.html)

## 19. File Storage and Evidence Architecture

Keep imports, terms evidence, dispatch and receipt evidence, and reconciliation documents in private Supabase Storage. Treat object references as scoped relationships to a job, case, supplier or claim. Enforce both application permission and Storage policies using that relationship. A path, GUID or presented key is insufficient authorisation. Keep staged objects unavailable until validated. Use unguessable versioned object references, verify uploaded bytes against the expected digest before use and prohibit replacement of evidence used in an applied command.

Allowlist formats and check size, magic/structure and declared type. Bound decompressed XLSX size, entries, rows, sheets and CPU to protect request/worker limits. Do not execute formulas, macros or external workbook references. Reject unsafe content or report affected rows. Escape cell content in HTML and prevent formula interpretation in downstream spreadsheet exports. Quarantine suspicious attachments. Review the available malware scanning mechanism and allowed types before pilot. Quarantine and authorised incident deletion for accidentally uploaded patient data follow PRD §25.2, with minimal incident metadata and no patient content in logs.

For sensitive download and immediately revocable access, default to an authorised server fetch or a user-context Storage read with RLS. A signed URL is a bearer capability until expiry, since authorisation was evaluated at issuance. Use approved short-lived signed upload or download grants only when appropriate to the policy. Recheck scope and exact object at issuance, avoid logging URLs and require a revocation-safe access path for restricted evidence. [Supabase Storage access control](https://supabase.com/docs/guides/storage/security/access-control)

Use staged upload plus validated attachment registration. A committed reference must point to verified bytes. If upload succeeds but registration fails, retry idempotently or clean up the unreferenced object after an approved holding period. An unavailable object blocks evidence-dependent commands. Retention, legal holds, audit preservation and incident deletion are governed by approved policies. Record deletion outcomes and retain permitted audit metadata. Backup procedures cover both Postgres records and actual Storage bytes.

## 20. Deployment and Environment Architecture

```mermaid
flowchart LR
  Local["Local Next.js and synthetic fixtures"] --> DevDB["Local or dedicated development Supabase"]
  Dev["Shared development deployment"] --> DevDB
  Review["Reviewed commit and migration set"] --> Gate["Validation and release approval"]
  Gate --> Pilot["Controlled pilot Next.js deployment"]
  Pilot --> PilotDB["Dedicated pilot Supabase project"]
  PilotDB --> Backup["Approved backup and restore process"]
  Gate -.-> Prod["Separate future production deployment"]
  Prod -.-> ProdDB["Separate future production Supabase project"]
```

- **Isolation.** Separate project, application host configuration, secrets, storage and Auth redirect allowlists for development and pilot. A future production environment has its own project and credentials. Development uses synthetic data and can reproduce the RLS model locally. Do not copy live data to development or preview deployments.
- **Configuration.** Validate environment-specific public Supabase URL/project key and server-only settings. Credentials use the approved host secret store. Restrict deploy and migration privileges, use reviewable configuration and fail explicitly on missing values. Privileged operations have separate execution credentials and ownership. Run central secret and browser-bundle checks. This design assigns no new environment variable names.
- **Releases.** Commit schema changes as reviewed, versioned SQL in the appropriate phase. Validate local reset/migration, staged upgrade, role/RLS regression and rollback compatibility before approval. Apply backward-compatible migrations before switching application traffic. Use an application rollback where compatible. Handle committed-data corrections forward and use a rehearsed restore only under an authorised incident plan. Preserve a record of deployments, schema version and operator.
- **Backups and restore.** Before real pilot, approve recovery-point and recovery-time objectives and an off-project, encrypted and access-controlled backup process. Verify restore of database/Auth data as supported, role grants and policies, audit history, Storage bytes and evidence links, along with environment settings separately. Restore to an isolated environment, validate movement/financial reconciliations and RLS, and test credential and session handling before resuming service. Managed database backups are not a backup of object bytes. [Supabase backups](https://supabase.com/docs/guides/platform/backups)
- **Region and free-tier gate.** Verify project and application host regions, data and backup residency, operational access and latency before pilot. Current Free documentation lists possible pausing after inactivity, finite database/storage and egress, Realtime and log quotas, and no included automatic database backups, PITR or uptime SLA. Check actual plan settings and limits again at release. A free development or controlled pilot deployment is acceptable only if reviewed backup/restore, support and availability needs fit. Otherwise resolve the hosting and plan decision before real data. [Supabase regions](https://supabase.com/docs/guides/platform/regions) · [Supabase pricing and limits](https://supabase.com/pricing)

## 21. Observability and Operational Reliability

Use structured server logs with environment, release, action, correlation ID, duration, scoped internal record references where permitted, result category and retry count. Keep tokens, secrets, full attached files, signed links and patient data out of logs. Correlate import job and attempt, dispatch and movement, claim and financial records without copying sensitive evidence into telemetry.

Monitor import lifecycle durations, stale and rejected rows, uncertain commits, duplicate conflicts, lock contention, database capacity and query latency, unresolved custody age, failed notification deliveries, audit write errors and write-off/recovery mismatches. Separate security denials and failed attempts from expected validation errors. Operational dashboards use the same scoped data boundaries as other reports. Deploy probes for application health and dependency degradation, and alert operators to persistent failures or unresolved reconciliation queues. Any scheduled job exposes last attempt/success, backlog and retry results. Approve retention, ownership, access and action thresholds before real pilot. Business audit survives host log expiry.

## 22. Security Architecture and Threat Model

These are proposed controls and verification targets.

| Threat and impact | Prevention | Detection | Recovery or mitigation |
| --- | --- | --- | --- |
| Cross-tenant or cross-branch exposure and broken object access | Live membership resolution and RLS on related records, exports and objects. Apply least privilege and constrained writes. | Paired-tenant tests and audit of denied scoped requests | Remove exposure, revoke access, investigate affected records and correct policy before release. |
| Forged organisation, branch, actor or approval evidence | Resolve relationships server-side from verified identity. Validate grants, versions and distinct actor rules in database commands. | Boundary negative tests and inconsistent scope or action audit | Reject and investigate. Reconcile independently if any unauthorised action committed. |
| Session misuse, expiry or stale membership | Provider verification, safe cookie/refresh settings, no shared authenticated cache and live membership/account gates | Auth failures and revocation tests with an already issued session | Revoke access, expire/clear sessions as appropriate, rotate credentials if exposed. |
| Privileged key exposure | Separate execution paths and credentials, no service role in ordinary web requests or bundles | Secret scanning, configuration and credential-use review | Revoke and rotate key immediately, review accessible data and affected events. |
| Insecure attachment access | Private buckets, relationship-checked RLS and current user downloads by default. Limit signed capability expiry and scope. | Storage policy and revoked-user tests | Isolate evidence or remove exposed grants, audit access and restore safe references. |
| Malicious file, decompression exhaustion or prohibited patient data | Bounded parsing, type inspection, safe staging, no macro execution and quarantine | Validation failures, rejected archives and security/incident reports | Stop processing and contain object. Apply authorised incident deletion or evidence procedure. |
| SQL injection, stored XSS or spreadsheet formula injection | Parameterised data access, allowlisted query shapes, output encoding, safe export cells and compatible CSP | Security tests and rejected inputs | Contain impacted surfaces and update rendering or query controls. Review historical exports and data. |
| CSRF on cookie-authenticated mutations | Validate origin/intent, appropriate SameSite controls and safe callback/redirect handling | Cross-origin negative tests and unexpected origin rejects | Reject mutation, revoke affected sessions when warranted and investigate audit evidence. |
| Replay or duplicate financial action | Canonical payload-bound keys, unique posting references and locked caps | Replay metrics and conflict tests under concurrency | Return committed result where authorised, otherwise reject and reconcile via compensating event. |
| Concurrent allocation or conflicting snapshot | Exact portions, scope/portion locks, preview versions and atomic invariant checks | Concurrency tests and conservation alerts | Stop inconsistent postings, replay movements and reconcile through authorised corrections. |
| Audit manipulation | Append-only privileges, actor attribution and transactional audit for mutations | Denial tests on amend/delete, audit gaps and privileged change reviews | Restrict compromised access, preserve records and restore verified evidence under incident plan. |
| Forged snapshot provenance | Default manual uploads to user-declared. Conditional issuer, signature, digest, scope and key rechecks. | Failed verification logs, digest mismatch and revoked-key tests | Block automatic clearance, invalidate preview as needed and require documented manual reconciliation. |

## 23. Performance and Scaling Strategy

Use PRD §24.7 performance figures as pilot hypotheses and §24.4's 10,000-row reliability expectation as a validation target. No real workload baseline is established. Measure synthetic representative product/branch counts and file shapes, then use approved pilot evidence to adjust. Keep page requests scoped and paginated with a deterministic sort plus tiebreaker. Apply selective indexes after measuring execution plans for membership and branch predicates, batch lookup, movement and dispatch reconciliation, claim history and event retrieval. Test RLS impact with real authenticated roles. Aggregate report queries against explicit scope and report baseline. Add derived read models only after evidence shows a need.

Assess risk by branch/product and recompute affected groups where workflows require it. Retain versioned snapshots to avoid recalculating history. Parse imports in bounded work outside write transactions and cap unsafe file/container expansion. Measure Storage object growth, egress and recovery times. Realtime usage is measured against event value and connection limits. Move parsing, assessments or scheduled delivery into approved Supabase-backed processing only when request or schedule limits measurably prevent a required workflow. Keep final writes atomic with the same authorisation. Evaluate larger architectural changes only after tuning indexes, pagination, command contention and platform capacity against real needs.

## 24. Failure Modes and Recovery

| Failure | User-visible behaviour | Consistency guarantee | Recovery and audit |
| --- | --- | --- | --- |
| Supabase Auth unavailable | Auth-dependent requests show retryable unavailability | No fallback identity or scope bypass | Restore provider access and reauthenticate. Record outage correlation and security denials. |
| PostgreSQL unavailable | No scoped data or write confirmation | No success without durable commit | Retry authorised reads. Resolve uncertain writes by key after recovery and record the incident. |
| Storage unavailable | Upload or evidence-dependent operation waits/fails | No validated reference to missing evidence | Retry stage, check existing digest and record job/evidence failure. |
| Import interrupted | Job shows retryable state or previous committed result | Uncommitted inventory applies no movements | Resume or retry same identity. Record attempts and terminal status. |
| Duplicate import request | Approved prior result or semantic conflict | No replay movement | Review key and canonical evidence. Audit deliberate authorised reapply and reason. |
| Stale preview | Refresh/review required | Current stock and holds are not silently overwritten | Regenerate report, repeat applicable approval and log stale versions and attempt. |
| Unverified snapshot | Automatic clearance blocked | Manual reconciliation or no stock change | Administrator+ reviews and records per-batch decisions. Reject excessive future timestamps outright. |
| Concurrent reservation | Conflict with updated availability if authorised | Exact overlapping portion reserved at most once | Refresh and choose disjoint eligible portions. Audit denied attempt and successful reservation. |
| Failed branch transfer | Discrepancy or return leg remains open | Original custody stays accounted for | Match evidence to linked portions. Confirm receipt, verified return or actual loss. Record each move. |
| Supplier-return discrepancy | Case remains open and unresolved stock visible | Pending stock remains organisation-owned | Record evidence, reconcile exact portions and append confirmed outcomes. |
| Realtime unavailable | Inbox/detail refresh or polling | Business state remains durable | Resume after access recheck. Track subscription failure without sensitive payload. |
| Notification failure | Operational result still succeeds; notice may be delayed | Delivery state is independent | Retry deduplicated delivery, recheck recipient scope, record failure metrics. |
| Financial reconciliation failure | Conflict or retryable error without new confirmed recovery | Prior confirmed entries and caps stay correct | Recheck command result by key, or Finance corrects with an attributable event. Audit rejection or posting. |
| Deployment failure | Release held, rolled back or service restricted | No incompatible writer allowed through | Restore compatible app, apply reviewed forward migration or use incident restore. Record versions and reconcile before reopening. |

## 25. Architecture Decisions and Trade-offs

| Decision | Reason and alternative | Trade-off and consequence | Revisit when |
| --- | --- | --- | --- |
| Next.js modular monolith | One release boundary enables shared policy and transactions. Separate services add network and data coordination. | Requires disciplined module contracts and a tested boundary between server and client. | Measured domain isolation needs exceed modular and database tuning. |
| Supabase backend | Integrated Auth, PostgreSQL and private Storage support the approved direction. Independently hosted components increase operations. | Provider capabilities and plan changes constrain pilot. Keep domain rules portable and operational gates explicit. | Approved requirements exceed regional, resilience or capacity capabilities. |
| PostgreSQL durable authority | Constraints and transactions support custody/finance. In-memory or independent document stores cannot provide the same shared commit. | Hot scopes can contend. Query plans and lock order need verification. | Measured contention remains after indexes, scoped locking and query tuning. |
| Supabase Auth sole identity | One trusted subject and recovery flow. Separate JWT/demo identities split trust. | Supabase outages affect live checks. Membership must still be evaluated independently. | Provider replacement is explicitly approved and can preserve one authority. |
| Server checks plus PostgreSQL RLS | Two enforcement points and direct data-path protection. UI or service checks alone cannot enforce data policy end-to-end. | Policies and grants require adversarial tests and plan review. | Revisit implementation mechanics after measured bottlenecks while preserving mandatory RLS. |
| Server-side domain services with database command guards | Pure rules are reviewable and shared across entry points. Database commands protect live invariants and direct calls. | Some prechecks repeat at the transaction boundary. Shared fixtures must prove agreement. | A demonstrably safer supported command mechanism meets the same checks. |
| Immutable portion lineage | Custody and entitlement remain auditable across split, rejection and reuse. Batch-only quantities cannot prove exclusivity. | More records and reconciliation cost. Model portions rather than serialising every unit. | Representation can be simplified while preserving exact identity, evidence and non-overlap. |
| CSV/XLSX first | Approved onboarding has a lower integration dependency. Live connectors need issuer and integration approval. | Manual review and staged validation cost time. | Product approves a verified source/integration and replay semantics. |
| Selective Realtime | Invalidation can improve notice timeliness. Broad replication raises data-exposure and capacity issues. | Polling remains necessary as fallback. Connection revocation requires verification. | An observable workflow gains enough value and passes revocation and load tests. |
| No early background infrastructure | Bounded synchronous or in-platform processing reduces moving parts. External workers and brokers raise operational scope. | Long-running jobs must be measured and bounded. | Required scheduling or workloads exceed verified request limits. |

## 26. Architecture Traceability Matrix

Future verification refers to PRD §30 and its numbered logical scenarios in §35. These are planned tests.

| PRD requirement or invariant | Architecture section | Design mechanism | Future verification |
| --- | --- | --- | --- |
| **INV-01** Branch physical conservation | §§9, 10, 18 | Exact bucket deltas and replayable projections | Scenarios 1–5, 18–23, 34–35, 44–45, plus transaction failure. |
| **INV-02** Reservation safety | §§9, 12, 18 | Disjoint exact holds and active case relationship | Race 10, protection 18–19, release 29 and 46. |
| **INV-03** Inter-branch custody | §§7, 9, 12, 18 | Atomic disjoint receipt, return or confirmed loss with linked portions | Scenarios 4–5, 20–22, 39–40 and 45. |
| **INV-04** Supplier-return custody | §§9, 13, 18 | Separate transit and pending, dispatch-specific reconciliation | Scenarios 34–35, 41–43, 48 and 50. |
| **INV-05** Quantity-aware sale eligibility | §§9, 11–12 | Per-portion allocation, condition, active branch and hold predicates | Scenarios 16–17, 20–21, 32, 35, 46 and 50. |
| **INV-06** Supplier claim allocation | §§9, 13–14, 18 | Immutable origins, exact held/consumed portions and versioned releases | Scenarios 22, 25, 35–36, 41, 44–46 and 49. |
| **INV-07** Financial recovery and write-off | §§13–15, 18 | Confirmed events, dual caps and attributable reversals | Scenarios 11–12, 26–28, 38, 43 and 49. |
| **INV-08** Replay and snapshot provenance | §§10, 18–19, 22 | Payload-bound replay, scope guards, issuer recheck and manual override | Scenarios 6–9, 23–24, 37, 47 and 51. |
| **INV-09** Tenant isolation and per-action permissions | §§6–8, 17–19, 22 | Verified Auth identity, live action intersection and RLS | Scenarios 13–15, 30 and 40. Test direct data, command and Storage access. |
| **INV-10** Organisation-owned exposure and batch lifecycle | §§9, 11, 13–14 | Four custody components counted once, exact documented cost | Scenarios 23, 34–35, 39, 41–43, 48 and 50. |
| **INV-11** Supplier-return case completion | §§12–13, 18 | Completion guard on every open dispatch portion and outstanding reservation | Scenarios 2, 29, 34–35, 41–43, 48 and 50. |
| PRD §§24.1, 30 Phase 2 · Single identity and server protection | §§1, 4, 6–7 | Supabase Auth SSR and verified subject per request | Valid/invalid session, refresh, recovery, disable, revoke and no legacy fallback. |
| PRD §§11.4, 17–18 · Reproducible risk | §§9, 11, 23 | Versioned consistent inputs, deterministic FEFO and missing-data capture | Replay worked FEFO examples and business-date/quality cases. |
| PRD §§7.4, 12 and 20 · Human approval | §§7, 12, 17–18 | Distinct actor, threshold snapshot and live execution checks | Self-approval denial, exact-threshold and missing-cost tests and concurrent approvers. |
| PRD §§14, 24.6 · Audit integrity | §§15, 18, 21–22 | Atomic append, separate failure evidence and immutable grants | Inject audit failure, prove no business commit and deny direct history edits. |

## 27. Open Technical Decisions and Dependencies

These items need explicit decisions by the named gate. The design above provides proposed defaults where indicated.

| Technical decision | Affected areas and consequence of delay | Latest gate and proposed default |
| --- | --- | --- |
| Compatible `@supabase/ssr` version, cookie behaviour, recovery method and whether OAuth is enabled | Auth cutover, account recovery and deployment redirect allowlists remain unverified. | Phase 2. Verify the installed supported package pair and provider flow in a test project. Keep optional OAuth disabled until approved and verified. |
| Database command privilege and scope-lock design | Determines direct-call safety, RLS preservation, concurrent grants/allocations and import phantom protection. | Before schema approval in Phase 2. Prove §18's limited execution role with direct-call and RLS tests, and validate scope ordering in Phase 3. |
| Branch and Finance action catalogue and disabled-branch mechanics | Some PRD rules span multiple roles or stages. Approval/outcome, read scope and authorised close-out need explicit action tests. | Phase 2. Use authoritative §§7.4–7.5, narrow unresolved capabilities and settle the final draft matrix before schema approval. |
| Parser library, staged validation and resource bounds | Demo cleaning is unsuitable. Unsafe or oversized files otherwise risk incorrect imports or service disruption. | Phase 3. Choose library and bounds against requirements, synthetic hostile inputs and supported runtime. |
| Quantity portion representation and supported reconciliation for exceptions | Untraceable splits, prior terminal receipt and source transfer distinctions could invalidate allocations. | Schema review for Phases 3–6. Use stable traceable portions and block unresolved evidence for authorised review. |
| Monetary scale, rounding and confirmation evidence | Affects valuation, cap enforcement, reports and immutable reversal. | Before Phase 6 schema is approved. Use exact decimal arithmetic, explicit single currency and Finance-reviewed test examples. |
| Timing and delivery of due events and optional Realtime | Meeting escalation without active users could require scheduling. Channel policy caching can delay revocation. | Before Phase 5 notification release. Use durable in-app reads by default, only add in-platform scheduling or Realtime after proving the requirement and access behaviour. |
| Signed-export issuer onboarding and verifier | No automatic freshness clearance for manual input. Approved issuers and trustworthy registration are dependencies. | Before enabling conditional verification. Keep Administrator+ reconciliation for MVP. |
| Evidence malware handling, retention and legal hold | Affects which attachments can be accepted and whether expired files can be disposed of. | Policy before Phase 2, tested enforcement before real evidence/pilot. Keep unsupported evidence types blocked. |
| Hosting, region, capacity, backup scope and recovery objectives | Real pilot data cannot proceed without suitability and restoration evidence. | Before pilot. Use synthetic development first and rehearse database plus Storage restore. Recheck plan limits and availability in the selected region. |

**Product and policy dependencies from PRD §32**

- Customer-segment priority, branding and commercial model remain discovery or pilot decisions.
- Month/year expiry policy remains a Phase 3 prerequisite for expiry-dependent use of that precision. Apply the PRD's hold until a policy is configured.
- Retention/deletion, audit retention and emergency owner access require decisions before Phase 2. Preserve append-only business history within authorised policy.
- Country-specific rules and supplier terms verification need evidence and approval before relevant Phase 5 actions. Mark eligibility unknown while evidence is missing.
- Advanced demand estimation, external integration priorities, threshold calibration and pilot targets remain governed by the PRD and phase review. No architecture assumption grants a new product capability.

**Baseline interpretation to review.** PRD §7.3 lists Procurement as eligible to import, while §6.6 bars direct inventory modification. Preserve separation by routing import through its own scoped workflow and review final prepare/confirm rights in the Phase 2 permission matrix. §7.5 allows implicit Owner/Admin scope on active branches and separately allows scoped disabled-branch close-out. Review explicit close-out authorisation and tests in Phase 2 before the exception is enabled. The architecture reserves stock only for approved cases as required by PRD §§10.3–10.4, even though the task's generic lifecycle summary listed reservation before approval.

## 28. Implementation Readiness and Architecture Review Checklist

- [ ] Requirements baseline and all PRD invariants traced. Independently confirm terminology and state transitions, including branch depletion, pending discrepancy and receipt-gated completion.
- [ ] Supabase Auth is the sole identity authority. Approve cutover gates, SSR compatibility, recovery and legacy retirement tests.
- [ ] Review action intersection, explicit denial, scoped disabled-branch exceptions, actor separation, Storage and RLS enforcement. Include direct data and command negative tests.
- [ ] Verify that exact-portion movements, reservations, claim allocation, custody closure and finance caps share the intended atomic and replay boundaries.
- [ ] Verify import fail-safe behaviour, private file handling, freshness adjudication and compensation. Confirm risk reproducibility from versioned inputs.
- [ ] Verify audit scope, immutable records, failure observability and useful notification fallback.
- [ ] Review deployment, free-tier limits, region, recovery objectives, backup/restore and incident controls before real data.
- [ ] Resolve or bound the dependencies in §27 at their named gates. Review and approve the schema before migrations or implementation begin.

**Review disposition:** Approved on 1 December 2026 following independent review. Schema, implementation and pilot gates remain open.
