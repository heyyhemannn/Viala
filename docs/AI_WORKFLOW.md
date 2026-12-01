# AI Agent Workflow Guide

> **Document:** AI Agent Workflow Guide (`docs/AI_WORKFLOW.md`)  
> **Version:** `0.1`  
> **Status:** Active Guide *(subordinate to [AGENTS.md](../AGENTS.md))*  
> **Date:** 1 December 2026

This guide explains the practical day-to-day workflow for AI coding agents working in this repository. [AGENTS.md](../AGENTS.md) remains the **primary source of mandatory repository and safety rules** and is not duplicated here.

---

## 1. Document Precedence Rule

When reading or proposing work, follow this strict authority hierarchy:

1. [docs/PRD.md](./PRD.md) — Approved product requirements, roles, business rules, and scope exclusions (**v0.9 — Approved**).
2. [docs/ARCHITECTURE.md](./ARCHITECTURE.md) — Approved technical architecture and trust boundaries (**v0.1 — Approved**).
3. [docs/SCHEMA.md](./SCHEMA.md) — Approved PostgreSQL database design baseline, constraints, and command contracts (**v0.9 — Approved Design Baseline**, subject to `§§35–35.1` implementation gates).
4. [AGENTS.md](../AGENTS.md) — Mandatory repository, security, phase-gating, and agent operating rules.
5. [docs/TASKS.md](./TASKS.md) — Sequenced Phase 1–8 implementation roadmap and blocking gates.

**Conflict rule:** If any two documents conflict, **stop immediately** and report the exact files, sections, and practical impact. Never silently choose one interpretation.

---

## 2. Standard 10-Step Agent Execution Loop

1. **Read the approved baselines first:** Before planning or editing, read the relevant sections of `PRD.md`, `ARCHITECTURE.md`, `SCHEMA.md`, `STACK.md`, and `REPOSITORY_AUDIT.md`, and inspect `git status` and actual source files.
2. **Identify the current phase:** Check [docs/TASKS.md](./TASKS.md) and [AGENTS.md §15](../AGENTS.md) to confirm which phase is active and approved. Never start Phase $N+1$ work automatically after finishing Phase $N$.
3. **Plan before editing:** Follow [AGENTS.md §16](../AGENTS.md) — present Understanding, Repository Inspection, Proposed Changes, and Acceptance Criteria before executing substantial edits.
4. **Stay strictly within approved scope:** Edit only the files authorised for the current task. Do not bundle unrelated refactors, future-phase features, or excluded MVP items.
5. **Distinguish design from implementation evidence:** Never treat an approved specification (`PRD.md`, `ARCHITECTURE.md`, `SCHEMA.md`) as proof that tables, RLS policies, auth flows, or features exist in code or PostgreSQL.
6. **Handle unresolved decisions explicitly:** Check `PRD.md §32` and `SCHEMA.md §35` before assuming policy. If a required decision is open, label it as unresolved and request approval rather than inventing a rule.
7. **Request approval before modifying baselines:** Never alter `PRD.md`, `ARCHITECTURE.md`, or `SCHEMA.md` semantics without explicit project-owner approval.
8. **Run only relevant, real checks:** Execute typechecks, linters, unit tests, or local Supabase tests that actually apply to the change.
9. **Never claim unexecuted tests passed:** Report exact commands run and exact observed results. Clearly separate static checks from runtime/database/security tests that were not executed.
10. **Report changed files and status accurately:** Inspect `git status` after completing work, list every created/modified/deleted file, and never commit or push without explicit approval.
