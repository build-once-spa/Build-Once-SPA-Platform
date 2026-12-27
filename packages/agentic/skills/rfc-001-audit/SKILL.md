---
name: rfc-001-audit
description: >-
  Audits and refactors repositories for strict RFC-001 coding style, modularity,
  abstraction, and TypeScript hygiene compliance. Use when asked to scan, audit,
  refactor, split oversized modules, enforce barrels, remove sibling shims, or
  verify code quality against RFC-001.
---

# RFC-001 Code Quality & Architecture Audit

Governing specification: `engineering-rfcs/rfcs/rfc-001/README.md` (RFC-001 v2.20 multi-file hub + 5 normative chapters; manifest `v2.49` (`98` active rules: `43` static mechanical + `55` semantic, plus `15` aliases)).

## 1. Run the Automated Gate First

Execute the bundled mechanical auditor before inspecting files manually:

```bash
python3 scripts/audit_rfc.py [repo_paths...]
```

Useful flags:
- `--max-loc 150` — Override non-test LOC ceiling (default: `150`).
- `--no-frameworks` — Also flag any `react` / `vue` imports (use for `openwebclient/` and `best-media-software-system-ever/`).
- `--no-ts-checks` — Skip TypeScript escape-hatch scanning (only if auditing pure JS repos intentionally).
- `--no-contract-docs` — Skip RFC-001 §7.5 exported object contract JSDoc checking.

## 2. Mechanical Invariants Checked

1. **No duplicate sibling shims**: Never keep both `foo.ts` (or `foo.js`) and `foo/` in the same directory. Fold exports into `foo/index.ts` and update imports.
2. **File size ceiling (`<= 150 LOC`)**: Split oversized non-test source files into cohesive focused modules (e.g., `types.ts`, helpers, action builders, renderers) and re-export from the folder's `index.ts`.
3. **One exported class per file**: Each custom element, controller, or model class lives in its own file.
4. **Barrel files everywhere**: Every non-test source subdirectory under `src/` or `packages/` must expose an `index.ts` (or `index.js`) barrel.
5. **Selector-only state reads**: Never access nested `store.getState().*` outside selector modules. Route reads through pure selector functions.
6. **Platform isolation**: Never read `navigator.userAgent` or vendor globals (`window.tizen`, `window.webOS`, `window.VIZIO`, `window.Hisense`) inside `components/` or `views/`. Read normalized capabilities from `platform/`.
7. **Zero TypeScript escape hatches**: No `: any`, `as any`, `<any>`, `@ts-ignore`, `@ts-expect-error`, or `@ts-nocheck`.
8. **Semantic readability & contract JSDoc (RFC-001 §7.5)**:
   - Every exported `interface`, exported object-shape `type`, and exported object-literal `const` carries concise intent-driven JSDoc (`/** ... */`) explaining its domain role, units, or invariants (zero tautological comments).
   - Executable blocks place fail-fast guards before allocations and separate logical phases (`Guard` → `Setup` → `Compute` → `Commit/Return`) with single blank lines (AST linter `lint-rfc001.ts` / `@build-once-spa/deploy-cli` enforces the objective floor of zero unbroken runs of `>= 7` statements or `>= 4` statements spanning `>= 12` lines; finer paragraphing is collaborative non-blocking `nit:` feedback).
9. **Post-departure mechanical guardrails (RFC-001 v2.5)**:
   - **Zero silent empty `catch {}` blocks** in non-test production code (§8.2).
   - **Zero direct `process.env.*` reads inside `controllers/`** (§6.6 Middleware-DI).
   - **Legacy-safe `Error.cause` assignment** (`this.cause = ...` rather than relying solely on ES2022 `super(msg, { cause })` in browser/legacy libraries, §6.5 / RFC-003 §2.6).
   - **Zero `autoUpdate: true` coverage threshold mutation** in test/Vite configs (§10.4).

## 3. Refactoring Playbook (When Violations Are Found)

1. Group violations by type and fix structural issues first (sibling shims -> missing barrels -> oversized files -> selector/platform leaks -> TS escape hatches).
2. When splitting a module over 150 LOC:
   - Extract pure helpers, constants, or types into sibling modules inside a domain folder.
   - Expose the original public API from `index.ts` so callers do not break.
   - Update unit tests to import cleanly and verify parity.
3. Re-run `audit_rfc.py` until **total findings = 0** (exit code `0`).
4. Run the repo's typecheck, build, quality check, and full test suite to confirm zero regressions.
