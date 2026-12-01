# AGENTS.md — Master Instructions for AI Coding Agents

> **Scope**: This document is the primary operating instruction file for all AI coding agents (including Google Antigravity, OpenAI Codex, and other development assistants) working on this repository.  
> **Rule of Precedence**: Read this file and the relevant project documentation before inspecting, planning, or modifying any part of the repository.

---

## 1. Existing Project Context & Repository Inspection

Before planning or making any change, every agent must inspect the repository's **actual current state** rather than relying on memory, outdated documentation, or previous snapshots.

### 1.1 Mandatory Pre-Work Inspection
Before proposing or executing work, inspect:
- Repository root, current Git branch, and working-tree status (`git status`).
- Existing `README.md` and `docs/` files.
- `package.json`, `package-lock.json`, and `.npmrc`.
- Next.js App Router structure under `src/app/`.
- Existing authentication providers, server helpers, and middleware/proxy files.
- Supabase client configuration and SQL setup/migration files.
- Existing API routes under `src/app/api/`.
- Database abstractions and seed/mock data (`src/lib/db.ts`, `src/types/db.ts`).
- Existing UI components (`src/components/`) and domain libraries (`src/lib/`).
- Environment-variable references (`process.env.*` names only—never print values).
- Existing test, lint, and TypeScript configuration files.

### 1.2 Verified Historical Audit Baseline
The repository was audited at commit `d24e6f2b6be53fedf80736f8d85837cefa16d8f7` (branch `main`). That audit established the following baseline findings, which must be re-verified against the current tree before acting on them:
1. **Framework**: Next.js App Router (`next` `16.0.10`), React (`19.2.1`), TypeScript (`^5.9.3`), Tailwind CSS (`^4`).
2. **Package Manager**: `npm` with `package-lock.json` and `.npmrc` (`legacy-peer-deps=true`).
3. **Database Client**: `@supabase/supabase-js` (`^2.108.2`) is installed; `src/lib/supabase.ts` falls back to placeholder URL/key strings when env vars are absent.
4. **Split Authentication**: The mounted `AuthProvider` (`src/components/providers/auth-provider.tsx`) uses Supabase Auth and reads `user_metadata.role`, while a separate custom JWT implementation (`src/lib/auth.ts`, `/api/auth/*`, `ProductionAuthProvider`) authenticates against hardcoded `DEMO_USERS` with plaintext passwords and a fallback `JWT_SECRET` literal, and `src/lib/demo-auth.ts` uses `localStorage`.
5. **In-Memory Mock Database**: Operational API routes (`/api/inventory`, `/api/rescue-actions`, `/api/stock-requests`, `/api/demand-forecasting`, `/api/admin`) query `src/lib/db.ts` (an in-memory mock store), not Supabase Postgres. `/api/chat` returns hardcoded keyword-matched replies.
6. **Limited Schema**: Only `supabase-setup-demo.sql` (`public.demo_requests` for `/api/book-demo`) exists; there are no production migrations for core inventory, batches, organisations, or audit tables.
7. **Unmounted Operational UI & Missing Routes**: Operational components exist in `src/components/` (`dashboard/`, `inventory/`, `rescue/`, `billing/`, `quarantine/`, `pos/`, `patients/`, `operations/`, `advanced/`), while `src/proxy.ts` and `login/page.tsx` reference `/dashboard` and `/admin` routes that do not exist in `src/app/`.
8. **Simulated Marketing Claims**: Marketing pages (`src/app/(marketing)/page.tsx`, `outcomes/page.tsx`, etc.) contain simulated financial metrics and testimonials.
9. **Hardcoded Fallback Credentials**: `src/app/api/book-demo/route.ts` contains a hardcoded fallback `GMAIL_USER` and `GMAIL_PASS` credential, and `src/lib/auth.ts` contains hardcoded demo passwords and a fallback JWT secret.
10. **Naming & State**: `Viala` is not a finalised commercial brand name, and the repository is undergoing controlled, phased redevelopment.

> **Security Rule**: Never display, log, or reproduce any environment variable values, passwords, API keys, tokens, or Supabase secrets in documentation, code, or terminal output.

---

## 2. Project Identity and Naming Rules

- **`Viala` is a temporary working repository name only.**
- The final product name, logo, brand identity, domain, and commercial positioning have **not** been decided.
- **Agents must**:
  - Never treat `Viala` as the confirmed final commercial product name.
  - Not rename the repository, packages, or application without explicit user approval.
  - Not invent a new brand name, company identity, slogan, customer base, or brand story.
  - Use neutral terminology such as **"the platform"**, **"the application"**, **"the product"**, or **"the repository"** in new documentation and specifications.
  - Retain existing references to `Viala` only when describing the repository's history or existing code accurately.

---

## 3. Product Context

The project is exploring a **medicine-inventory intelligence and resolution-workflow platform** for retail pharmacies, hospital pharmacies, and multi-location healthcare organisations.

### 3.1 Central Product Hypothesis
The platform should help authorised pharmacy teams identify inventory at risk, understand eligible resolution options, coordinate approved actions, track execution progress, and reconcile actual operational and financial outcomes—going beyond simple expiry alerts.

### 3.2 Proposed Product Workflow
1. Import or receive inventory information.
2. Validate and standardise the imported data.
3. Identify potentially at-risk medicine batches.
4. Explain clearly why a batch has been flagged.
5. Calculate relevant inventory exposure using available, documented assumptions.
6. Evaluate possible resolution pathways against documented rules and constraints.
7. Create a structured resolution case.
8. Assign authorised users and operational tasks.
9. Obtain necessary human approvals.
10. Track the selected action through execution.
11. Record the actual outcome.
12. Reconcile submitted claims, approved claims, and settled credits separately.
13. Preserve a complete, auditable history.

### 3.3 Evidence Discipline
- This product concept is **not yet commercially validated**.
- Agents must **never** present hypotheses, proposed features, or unimplemented workflows as completed product capabilities.
- Agents must **never** invent customer validation, customer counts, partnerships, revenue, savings, recovery rates, regulatory certifications, or commercial traction.

---

## 4. Product Positioning and Scope Guardrails

During the initial MVP, the platform is intended to **complement** existing pharmacy ERP, billing, and POS systems—**not replace them**.

### 4.1 Intended MVP Capabilities (Proposed — Subject to PRD & Phase Approval)
- Organisation and user management.
- Role and permission management.
- Multiple pharmacy locations / branches.
- Medicine product records and batch-level inventory records.
- Expiry-date tracking.
- Inventory data import via CSV and XLSX with validation and error reporting.
- Inventory risk identification and slow-moving inventory identification (where sufficient sales data exists).
- Value-at-risk calculations with transparent, documented assumptions.
- Risk explanation and traceability.
- Resolution cases, task assignment, and approval workflows.
- Supplier terms and eligibility records.
- Supplier return or credit-claim tracking (where contractually and legally permitted).
- Internal stock-transfer workflows (where permitted).
- Outcome reconciliation and audit logs.
- Basic operational and management analytics.

### 4.2 Explicitly Excluded from the Initial MVP
Agents must **not** independently design or implement:
- A replacement pharmacy billing or POS system.
- Prescription management.
- Clinical decision support or clinical medicine substitution.
- Patient diagnosis or treatment recommendations.
- Patient-facing notifications.
- An open medicine marketplace or donation/NGO marketplace.
- Uncontrolled external medicine redistribution or emergency medicine delivery.
- Autonomous supplier negotiation or autonomous financial transactions.
- AI-led regulated decisions.
- Automatic medicine price changes or automatic flash-sale discounts.
- Unapproved external integrations.
- Advanced machine learning before reliable historical data is available.

Any change to these exclusions requires explicit product approval in `docs/PRD.md`.

---

## 5. Medicine Safety and Regulatory Guardrails

This section is a **mandatory, high-priority product constraint**.

### 5.1 Stock State Distinctions
Agents and data models must strictly distinguish between:
- Available stock
- Near-expiry stock
- Expired stock
- Quarantined stock
- Damaged stock
- Recalled stock
- Stock awaiting inspection
- Stock eligible for an approved operational action

### 5.2 Non-Negotiable Safety Rules
1. **Expired medicine must never be treated as saleable inventory.**
2. Near-expiry medicine must not automatically be considered eligible for sale, return, transfer, or donation.
3. Supplier return eligibility depends on documented supplier terms and applicable conditions.
4. Internal transfers require appropriate operational authorisation and applicable eligibility checks.
5. Donation eligibility must never be assumed.
6. Quarantine or physical segregation is **not** the same as final disposal.
7. Final disposal must follow applicable requirements and authorised procedures.
8. A system recommendation is **not** an executed action.
9. A submitted supplier claim is **not** an approved claim.
10. An approved supplier claim is **not** a settled credit.
11. A transfer record is **not** proof of revenue.
12. The system must **not** invent regulatory permissions.

The platform must never encourage users to sell expired medicines or bypass applicable medicine-handling requirements. Where legal, regulatory, clinical, or operational eligibility is uncertain, the application must require **human review** rather than making an unsupported automated decision. Regulatory requirements must be verified from authoritative, current sources during compliance review—never invented by an agent.

---

## 6. Core Engineering Principles

### 6.1 Repository-First Development
Before making changes:
- Inspect the repository, read relevant documentation, and check Git branch/status.
- Inspect related components, callers, tests, and dependencies.
- Understand existing patterns and potential side effects, and state the intended scope clearly.
- Never assume the repository matches an older documentation snapshot.

### 6.2 Evidence-Based Implementation
Agents must **never** invent API routes, environment variables, database tables/columns, type definitions, dependency versions, npm scripts, authentication mechanisms, business rules, or integrations. If a required detail is missing, identify the gap and request clarification or propose an explicitly labelled decision for approval.

### 6.3 Incremental Changes
- Work on one approved task at a time; avoid unrelated refactoring.
- Keep changes small, reviewable, and reversible.
- Preserve useful existing code and never overwrite user modifications.
- Avoid unnecessary dependencies or premature abstractions.
- Do not implement future phases ahead of approval.

### 6.4 Separation of Concerns
Maintain clean boundaries between:
- UI components (`src/components/`) and App Router pages/layouts (`src/app/`)
- API endpoints (`src/app/api/`)
- Authentication and authorisation
- Domain logic (pure business rules)
- Data access and database schema/migrations
- Input validation
- External integrations, background processing, and audit/observability

Business rules must not be scattered inside React components or API route handlers.

### 6.5 Type Safety and Validation
- Preserve TypeScript `strict: true`; avoid `any`.
- Use explicit domain types and validate all external inputs, CSV/XLSX imports, and API request/response contracts at runtime using the project's approved validation library (verifying installed version and API first).
- Never trust browser-supplied organisation IDs, user roles, or permissions.

---

## 7. Authentication, Authorisation and Multi-Tenancy

The target architecture uses **one authentication authority: Supabase Auth**, implemented during the database and authentication phase.

### 7.1 Authentication Rules
- Do not create competing authentication systems or a second custom JWT architecture.
- Do not authenticate users against hardcoded demo credentials or use predictable secret fallbacks.
- Do not silently substitute placeholder Supabase configuration.
- Verify user identity on the server for all protected operations using the supported Supabase SSR approach (verified against official docs and installed packages).
- Treat client-side auth state as insufficient proof for server-side authorisation.

### 7.2 Authorisation Rules
Authentication and authorisation are separate. A signed-in user must not automatically gain access to any organisation or pharmacy location. The system must support database-backed:
- Organisation membership
- User roles
- Location or branch assignments
- Permissions and account status
- Administrative privileges

Exact roles and permission matrices must be defined in `docs/PRD.md` and `docs/SCHEMA.md`—never invented or hardcoded prematurely.

### 7.3 Multi-Tenant Isolation
- Every organisation-owned record must be scoped to its organisation (and location/branch where applicable).
- Enforce isolation at **both** the server boundary and the database layer via **Supabase Row Level Security (RLS)**.
- Never rely on frontend visibility checks, trust browser-submitted `organisation_id` values, or bypass RLS to make a feature work.
- Test cross-organisation access denial and cross-location restriction within an organisation.
- Never expose `service_role` or privileged keys to browser code.

---

## 8. Database and Data Integrity Rules

The platform is expected to use **Supabase PostgreSQL** as its primary database, subject to final architecture approval.

- Use version-controlled SQL migrations; never modify schemas via undocumented manual edits, and never edit an already-applied migration (always create a new migration).
- Enforce key invariants with database constraints, preserve referential integrity, and wrap multi-step state changes in transactions.
- Handle concurrent updates safely and index based on verified query patterns.
- Avoid storing derived values without an explicit consistency strategy.
- Record important state transitions and preserve immutable audit history for sensitive actions.
- Never use the legacy in-memory mock (`src/lib/db.ts`) as the source of truth for real operational functionality.
- Use **synthetic test data only**; never introduce real patient data without separate approval and privacy review.

---

## 9. Security and Secrets Management

Agents must **never**:
- Print secrets in terminal output or include passwords/tokens in source code.
- Commit `.env` or `.env.local` or expose `service_role` keys in client bundles.
- Log authentication tokens, include credentials in screenshots, or copy production/confidential data into prompts or test fixtures.
- Disable security checks or weaken RLS policies without explicit security review.

Use environment variables for all credentials. `.env.example` may contain variable **names** and safe explanatory placeholders only, clearly distinguishing public (`NEXT_PUBLIC_*`) configuration from server-only secrets.

If a hardcoded or exposed credential is discovered:
1. Do not reproduce its value.
2. Identify the affected file and variable name.
3. Recommend immediate revocation/rotation.
4. Remove the insecure fallback only within an approved task.
5. Verify the replacement is not committed.

---

## 10. API and Application Design Rules

API routes must:
1. Validate incoming requests at runtime.
2. Authenticate protected requests on the server.
3. Authorise the requested operation against verified membership/permissions.
4. Apply organisation and location scope.
5. Handle errors consistently without leaking internal stack traces or secrets.
6. Return predictable, typed response structures.

Delegate business rules to domain services and database queries to data-access modules. UI components should present state and collect input—not enforce critical business rules. Do not create API endpoints without a corresponding approved product requirement.

---

## 11. AI and Machine Learning Guardrails

AI capabilities may be introduced **only after** core workflows and data foundations are reliable, and **only** in a separately approved phase.

- AI must never replace database constraints, deterministic business rules, supplier contract validation, regulatory checks, user permissions, or human approval.
- Every AI-generated output must be grounded in actual system data, explainable, explicit about uncertainty, traceable to supporting inputs, and subject to human review.
- Never invent inventory values, supplier terms, savings, expiry dates, or eligibility results.
- Do not introduce ML forecasting models before a validated dataset and measurable problem require them.

---

## 12. Frontend and User Experience Principles

Build a practical, trustworthy operational tool for pharmacy teams and managers:
- **Priorities**: Clear information hierarchy, readable typography, consistent spacing, accessible controls, responsive layouts, explicit loading/empty/success/error states, clear distinction between alerts and confirmed actions, and traceable operational history.
- **Avoid**: Generic dashboard templates, decorative charts without real data, fake activity, simulated financial outcomes presented as real, non-functional buttons, placeholder data presented as live data, and excessive animations.
- Do not swap the UI framework or design system without inspecting the repository and obtaining approval.

---

## 13. Testing and Verification

Before running or modifying tests, inspect the actual scripts in `package.json` and test configs—never assume commands exist.

For relevant changes, verify:
- Unit and domain/business-rule tests
- Input validation and error handling
- Authentication, authorisation, organisation isolation, and location-level access restrictions
- Database constraints and integration behaviour
- Type checking, linting, and production build

Database changes must include tests proving cross-organisation access is denied. **Never report a check as passing unless you actually ran it after the final change and observed it pass.** If a check cannot run (e.g., missing `node_modules`, env vars, or network), report the exact limitation.

A task is complete only when:
1. Approved scope is implemented.
2. Acceptance criteria are verified.
3. Relevant checks have been executed.
4. Documentation is updated.
5. Known limitations are reported.

---

## 14. Git and Change Management

- Never reset the working tree, delete user files, overwrite uncommitted work, or force-push.
- Never commit, push, deploy, run destructive database commands, or perform broad automated refactoring without explicit approval.
- Inspect `git status` before and after every task, and report the exact files created, modified, or deleted.

---

## 15. Development Phase Boundaries

Redevelopment proceeds in controlled phases:
- **Phase 0**: Read-only repository audit and foundation documentation *(current phase)*
- **Phase 1**: Clean engineering foundation and application shell
- **Phase 2**: Database architecture, migrations, authentication, and authorisation
- **Phase 3**: Core inventory and batch management
- **Phase 4**: Inventory intelligence and risk identification
- **Phase 5**: Resolution cases, tasks, and approval workflows
- **Phase 6**: Supplier terms, claims, and outcome reconciliation
- **Phase 7**: Analytics, reporting, and operational refinement
- **Phase 8**: External integrations and carefully scoped advanced capabilities

An agent must **not** begin a later phase simply because an earlier task finished. Each phase requires **explicit user approval** and verified completion against `docs/TASKS.md`.

---

## 16. Mandatory AI-Agent Operating Protocol

Before every substantial task, the agent must present:
- **A. Understanding**: What is requested, which product requirement it addresses, and which phase it belongs to.
- **B. Repository Inspection**: Files inspected, relevant existing code, and any conflicts or missing dependencies.
- **C. Proposed Changes**: Exact files to create/modify, expected implementation, risks/dependencies, and acceptance criteria.
- **D. Approval**: Obtain explicit approval before executing broad changes, security/auth/database work, regulatory/financial logic, destructive operations, or new product decisions.
- **E. Execution**: Perform only the approved task.
- **F. Verification**: Run relevant checks and report actual observed outputs.
- **G. Completion Report**: Summary, exact files changed, decisions made, tests executed, verification results, known limitations, and remaining work.

---

## 17. Documentation as the Source of Project Decisions

The project documentation and foundation system consists of:

**Approved Design Baselines:**
- `docs/PRD.md` — **PRD v0.9 (Approved)** (product requirements, user flows, and out-of-scope rules)
- `docs/ARCHITECTURE.md` — **Architecture v0.1 (Approved)** (system design, folder responsibilities, and data flow)

**Design Specification Pending Independent Review:**
- `docs/SCHEMA.md` — **Schema v0.9 (Approved Design Baseline, subject to `§§35–35.1` implementation gates)** (database tables, constraints, and command contracts — specification only, not yet migrated)

**Supporting Foundation Documents (Existing):**
- `AGENTS.md` (this file — universal rules & commands for AI coding agents)
- `.aiignore` (blocks AI agents from reading secrets, logs, or large binaries)
- `.gitignore` (blocks Git from committing secrets and build artifacts)
- `.env.example` (template of verified environment variable names and safe placeholders)
- `README.md` (human & AI onboarding, overview, setup, and run commands)
- `docs/STACK.md` (verified library versions, coding style, and forbidden patterns)
- `docs/TASKS.md` (sequenced, testable Phase 1–8 implementation roadmap)
- `docs/REPOSITORY_AUDIT.md` (standalone historical source-code audit at commit `d24e6f2b6be53fedf80736f8d85837cefa16d8f7`)
- `docs/AI_WORKFLOW.md` (concise practical workflow guide for AI agents)

**Future Implementation Artifacts (Not Yet Created):**
- `.github/workflows/ci.yml` (automated test/lint checks — Phase 1)
- `supabase/migrations/` (version-controlled SQL migrations — Phase 2+)

Read relevant documents before implementing. If documents conflict:
1. Identify the conflicting statements, files, and sections.
2. Explain the practical impact.
3. Do not silently pick one interpretation—request approval for the decision.
4. Update the affected documents once approved.

Keep specifications in their dedicated documents rather than duplicating them inside `AGENTS.md`.

---

## 18. Final Instruction

This repository is being redeveloped deliberately. The goal is not to generate code quickly, but to build a reliable, secure, maintainable, and commercially meaningful platform through verified requirements, controlled implementation, and measurable outcomes.

When uncertain:
- **Inspect** before assuming.
- **Ask** before deciding.
- **Validate** before implementing.
- **Test** before claiming success.
- **Document** before moving to the next phase.
