---
name: rfc-001-audit
description: >-
  Audits and refactors repositories for strict RFC-001 coding style, modularity,
  abstraction, and TypeScript hygiene compliance. Use when asked to scan, audit,
  refactor, split oversized modules, enforce barrels, remove sibling shims, or
  verify code quality against RFC-001.
---

# RFC-001 Code Quality & Architecture Audit

Governing specification: `engineering-rfcs/rfcs/rfc-001/README.md` (RFC-001 v2.20 multi-file hub + 7 chapters; manifest `v2.50`, `100` rules: `45` mechanical / `55` semantic).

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
10. **Feature / domain-level type modules (RFC-001 §7.1 `RFC-001-DOMAIN-TYPE-MODULES`)**:
   - Place shared/exported folder contracts in a leaf-only `<folder>/types.ts` (`<= 150 LOC`, re-exported via `index.ts`) or promote to `<folder>/types/` (`> 150 LOC`), never keeping empty boilerplate `types.ts`, ad-hoc `*Types.ts` suffixes, sibling `types.ts` + `types/`, or runtime logic inside type modules.
11. **Behavioral 1:1 mirrored unit tests & `coverage.includes` completeness (`#358` — RFC-001 §10)**:
   - Every behavioral module `<dir>/<name>.ts` under `lint.structure.sourceRoots` must have `<dir>/__tests__/<name>.test.ts` (deterministic exemptions: `index.ts`, `types.ts`, `*.d.ts`, integration-tested `main.ts`, and pure static `*Data.ts`/`*Styles.ts` catalogs validated by folder contract tests).
   - `coverage.includes` in `build-once-spa.config.ts` must cover every active non-CLI directory under `sourceRoots` (no silent layer omissions).
12. **Node `package.json` `"imports"` `#...` subpaths & `../../` ban (`#359` — RFC-001 §7.1)**:
   - Enforce `maxRelativeDepth: 1` (keep `./` and `../` inside self-contained folders/tests; ban `../../` or deeper parent ladders).
   - Require `#...` imports to map to declared `package.json` `"imports"` entries (or use `@scope/pkg`) and forbid compiler-only `tsconfig.json` `paths`/`baseUrl` in Node type-stripping or publishable npm repos.
13. **Composition-root defaults & env boundary (`#152` — RFC-004 §4.7)**:
   - Repo/org/account/owner/region defaults live strictly in a named composition-root defaults module (`defaults.ts` / entrypoint) with documented override seams; `process.env` reads stay at the composition-root/entrypoint boundary (never in `controllers/` or reusable modules), and reusable libraries/stacks require injected identifiers.
14. **Living package README & relative link sync (`#150`)**:
   - Package `README.md` must document all public `package.json` `exports`/subpaths and major source suites (e.g., store, signals, CLI commands), and active architecture/guide Markdown links and `src/...` path references must resolve to current files and headings.
15. **Feature-first browser SPA `src/` topology & layer boundaries (`RFC-001 §7.1.1`, `RFC-001-SPA-SRC-TOPOLOGY`, `RFC-001-SPA-LAYER-BOUNDARIES`, `#367`)**:
   - When a repository opts into `lint.structure.spaSrcTopology` (`mode: 'off'` default → `'audit'` → `'enforce'`), verify configured SPA roots (`roots`, default `['src']`) contain only `app/`, `routes/`, `features/`, `components/`, `shared/`, optional `assets/`, `__tests__/`, `__fixtures__/`, plus root `index.ts` + `main.ts` (or documented `allowedRootDirs`/`allowedRootFiles`/`rfc-allow` exceptions with linked sunset issues).
   - Check `index.ts`/`main.ts` presence, per-route and per-feature `index.ts` barrels, one screen per `routes/<route-name>/` (no sibling route imports), feature façade-only imports (`features/<domain>/index.ts`, no deep cross-feature imports), one-way `app → routes → features → components → shared` imports, `shared/` external-only imports, `main.ts → app/` only, and `index.ts` re-exports only.
16. **Curated directory landing READMEs (`RFC-001 §15.6`, `RFC-001-DIRECTORY-LANDING-README`, `#159`)**:
   - Flag missing landing `README.md` only in applicable user-browsable doc/hub directories (`docs/` quadrants, `docs/post-mortems/`, RFC/ADR indexes, curated package/module collections, complex source domains without parent coverage); exempt generated, leaf-asset, archive, test/fixture, helper, empty, and trivial one-file folders. Landing pages state purpose, relative-link contents index, brief usage/contribution guidance, and `Where to Go Next` where appropriate without duplicating child prose (exemplar: `engineering-rfcs/docs/post-mortems/README.md`).

## 3. Refactoring Playbook (When Violations Are Found)

1. Group violations by type and fix structural issues first (sibling shims -> missing barrels -> oversized files -> selector/platform leaks -> TS escape hatches).
2. When splitting a module over 150 LOC:
   - Extract pure helpers, constants, or types into sibling modules inside a domain folder.
   - Expose the original public API from `index.ts` so callers do not break.
   - Update unit tests to import cleanly and verify parity.
3. Re-run `audit_rfc.py` until **total findings = 0** (exit code `0`).
4. Run the repo's typecheck, build, quality check, and full test suite to confirm zero regressions.
