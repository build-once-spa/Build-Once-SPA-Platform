<div align="center">

# `@build-once-spa/governance`

**Deterministic Guardrails for AI-Assisted TypeScript Codebases**

Zero-config drop-in CLI that catches structural rot—circular dependencies, wildcard barrel bloat, unguarded `any` casts, `function`-vs-arrow `this` bugs, and stale architecture docs—in under 60 seconds.

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](../../LICENSE)
[![Node >= 22.18](https://img.shields.io/badge/Node-%3E%3D22.18-brightgreen.svg)](../../.nvmrc)

[**60-Second Quickstart →**](#60-second-quickstart) · [**CLI Commands →**](#cli-commands) · [**8-Repo Empirical Baseline →**](#empirical-8-repo-baseline) · [**Adoption & Benchmarks Brief →**](./docs/oss-adoption-and-benchmarks.md)

</div>

---

## Why `@build-once-spa/governance`?

AI coding agents accelerate feature delivery, but they also accelerate structural rot:
- **Circular package dependencies** that break incremental builds and tree-shaking
- **Wildcard `export *` barrel bloat** that hides dead code and widens bundle graphs
- **Unguarded `any` casts & non-null assertions** that silently defeat `strict` TypeScript
- **Legacy `function` declarations** that introduce `this`-binding bugs in callbacks and hooks
- **Drifting docs & unlinked PRs** that leave teams with no verifiable audit trail

Instead of adopting a heavy all-or-nothing framework, drop `@build-once-spa/governance` into any existing TypeScript repository in under 60 seconds.

---

## 60-Second Quickstart

Run directly via `npx` with zero boilerplate:

```bash
# 1. Inspect your repo and generate a portable build-once-spa.config.ts
npx @build-once-spa/governance init

# 2. Run AST & structural lint checks
npx @build-once-spa/governance lint

# 3. Check workspace package wave depth & dependency cycles
npx @build-once-spa/governance check-deps
```

Or install as a dev dependency:

```bash
npm install -D @build-once-spa/governance
npx build-once-gov init
npx build-once-gov lint --compact
```

`init` detects your `package.json`, `tsconfig.json`, and workspace layout (`packages/` or `apps/`) and writes a minimal, non-blocking `build-once-spa.config.ts` with zero org-specific assumptions. You can also run `lint` and `check-deps` with no config file at all.

---

## CLI Commands

Every command accepts `--root <dir>` and `--config <path>`, returning structured JSON (or `--compact` / `--markdown` output) and deterministic exit codes (`0` pass, `1` / `422` policy violation, `2` / `400` usage error).

| Command | Purpose | Key Flags |
| :--- | :--- | :--- |
| `init` | Detect repo layout and emit portable `build-once-spa.config.ts` | `--root`, `--force`, `--dry-run`, `--json` |
| `lint` | AST & structural lint (arrow-first ratchet, `any`/cast guards, empty dirs, placement) | `--root`, `--config`, `--strict-all`, `--compact` |
| `check-deps` | Workspace topological wave depth, fan-in/fan-out, critical path, and cycle detection | `--packages-dir`, `--warn-depth`, `--max-depth`, `--mode`, `--json`, `--markdown` |
| `metrics` | Capture repo topology, encapsulation, arrow-first purity, dist/tarball bytes, and `diff` | `capture --root <dir> --md`, `diff --before <a> --after <b>` |
| `coverage-gate` | Enforce line/branch/function coverage floors (Node V8, `lcov`, JaCoCo, Cobertura) | `--tests <globs>`, `--coverage <fmt>:<path>`, `--min-lines 80`, `--min-branches 75`, `--min-funcs 80` |
| `rfc-score` | Score changes against executable RFC rules + SARIF 2.1.0, polyglot coverage, and native linters | `--rfc-source`, `--base`, `--sarif`, `--coverage <fmt>:<path>`, `--linter <kind>:<path>`, `--fail-under 85` |
| `check-changeset` | Validate PR/MR/local-git titles, diff size budgets, and closing ticket refs | `--provider github-pr\|gitlab-mr\|local-git`, `--title`, `--body` |
| `audit-publish-safety` | Scan tracked files for `.env`, keys, tokens, workstation paths, and forbidden terms | `--strict`, `--forbidden-terms`, `--format json\|markdown` |
| `run-parallel` | Execute independent scripts/test files concurrently with `shell: false` | `--concurrency`, `--settle\|--fail-fast`, `--compact` |
| `mcp` | Zero-dependency stdio JSON-RPC 2.0 MCP server (`<= 600` schema tokens) | `--task-class`, `--describe`, `--compact` |

---

## Empirical 8-Repo Baseline

Captured with `build-once-gov metrics capture` across 8 TypeScript/JavaScript repositories (`2,211` total files scanned, schema `1.0`, `2026-12-28T22:51:20.302Z`):

| Repository | Files Scanned | Workspace Packages (Max Depth) | Cycles | Undeclared Barrels | Arrow-First % |
| :--- | ---: | ---: | ---: | ---: | ---: |
| `build-once-spa-platform` | 807 | 13 (`3`) | 0 | 56 | 52.41% |
| `shared-browser-client-components` | 804 | 24 (`4`) | 0 | 102 | 55.09% |
| `best-media-software-system-ever` | 194 | 0 (`0`) | 0 | 61 | 66.88% |
| `bradley-awodu-portfolio` | 150 | 0 (`0`) | 0 | 47 | 55.81% |
| `computer-science-guide` | 124 | 0 (`0`) | 0 | 22 | 32.44% |
| `openclient-security-plane` | 89 | 0 (`0`) | 1 | 20 | 27.57% |
| `ai-context` | 35 | 0 (`0`) | 0 | 4 | 50.36% |
| `engineering-rfcs` | 8 | 0 (`0`) | 0 | 2 | 43.48% |

Across all 8 repositories, automated capture surfaced **314 undeclared barrels**, **1 hidden dependency cycle**, and arrow-first purity ranging from **27.57% to 66.88%**, giving teams concrete numbers to ratchet over time.

---

## Programmatic Subpath Exports

Import only what you need without loading the TypeScript AST parser:

- `@build-once-spa/governance/config` — `loadGovernanceConfig`, `defineGovernanceConfig`, `GOVERNANCE_PRESETS`
- `@build-once-spa/governance/lint` — `runRfcLint`, `analyzeWorkspaceDependencyDepth`
- `@build-once-spa/governance/metrics` — repo metrics capture and before/after diffing
- `@build-once-spa/governance/changeset` — GitHub, GitLab, and local-git changeset adapters
- `@build-once-spa/governance/validators` — publish-safety audit and deterministic validator inventory
- `@build-once-spa/governance/tracker` — GitHub Issues/Projects v2 and Jira Cloud adapters

See [`docs/oss-adoption-and-benchmarks.md`](./docs/oss-adoption-and-benchmarks.md) for the 60-second quick-start demo and full benchmark breakdown.
