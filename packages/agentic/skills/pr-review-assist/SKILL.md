---
name: pr-review-assist
description: >-
  Structured diff review checklist covering correctness, edge cases,
  concurrency/state, backwards compatibility, security/authz, and test
  coverage, producing concise actionable review comments categorized by
  severity (blocker, suggestion, nit). Use when reviewing pull requests or
  auditing local diffs before commit.
---

# Structured PR & Diff Review

## 1. Activation & Scope

Use this skill when reviewing pull requests, staged diffs, or branch comparisons to deliver high-signal, evidence-backed feedback without noisy style bike-shedding.

## 2. Diff Review Checklist

Inspect every changed file against these six dimensions:
1. **Correctness & Invariants:** Verify control flow, off-by-one bounds, error propagation, and state transitions match the stated intent.
2. **Edge Cases & Failure Paths:** Check null/empty inputs, partial failures, timeouts, retries, and resource cleanup (`try/finally`, stream/handle closing).
3. **Concurrency & State Safety:** Look for race conditions, non-atomic read-modify-write sequences, stale closures, and unbounded caches/queues.
4. **Backwards Compatibility:** Flag breaking changes to public APIs, CLI flags, env vars, wire schemas, or persisted data formats lacking migration/deprecation paths.
5. **Security & Authz:** Verify input validation, authn/authz enforcement at trust boundaries, injection safety, and zero secret/PII leakage in logs or errors.
6. **Test Coverage & Verification:** Confirm new behavior and regression paths have deterministic tests and that assertions test behavior rather than implementation mocks.

## 3. Output Contract

Group findings by severity and cite exact `file:line` locations:
- **`[blocker]`** Correctness, security, data-loss, or breaking-contract defects that must be resolved before merge, with a concrete fix direction.
- **`[suggestion]`** Non-blocking improvements to clarity, resilience, performance, or testability.
- **`[nit]`** Minor naming, formatting, or polish notes (keep brief and optional).

End with a **Review Verdict** (`approve`, `request-changes`, or `comment`) and a short summary of verified vs. unverified checks.
