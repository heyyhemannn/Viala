# Medicine-Inventory Intelligence & Resolution-Workflow Platform (`Viala` — Temporary Working Name)

> **Project Status**: **Phase 0 — Repository Audit & Foundation Documentation** (Controlled Redevelopment).
>
> **Important Notice**: `Viala` is a temporary working repository name only. The platform is undergoing controlled redevelopment and is **not production-ready**. Proposed capabilities described in this document are under design and validation unless explicitly marked as **Implemented** below.

---

## Table of Contents

1. [Project Title & Status](#1-project-title--status)
2. [Project Identity & Naming Disclaimer](#2-project-identity--naming-disclaimer)
3. [Project Overview](#3-project-overview)
4. [Problem Statement](#4-problem-statement)
5. [Proposed Solution](#5-proposed-solution)
6. [Core Product Philosophy](#6-core-product-philosophy)
7. [Intended Customers](#7-intended-customers)
8. [Intended Users & Roles](#8-intended-users--roles)
9. [Organisation & Branch Model](#9-organisation--branch-model)
10. [Core Product Workflows](#10-core-product-workflows)
11. [Product Scope (Proposed Initial MVP)](#11-product-scope-proposed-initial-mvp)
12. [Out-of-Scope Functionality](#12-out-of-scope-functionality)
13. [Technology Overview](#13-technology-overview)
14. [Backend & Database Decision (Supabase)](#14-backend--database-decision-supabase)
15. [High-Level Architecture](#15-high-level-architecture)
16. [Multi-Tenant Data Isolation](#16-multi-tenant-data-isolation)
17. [Security Principles](#17-security-principles)
18. [Medicine Safety Principles](#18-medicine-safety-principles)
19. [Repository Structure](#19-repository-structure)
20. [Local Development Setup](#20-local-development-setup)
21. [Environment Configuration](#21-environment-configuration)
22. [Development & Deployment Environments](#22-development--deployment-environments)
23. [Testing Strategy](#23-testing-strategy)
24. [Development Roadmap](#24-development-roadmap)
25. [Pilot Validation](#25-pilot-validation)
26. [Success Metrics](#26-success-metrics)
27. [Documentation Index](#27-documentation-index)
28. [Decision Governance](#28-decision-governance)
29. [Official Technical References](#29-official-technical-references)
30. [Current Implementation Status & Limitations](#30-current-implementation-status--limitations)

---

## 1. Project Title & Status

This repository houses the codebase for an evolving **medicine-inventory intelligence and resolution-workflow platform**, currently in **Phase 0 (Repository Audit & Foundation Documentation)**.

| Attribute | Current State / Approved Direction |
| :--- | :--- |
| **Working Repository Name** | `Viala` (temporary) |
| **Current Milestone** | Phase 0 — Read-only audit & foundation docs |
| **Application Base** | Existing Next.js App Router repository (subject to Phase 1 verification) |
| **Approved Backend** | Supabase (PostgreSQL, Supabase Auth, Storage, Realtime, RLS) |
| **Architectural Style** | Modular monolith |
| **Positioning** | Complements existing pharmacy ERP/POS systems (does not replace them) |
| **Production Readiness** | **Not production-ready** |

---

## 2. Project Identity & Naming Disclaimer

- **`Viala` is a temporary working repository name only.**
- The final commercial product name, logo, domain, tagline, and brand identity have **not been decided**.
- References to `Viala` in this document refer strictly to the existing repository history or legacy code. All product specifications use neutral terminology (*"the platform"*, *"the application"*, *"the repository"*).
- Do not rename the repository or packages without explicit approval.

---

## 3. Project Overview

The platform is designed to help pharmacies, hospital pharmacies, and multi-location healthcare organisations identify inventory risks, evaluate eligible operational options, coordinate human-approved resolution workflows, and reconcile actual operational and financial outcomes.

Rather than stopping at simple expiry alerts, the platform aims to guide teams through the full lifecycle:

```text
Inventory Visibility → Risk Identification → Eligibility Assessment → Decision → Approval → Execution Tracking → Outcome Reconciliation
```

This workflow is a **product hypothesis and architectural direction under validation**—not a claim that all stages are currently implemented or commercially proven.

---

## 4. Problem Statement

Pharmacies and multi-branch healthcare networks face recurring operational challenges around aging and at-risk stock:

### 4.1 Inventory Visibility
- Batch and expiry records are often fragmented across local POS/ERP systems and spreadsheets.
- Different branches maintain separate inventory views with inconsistent medicine names, batch identifiers, or date formats.
- Teams lack a consolidated, traceable view of at-risk stock across locations.

### 4.2 Expiry & Slow-Moving Inventory
- Batches may approach expiry before expected consumption or sale, or move more slowly than anticipated.
- Capital remains tied up in stock that requires timely operational attention, while manual shelf checks are error-prone and time-consuming.

### 4.3 Resolution Coordination
- Flagging an expiring batch does not establish which action is legally, contractually, or operationally permitted.
- Supplier return windows differ by vendor; internal branch transfers require eligibility checks and authorisation; expired or damaged stock requires quarantine and compliant disposal.
- Staff often coordinate these steps across disconnected phone calls, messages, and ad-hoc spreadsheets.

### 4.4 Outcome Visibility
- A recommended or even approved action may never be executed.
- A submitted supplier claim may be rejected, or an approved credit note may remain unsettled.
- Management often lacks an auditable record connecting the initial risk alert to the final inventory and financial outcome.

---

## 5. Proposed Solution

The platform is intended to address these gaps through a structured, auditable 10-step workflow (**Proposed**):

1. **Inventory Ingestion**: Import inventory via CSV and XLSX, capturing product identifiers, medicine names, batch numbers, expiry dates, quantities, location references, and purchase-cost data (when available), while preserving import metadata.
2. **Data Normalisation**: Standardise imported records and explicitly surface missing fields, duplicates, invalid dates, unrecognised locations, and conflicting quantities without silently accepting bad data.
3. **Risk Identification**: Evaluate batches using transparent, documented rules across expiry proximity, stock quantity, inventory value, consumption velocity (where sufficient sales data exists), and documented supplier return windows.
4. **Risk Explanation**: Attach clear traceability to every assessment—which batch was evaluated, which rules ran, which inputs were present or missing, and when it was generated.
5. **Resolution Assessment**: Evaluate candidate pathways (supplier return/credit claim, internal transfer, other approved operational actions, quarantine, or authorised disposal) against documented terms, policies, and regulations.
6. **Resolution Case Management**: Create a traceable case linking the organisation, location, product, batch, risk assessment, proposed action, owner, approval requirements, status, and evidence.
7. **Task & Approval Workflow**: Enable authorised users to assign tasks, approve or reject proposed actions with recorded reasons, and track deadlines.
8. **Execution Tracking**: Track execution states (e.g., claim submitted, transfer completed, stock quarantined, disposal completed) separately from recommendations and approvals.
9. **Outcome Reconciliation**: Record actual results—submitted claim amount vs. supplier-approved amount vs. settled credit, transferred quantities, write-offs, and final disposition. **Submitted claims are never treated as settled money.**
10. **Operational Analytics**: Report on at-risk inventory, open cases, pending approvals, resolution times, claim settlement status, write-offs, and data completeness using verified records.

---

## 6. Core Product Philosophy

1. **Batch-Centric Analysis**: A medicine batch is a primary unit of operational and financial tracking.
2. **Explainable Risk**: Every risk flag must show its underlying inputs, rules, and missing data.
3. **Source Traceability**: Inventory records and assessments must trace back to their import or source event.
4. **Recommendations ≠ Actions**: A system suggestion is never treated as an approved or executed operation.
5. **Human-in-the-Loop Approval**: Policy, contract, and regulatory decisions require explicit human review.
6. **Evidence-Based Outcomes**: Financial recovery is measured only from reconciled, settled outcomes.
7. **Complement, Not Replace**: Existing pharmacy ERP/POS systems remain the systems of record for dispensing and billing during the initial MVP.
8. **Security by Design**: Multi-tenant organisation isolation is enforced at the database and server layers.
9. **Validation-Driven**: Product decisions must follow observed workflows and pilot validation rather than assumptions.
10. **Core Value Unit**: The unit of product value is a **resolved inventory batch**, not an alert generated.

---

## 7. Intended Customers

Candidate customer segments (requiring commercial validation; no confirmed paying customers or partnerships are claimed):
1. Multi-branch retail pharmacy operators.
2. Hospital groups operating multiple pharmacy locations.
3. Pharmacy chains with centralised inventory oversight.
4. Distributors and stockists (potential future scope extension).

---

## 8. Intended Users & Roles

Proposed application roles (exact permissions and role hierarchy will be defined in `docs/PRD.md` and `docs/SCHEMA.md`; not every organisation requires every role):

| Proposed Role | Intended Responsibilities |
| :--- | :--- |
| **Organisation Owner** | Manages organisation-level configuration, memberships, and administrative access. |
| **Organisation Administrator** | Manages operational settings, locations/branches, and permitted users/workflows. |
| **Pharmacy / Branch Manager** | Oversees a branch's inventory, reviews risks, assigns tasks, and handles branch-level approvals. |
| **Pharmacist / Inventory Staff** | Reviews stock, executes authorised operational tasks, updates cases, and records evidence. |
| **Inventory / Procurement Staff** | Monitors stock, reviews supplier terms, and coordinates permitted supplier workflows. |
| **Finance / Accounts User** | Reviews financial claims, tracks approvals/settlements, and reconciles supplier credits. |
| **Viewer / Auditor** | Read-only access to authorised operational records and audit history. |

---

## 9. Organisation & Branch Model

The platform is designed as a multi-tenant system where an **Organisation** is the tenant boundary and may operate multiple **Pharmacy Locations / Branches** (**Proposed**):

- Each organisation owns its operational data.
- Users may belong to one or more organisations with distinct roles/permissions per organisation.
- Access can be scoped to specific branches within an organisation.
- Cross-organisation data access is strictly prevented.

```text
Organisation (Tenant)
├── Organisation Memberships (User ↔ Role ↔ Location Scope)
├── Locations / Branches
├── Medicine Products & Inventory Batches
├── Risk Assessments
├── Resolution Cases, Tasks & Approvals
├── Supplier Terms, Claims & Reconciliation Records
└── Audit Logs
```

*(Conceptual hierarchy only; final table definitions belong in `docs/SCHEMA.md`.)*

---

## 10. Core Product Workflows

1. **Onboarding & Tenant Setup**: Organisation creation, branch configuration, and role-based member assignment.
2. **Inventory Import & Validation**: Uploading CSV/XLSX files to private storage, server-side parsing, schema validation, and error reporting.
3. **Risk Review & Triage**: Reviewing flagged near-expiry, slow-moving, or at-risk batches with transparent rule explanations.
4. **Case Resolution & Approvals**: Opening a resolution case, assigning tasks, routing for human approval, and tracking execution.
5. **Supplier Claim & Reconciliation**: Logging supplier return eligibility, claim submission, approval, and final credit settlement.

---

## 11. Product Scope (Proposed Initial MVP)

All items below represent **proposed** MVP scope subject to `docs/PRD.md` approval and phase verification:
- **Organisation Management**: Organisations, user profiles, memberships, roles, locations, and branch assignments.
- **Inventory Management**: Product catalogue, batch records, location balances, inventory movements, and CSV/XLSX import with validation.
- **Inventory Intelligence**: Expiry risk identification, slow-moving analysis (where sufficient sales data exists), transparent risk factors, value-at-risk calculations, and assessment history.
- **Resolution Management**: Resolution cases, proposed actions, task assignments, approvals, workflow tracking, supplier claim records, internal transfer records, and outcome reconciliation.
- **Reporting**: Risk summaries, case/approval status, resolution performance, supplier credit settlement, write-offs, and audit history.

---

## 12. Out-of-Scope Functionality

Explicitly excluded from the initial MVP (any change requires an approved PRD update):
- Replacing pharmacy ERP, billing, or POS systems.
- Prescription management, patient diagnosis, clinical medicine substitution, or patient-facing applications.
- Open medicine marketplaces, donation/NGO marketplaces, or emergency medicine delivery.
- Autonomous supplier negotiations, automatic financial transactions, or autonomous regulated decisions.
- Automatic medicine price changes or flash-sale discounts.
- Unsupported third-party integrations or advanced ML models without validated historical data.

---

## 13. Technology Overview

| Layer | Approved Direction (**Proposed / Target**) | Current Repository Reality (**Verified**) |
| :--- | :--- | :--- |
| **Frontend / App** | Next.js (App Router), React, TypeScript (`strict: true`), Tailwind CSS | `next` `16.0.10`, `react` `19.2.1`, `typescript` `^5.9.3`, `tailwindcss` `^4` in `package.json` |
| **Backend Platform** | Supabase (PostgreSQL, Auth, Storage, Realtime, SQL migrations, RLS) | `@supabase/supabase-js` `^2.108.2` installed; only `demo_requests` SQL exists; most APIs use `src/lib/db.ts` mock |
| **Server Layer** | Next.js server-side validation (`zod`), domain services, data-access layer | `zod` `^4.2.1` installed; split between `src/lib/auth.ts` JWT and `AuthProvider` Supabase Auth |
| **File Handling** | Private Supabase Storage + server-side CSV/XLSX parsing & import jobs | Client-side upload/OCR components exist unmounted |
| **Tooling** | `npm`, ESLint, Jest/unit + integration + E2E tests | `package-lock.json` + `.npmrc` (`legacy-peer-deps=true`); `node_modules` not currently installed |

---

## 14. Backend & Database Decision (Supabase)

**Supabase (PostgreSQL)** is the approved backend platform for the redevelopment:
- **Why Supabase**: Provides managed PostgreSQL, integrated Supabase Auth, native PostgreSQL Row Level Security (RLS), private Storage for import files, Realtime subscriptions, SQL migration tooling, and a practical free development tier with a direct path to a controlled pilot.
- **Alternative Evaluated**: Neon PostgreSQL was evaluated and remains technically viable, but Supabase was selected for its integrated Auth, Storage, and RLS ecosystem. Standard PostgreSQL features should be preferred where practical to preserve database portability.
- Refer to official Supabase and PostgreSQL documentation for current pricing and platform limits.

---

## 15. High-Level Architecture

The platform will be built as a **modular monolith**:
- **One primary Next.js application** (`src/app/`) with clear separation between UI presentation, route handlers/server actions, validation, domain services, and data-access modules.
- **One primary Supabase PostgreSQL database** enforcing referential integrity, constraints, and RLS.
- **Why not microservices**: Microservices add deployment boundaries, network failure modes, and operational overhead without a validated need at this stage.

---

## 16. Multi-Tenant Data Isolation

- Shared PostgreSQL database with explicit `organisation_id` (and `branch_id` / `location_id` where applicable) ownership on tenant-scoped records.
- **PostgreSQL Row Level Security (RLS)** enforced on all tenant-owned tables.
- Server-side session verification and membership-based authorisation; **frontend filtering is never treated as a security boundary**.
- Automated cross-organisation and cross-branch isolation tests required before Phase 2 completion.

---

## 17. Security Principles

- **Single Auth Authority**: Supabase Auth only (retiring the legacy custom JWT and `localStorage` demo auth).
- **Server-Verified Identity**: Never trust client-supplied `organisation_id`, roles, or permissions.
- **Secrets Discipline**: Privileged `service_role` keys remain strictly server-only; `.env` / `.env.local` are never committed.
- **Input & Import Validation**: All API payloads and CSV/XLSX imports are validated at runtime.
- **Auditability**: Sensitive state transitions and permission changes are logged.

Detailed agent and security rules are defined in [AGENTS.md](file:///Users/hemanth/Documents/GitHub/Viala/AGENTS.md).

---

## 18. Medicine Safety Principles

The platform is an **inventory operations tool**, not a clinical decision-support system. Data models and workflows must strictly distinguish:
- **Available** | **Near-Expiry** | **Expired** | **Quarantined** | **Damaged** | **Recalled** | **Awaiting Inspection** | **Eligible for Approved Action**

**Mandatory Safety Rules**:
1. Expired medicine must **never** be treated as saleable inventory.
2. Near-expiry does **not** automatically mean returnable, transferable, saleable, or donation-eligible.
3. Supplier return eligibility depends on documented terms and applicable conditions.
4. Internal transfers require appropriate checks and human authorisation.
5. Donation eligibility must never be assumed.
6. Quarantine/segregation is not final disposal; disposal must follow authorised procedures.
7. Recommendations are not approvals; approvals are not completed actions.
8. Submitted claims are not settled credits.
9. AI must never independently make regulated or clinical decisions.
10. The platform does not guarantee regulatory compliance; requirements must be verified against authoritative sources.

---

## 19. Repository Structure

### 19.1 Current Verified Repository Structure
```text
.
├── .aiignore                  # Blocks AI from reading secrets, logs, or large binaries
├── .env.example               # Template of verified environment variable names
├── .gitignore                 # Blocks Git from committing secrets and build artifacts
├── AGENTS.md                  # Master AI agent instructions
├── README.md                  # Project entry point (this file)
├── package.json               # npm scripts & dependencies
├── package-lock.json
├── .npmrc                     # legacy-peer-deps=true
├── next.config.ts             # Next.js config & CSP headers
├── tsconfig.json              # TypeScript config (strict: true)
├── eslint.config.mjs          # ESLint flat config + custom rule
├── jest.config.js             # Jest configuration
├── supabase-setup-demo.sql    # Demo requests table + RLS only
├── simple-test.js             # Legacy API check script
├── test-system.js             # Legacy system check script
├── docs/
│   ├── PRD.md                 # Approved PRD v0.9
│   ├── ARCHITECTURE.md        # Approved Architecture v0.1
│   ├── SCHEMA.md              # Approved Schema v0.9 (Design Baseline)
│   ├── STACK.md               # Verified stack & coding standards
│   ├── TASKS.md               # Phase 1–8 implementation roadmap
│   ├── REPOSITORY_AUDIT.md    # Historical source-code audit baseline
│   ├── AI_WORKFLOW.md         # Practical AI agent workflow guide
│   └── legacy-pre-phase0/     # Archived pre-Phase-0 legacy docs
├── public/                    # Static assets & sample CSV datasets
└── src/
    ├── app/
    │   ├── (marketing)/       # 16 marketing/auth/legal pages
    │   ├── api/               # 12 route handlers (mostly mock-backed)
    │   ├── test/              # Test page
    │   └── layout.tsx
    ├── components/            # Unmounted operational UI + marketing/UI primitives
    ├── hooks/                 # Client hooks
    ├── lib/                   # Legacy auth, in-memory db.ts, domain engines, email
    ├── proxy.ts               # Route matcher for /admin & /dashboard
    └── types/                 # TypeScript & legacy DB types
```

### 19.2 Proposed Target Structure (Planned — Not Yet Created)
```text
.
├── AGENTS.md                   # Universal rules & commands for AI coding agents
├── .aiignore                   # Blocks AI from reading secrets, logs, or large binaries
├── .gitignore                  # Blocks Git from committing secrets and build artifacts
├── .env.example                # Template of required environment variables
├── README.md                   # Human & AI onboarding, setup, and run commands
├── docs/
│   ├── PRD.md                  # Product requirements, user flows, and out-of-scope rules
│   ├── ARCHITECTURE.md         # System design, folder responsibilities, and data flow
│   ├── SCHEMA.md               # Database tables, API contracts, and data models
│   ├── STACK.md                # Exact library versions, coding style, and forbidden patterns
│   └── TASKS.md                # Sequenced, testable implementation checklist
├── package.json                # Dependency manifest
├── .github/workflows/ci.yml    # Automated test/lint checks (Phase 1)
├── supabase/migrations/        # Version-controlled SQL migrations (Phase 2)
└── src/                        # Modular-monolith application (app, components, modules, server, lib, types, validators)
```

---

## 20. Local Development Setup

> **Note**: Exact prerequisites (such as Node.js version) should be verified against your environment and `package.json` dependencies (`next` 16 / `react` 19).

```bash
git clone <repository-url>
cd Viala
npm install
npm run dev
```

Verified scripts currently in [package.json](file:///Users/hemanth/Documents/GitHub/Viala/package.json):
- `npm run dev` — Start Next.js development server
- `npm run build` — Production build
- `npm run start` — Start production server
- `npm run lint` / `npm run lint:fix` — Run ESLint
- `npm run test:eslint` — Run Jest tests for custom ESLint plugin (`eslint/__tests__`)
- `npm run test:api` / `npm test` — Legacy Node check scripts (`simple-test.js`, `test-system.js`)

---

## 21. Environment Configuration

An `.env.example` template (to be created in the documentation pack) will document variable **names** and safe placeholders only, separated by category:
- **Supabase Public Configuration** (browser-safe URL & anon/publishable key)
- **Server-Only Privileged Configuration** (Supabase service-role key, when approved)
- **Authentication & Security Configuration**
- **Email / Notification Configuration** (e.g., SMTP credentials for demo/notifications)
- **Optional Integrations / Monitoring**

Never commit `.env` or `.env.local`, and never paste live credentials into AI prompts.

---

## 22. Development & Deployment Environments

- **Local Development**: Local developer machine, synthetic test data only, dedicated local or development Supabase project.
- **Shared Development / Staging**: Non-production deployment with test accounts and feature validation.
- **Production / Pilot**: Dedicated Supabase project, restricted credentials, verified RLS policies, tested backup/restore procedures, and monitoring. **Never use real patient data in development fixtures.**

---

## 23. Testing Strategy

Planned verification layers (to be established starting in Phase 1–2; not yet implemented for the redesigned domain):
- **Unit Tests**: Expiry calculations, risk rules, eligibility logic, financial reconciliation math, state transitions.
- **Integration Tests**: Database queries, CSV/XLSX import pipelines, Supabase Auth sessions, case & claim workflows.
- **Security Tests**: Cross-organisation isolation denial, branch-level access restrictions, unauthenticated request rejection, storage RLS.
- **End-to-End Tests**: Sign-in → organisation/branch context → import → risk review → case approval → execution & reconciliation.

---

## 24. Development Roadmap

Each phase requires **explicit approval** and verified completion evidence before starting the next:

| Phase | Focus |
| :--- | :--- |
| **Phase 0** *(Current)* | Read-only repository audit and foundation documentation |
| **Phase 1** | Clean engineering foundation, env validation, error handling, test setup, app shell |
| **Phase 2** | Supabase setup, SQL migrations, org/membership model, Supabase Auth, RLS, cross-tenant tests |
| **Phase 3** | Core inventory: products, batches, locations, balances, movements, CSV/XLSX imports |
| **Phase 4** | Inventory intelligence: deterministic risk rules, expiry/slow-moving analysis, value-at-risk |
| **Phase 5** | Resolution workflows: cases, tasks, human approvals, status tracking, audit trail |
| **Phase 6** | Supplier terms, claim submission/approval, credit settlement tracking, reconciliation |
| **Phase 7** | Analytics, operational reporting, monitoring, performance, pilot readiness |
| **Phase 8** | External ERP/POS integrations and carefully scoped advanced capabilities |

---

## 25. Pilot Validation

A future controlled pilot (e.g., 2–5 branches over 60–90 days as a planning range, not a commitment) will require prior completion of customer workflow validation, data quality checks, security/RLS review, backup/restore testing, onboarding, and support procedures. **No pilot has started.**

---

## 26. Success Metrics

Candidate metrics to baseline during a future pilot (no targets or ROI claims are invented here):
- **Data Quality**: Import success rate, required-field completeness, invalid/duplicate record rates.
- **Risk Identification**: Coverage, precision/recall against a validated reference set, explanation completeness.
- **Workflow Effectiveness**: Cases created vs. resolved, median resolution time, approval turnaround.
- **Financial Outcomes**: Submitted vs. approved vs. settled supplier credits, write-off value, measured loss reduction for a defined cohort.
- **Adoption**: Active organisations, active branches, recurring workflow usage.

---

## 27. Documentation Index

| File | Responsibility | Status |
| :--- | :--- | :--- |
| [AGENTS.md](./AGENTS.md) | Universal rules & commands for AI coding agents | **Created** |
| [README.md](./README.md) | Human & AI onboarding, setup, and run commands | **Created (this file)** |
| [.aiignore](./.aiignore) | Blocks AI from reading secrets, logs, or large binaries | **Created** |
| [.gitignore](./.gitignore) | Blocks Git from committing secrets and build artifacts | **Exists** |
| [.env.example](./.env.example) | Template of verified environment variable names | **Created** |
| [docs/PRD.md](./docs/PRD.md) | Product requirements, user flows, and out-of-scope rules | **Approved (v0.9)** |
| [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) | System design, folder responsibilities, and data flow | **Approved (v0.1)** |
| [docs/SCHEMA.md](./docs/SCHEMA.md) | Database tables, constraints, and command contracts | **Approved Design Baseline (v0.9)** |
| [docs/STACK.md](./docs/STACK.md) | Exact library versions, coding style, and forbidden patterns | **Created** |
| [docs/TASKS.md](./docs/TASKS.md) | Sequenced, testable Phase 1–8 implementation roadmap | **Created** |
| [docs/REPOSITORY_AUDIT.md](./docs/REPOSITORY_AUDIT.md) | Standalone historical repository audit baseline | **Created** |
| [docs/AI_WORKFLOW.md](./docs/AI_WORKFLOW.md) | Practical AI agent workflow guide | **Created** |
| `.github/workflows/ci.yml` | Automated lint/type-check/test CI | Planned (Phase 1) |

*(Pre-redevelopment historical markdown files have been archived under [docs/legacy-pre-phase0/](./docs/legacy-pre-phase0/).)*

---

## 28. Decision Governance

- **Product scope** → [docs/PRD.md](./docs/PRD.md)
- **Technical architecture** → [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md)
- **Database design** → [docs/SCHEMA.md](./docs/SCHEMA.md)
- **Technology standards** → [docs/STACK.md](./docs/STACK.md)
- **Phase gating** → [docs/TASKS.md](./docs/TASKS.md)
- **Repository baseline** → [docs/REPOSITORY_AUDIT.md](./docs/REPOSITORY_AUDIT.md)
- **AI workflow** → [docs/AI_WORKFLOW.md](./docs/AI_WORKFLOW.md) & [AGENTS.md](./AGENTS.md)

If any documents conflict, discrepancies must be surfaced and resolved explicitly rather than silently choosing one interpretation.

---

## 29. Official Technical References

- Next.js Documentation: https://nextjs.org/docs
- Supabase Documentation: https://supabase.com/docs
- Supabase PostgreSQL: https://supabase.com/docs/guides/database
- Supabase Auth: https://supabase.com/docs/guides/auth
- Supabase Server-Side Auth (SSR): https://supabase.com/docs/guides/auth/server-side
- Supabase Row Level Security: https://supabase.com/docs/guides/database/postgres/row-level-security
- Supabase Storage: https://supabase.com/docs/guides/storage
- Supabase CLI: https://supabase.com/docs/guides/local-development/cli/getting-started
- PostgreSQL Documentation: https://www.postgresql.org/docs/
- TypeScript Documentation: https://www.typescriptlang.org/docs/

---

## 30. Current Implementation Status & Limitations

| Category | Verified Repository State |
| :--- | :--- |
| **Implemented** | Marketing website (`src/app/(marketing)/*`); `POST /api/book-demo` writing to `demo_requests` in Supabase with Nodemailer SMTP confirmation; Next.js security headers (`next.config.ts`). |
| **Partially Implemented** | Operational UI components (`src/components/dashboard/`, `inventory/`, `rescue/`, etc.) and domain helpers (`src/lib/rescue-matrix.ts`, `advanced-fefo-engine.ts`) exist, but operational App Router pages (`/dashboard`, `/admin`, `/inventory`, etc.) are missing and APIs use the in-memory `src/lib/db.ts` mock. Authentication is split between Supabase Auth (`AuthProvider`) and legacy demo JWT (`src/lib/auth.ts`). |
| **Proposed** | Unified Supabase Auth + SSR, PostgreSQL multi-tenant schema with RLS, validated CSV/XLSX import pipeline, explainable risk engine, resolution case/approval workflows, and supplier claim reconciliation. |
| **Undecided** | Final commercial product name, branding, domain, final role/permission matrix, and pilot customer cohort. |
| **Known Security / Verification Gaps** | Hardcoded credential fallback in `src/app/api/book-demo/route.ts` and demo credentials/JWT secret fallback in `src/lib/auth.ts` must be rotated/removed in Phase 1–2. `node_modules` is not installed in the current workspace, so `tsc`, `eslint`, and `next build` have not been executed yet. |
