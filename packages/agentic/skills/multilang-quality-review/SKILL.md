---
name: multilang-quality-review
description: >-
  Enforces consistent strictness, modularity, error handling, and clean-room
  test hygiene across polyglot TypeScript, Python, Shell, and IaC repositories.
  Use when reviewing multi-language PRs or aligning cross-stack quality gates.
---

# Multi-Language Code Quality Review

## 1. Cross-Language Baseline

| Language | Typing & Static Checks | Error & Resource Hygiene | Modularity & Test Parity |
| :--- | :--- | :--- | :--- |
| **TypeScript** | `strict`, `noUncheckedIndexedAccess`, zero `any`/`@ts-*` | Narrow `unknown` catches, explicit `Error.cause`, zero empty `catch` | `<= 150` LOC soft target, 1:1 co-located unit tests |
| **Python** | Type annotations on public functions, `py_compile` clean | Narrow exception types (`ValueError`, `OSError`), context managers (`with`) | Small single-purpose functions, `PYTHONDONTWRITEBYTECODE=1` |
| **Shell / CI** | `set -euo pipefail`, quoted expansions (`"$var"`), `shellcheck` | Explicit non-zero exit codes with actionable stderr diagnostics | Minimal inline logic; delegate complex work to typed CLI scripts |
| **IaC (CDK/TF)** | Typed constructs/variables, pinned provider/module versions | Least-privilege policies, explicit retention & encryption defaults | Snapshot/assertion tests verifying synthesized policies |

## 2. Polyglot Review Checklist

- Verify zero hardcoded workstation paths, tokens, or `.env` files across all languages.
- Confirm shared contracts (JSON schemas, CLI exit codes, env vars) stay synchronized between producer and consumer languages.
- Run every language-specific linter, typechecker, and test suite after the final edit.
