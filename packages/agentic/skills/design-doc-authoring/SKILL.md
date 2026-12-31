---
name: design-doc-authoring
description: >-
  Problem-first architecture and design doc workflow covering goals/non-goals,
  constraints, options considered with a trade-off matrix, chosen design,
  failure modes, rollout/migration plan, and observability. Use when authoring
  RFCs, ADRs, or technical design proposals.
---

# Problem-First Architecture & Design Doc Authoring

## 1. Activation & Scope

Use this skill when proposing new subsystems, breaking or additive API/schema evolutions, cross-service migrations, or architectural refactors that require alignment before implementation.

## 2. Authoring Protocol

1. **Problem Statement & Evidence:**
   - State the concrete operational, reliability, latency, or developer-velocity problem with observed metrics or incident/ticket evidence before proposing solutions.
2. **Goals, Non-Goals & Constraints:**
   - Enumerate measurable goals, explicit non-goals (to prevent scope creep), and hard constraints (SLAs, backwards compatibility, security/authz, budget).
3. **Options Considered & Trade-Off Matrix:**
   - Compare at least two viable approaches (including "do nothing / minimal incremental change") across complexity, migration risk, operational cost, and reversibility.
4. **Chosen Design & Interfaces:**
   - Specify component boundaries, data/schema contracts, state transitions, and API signatures.
5. **Failure Modes & Mitigations:**
   - Document partial failures, timeouts, poison pills, stale caches, and split-brain cases along with fail-closed defaults and blast-radius bounds.
6. **Rollout, Migration & Observability:**
   - Define phased rollout (feature flags, dual-write/shadow, canary), deterministic rollback steps, and the exact logs, metrics, and alerts that confirm health.

## 3. Output Contract

Emit a structured document with these sections in order:
1. Context & Problem Statement
2. Goals, Non-Goals & Constraints
3. Options Considered (with Trade-Off Matrix)
4. Proposed Design & Contracts
5. Failure Modes & Security/Authz Considerations
6. Rollout, Rollback & Observability Plan
7. Open Questions & Decision Log
