---
name: codebase-archaeology
description: >-
  Systematic workflow for mapping unfamiliar or legacy repositories:
  entrypoints, dependency graph, data and control flow, implicit invariants, git
  blame/history signals, and dead-code vs. load-bearing boundary
  identification. Use when onboarding onto an unfamiliar codebase, tracing legacy
  behavior, or scoping safe refactors.
---

# Codebase Archaeology & Legacy Mapping

## 1. Activation & Scope

Use this skill before modifying unfamiliar or legacy modules so changes preserve load-bearing behavior and avoid breaking hidden invariants.

## 2. Step-by-Step Mapping Protocol

1. **Locate entrypoints and build boundaries:**
   - Inspect package manifests, build configs, server/CLI entrypoints, and route/event registrations to establish what executes in production versus tests or scripts.
2. **Trace dependency and data/control flow:**
   - Map incoming callers, outgoing I/O (DB, HTTP, filesystem, queues), shared mutable state, and module boundaries from entrypoint to side effect.
3. **Extract implicit invariants:**
   - Identify ordering assumptions, idempotency keys, null/empty conventions, retry semantics, and schema contracts that callers rely on without explicit type enforcement.
4. **Read git history and blame signals:**
   - Check recent commits, revert commits, and hotspot files (`git log -n 10 --oneline`, `git blame` on surprising branches) to distinguish intentional bugfix workarounds from accidental complexity.
5. **Separate dead code from load-bearing seams:**
   - Verify whether unreferenced symbols are invoked via reflection, dynamic imports, config registries, or external webhooks before flagging them for removal.

## 3. Output Contract

Present findings in four concise sections:
- **System Map:** Entrypoints, key modules, and primary data/control flow.
- **Load-Bearing Invariants:** Non-obvious contracts and historical workarounds (`file:line` references).
- **Dead vs. Dynamic Seams:** Confirmed unused code vs. dynamically invoked targets needing verification.
- **Safe Change Plan:** Minimal test harness or characterization tests to add before refactoring.
