# `@build-once-spa/governance` — External Adoption & Empirical Benchmarks

**Deterministic Guardrails for AI-Assisted TypeScript Codebases**

Engineering teams adopting AI coding agents (Cursor, Claude Code, Codex, Antigravity) experience rapid structural rot: circular dependencies, wildcard `export *` barrel bloat, unguarded `any` casts, `function`-vs-arrow `this` bugs, and drifting architecture docs. `@build-once-spa/governance` is a standalone, zero-config drop-in CLI (`MIT`, Node `>=22.18`) that stops LLM codebase drift in under 60 seconds.

---

## 60-Second Show HN Demo Script

Run against any existing TypeScript repository or monorepo without modifying CI YAML:

```bash
# 1. Initialize portable config (detects package.json, tsconfig.json, packages/ or apps/)
npx @build-once-spa/governance init

# 2. Run AST & structural lint (zero-config defaults + arrow-first audit)
npx @build-once-spa/governance lint --compact

# 3. Inspect workspace package wave depth and dependency cycles
npx @build-once-spa/governance check-deps

# 4. Capture a deterministic JSON/Markdown structural baseline
npx @build-once-spa/governance metrics capture --root . --md baseline.md
```

---

## Empirical 8-Repo Baseline (`WAVE_C_METRICS_BASELINE`)

Captured on `2026-12-28T22:51:20.302Z` (Schema `1.0`) using `metrics capture` across 8 TypeScript/JavaScript repositories (`2,211` total files scanned):

| Repository | Files | Packages (Max / Avg Depth) | Internal Edges | Cycles | Undeclared Barrels | Arrow-First % |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: |
| `build-once-spa-platform` | 807 | 13 (`3` / `1.77`) | 8 | 0 | 56 | 52.41% |
| `shared-browser-client-components` | 804 | 24 (`4` / `2.58`) | 64 | 0 | 102 | 55.09% |
| `best-media-software-system-ever` | 194 | 0 (`0` / `0`) | 0 | 0 | 61 | 66.88% |
| `bradley-awodu-portfolio` | 150 | 0 (`0` / `0`) | 0 | 0 | 47 | 55.81% |
| `computer-science-guide` | 124 | 0 (`0` / `0`) | 0 | 0 | 22 | 32.44% |
| `openclient-security-plane` | 89 | 0 (`0` / `0`) | 0 | 1 | 20 | 27.57% |
| `ai-context` | 35 | 0 (`0` / `0`) | 0 | 0 | 4 | 50.36% |
| `engineering-rfcs` | 8 | 0 (`0` / `0`) | 0 | 0 | 2 | 43.48% |

### Key Empirical Findings

1. **Barrel Bloat Is Universal:** Every repository had undeclared barrel files (`314` total across 8 repos), led by `shared-browser-client-components` (`102`) and `best-media-software-system-ever` (`61`).
2. **Hidden Cycles Appear Even in Small Repos:** `openclient-security-plane` (`89` files) contained `1` dependency cycle surfaced immediately by deterministic graph analysis.
3. **Continuous Arrow-First Ratchet:** Baseline arrow-first purity ranged from `27.57%` to `66.88%`, enabling incremental `0.0 -> 1.0` ratcheting on new/edited files without blocking existing codebases on day one.

---

## Target OSS Ecosystems

- **AI-Native TypeScript Monorepos:** Teams using Cursor, Claude Code, Codex, or Antigravity that need deterministic pre-commit / CI guardrails.
- **Turborepo / Nx Workspaces:** Teams needing fast topological wave-depth (`check-deps`) and cycle detection without heavy custom plugins.
- **Strict-TS Library Maintainers:** Authors enforcing zero `any` / non-null assertions, clean subpath exports, and publish-safety audits (`audit-publish-safety --strict`).
