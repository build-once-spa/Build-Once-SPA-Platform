<div align="center">

# Governance Reference — Mechanical vs. Non-Mechanical Check Boundary

**Exact inventory of what `@build-once-spa/governance` enforces mechanically (`lint`, `rfc-score`, `check-changeset`, `coverage-gate`, `check-doc-budget`, `ticket-delivery`, `reconcile-*`), full `lint.structure` configuration contract, and why runtime or judgment rules stay outside static AST.**

[![RFC-001 §10.10](https://img.shields.io/badge/Contract-lint.structure-22c55e.svg)](#lintstructure-configuration-contract)
[![Strict Hygiene](https://img.shields.io/badge/Checks-Zero%20Stub%20%26%20Leaf%20Types-0ea5e9.svg)](#what-governance-checks-mechanically)

**Jump to:** [**← Governance README**](../../packages/governance/README.md) · [**`lint.structure` Contract →**](#lintstructure-configuration-contract) · [**What Is Checked Mechanically →**](#what-governance-checks-mechanically) · [**What Is NOT Static AST (and Why) →**](#what-cannot-be-statically-checked-and-why) · [**Where to Go Next →**](#where-to-go-next)

</div>

---

## `lint.structure` Configuration Contract

Configured in `build-once-spa.config.ts` under `lint.structure` (all interfaces exported from `@build-once-spa/governance`, `src/config/structurePolicyTypes.ts`; merge behavior: booleans/numbers **Replace** via `override ?? base`, arrays `allowedFiles`/`allowedDirs` **Union (dedupe)**).

| Field | Type | Default | What It Checks Mechanically |
| :--- | :--- | :---: | :--- |
| `mode` | `'off' \| 'audit' \| 'enforce'` | `'off'` | `'audit'` emits non-blocking warnings; `'enforce'` fails `lint` & `rfc-score`. |
| `softMaxLoc` / `hardMaxLoc` | `number` | `150` / `250` | Flags non-test `.ts` source files exceeding LOC ceilings (`RFC-001-MODULARITY-*`). |
| `requireBarrels` | `boolean` | `true` | Requires `index.ts` in non-test source subdirectories (`RFC-001-BARREL-EXPORTS`). |
| `noSiblingShims` | `boolean` | `true` | Forbids `foo.ts` alongside `foo/` including `types.ts` + `types/` (`RFC-001-NO-SIBLING-SHIMS`). |
| `oneClassPerFile` / `maxFilesPerDir` | `boolean` / `number` | `true` / `15` | Flags multi-class modules and flat directory sprawl (`> 15` non-test files). |
| `strictTsConfig` / `requiredTsCompilerFlags` | `boolean` / `readonly string[]` | `true` / 6 strict flags | Enforces `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noImplicitReturns`, `noPropertyAccessFromIndexSignature`, `verbatimModuleSyntax`. |
| `requireColocatedUnitTests` | `boolean` | `true` | Requires unit tests under co-located `__tests__/` instead of top-level `tests/`. |
| `domainTypePurity` | `boolean` | `true` | Requires `types.ts` and `types/*.ts` to contain only `type`, `interface`, `import type`, and `export type` (`RFC-001-DOMAIN-TYPE-MODULES`). |
| `noEmptyTypeModules` | `boolean` | `true` | Flags boilerplate `types.ts` / `types/*.ts` declaring zero types or re-exports. |
| `noAdHocTypesFiles` | `boolean` | `true` | Flags ad-hoc `*Types.ts` filenames outside `types/` directories. |
| `requireTypeBarrelReExport` | `boolean` | `true` | Checks folder `index.ts` barrels re-export `./types.ts` or `./types/index.ts` when present. |
| `runtimeVersionFloor` | `boolean` | `true` | Checks `.nvmrc` presence and major-version parity with `package.json#engines.node` (`RFC-001-RUNTIME-VERSION-FLOOR-AND-LATEST`). |
| `workflowStageDag` | `boolean` | `true` | Checks `.github/workflows/*.yml` deploy/publish jobs declare `needs:` on build/verify jobs and fail closed (`RFC-001-WORKFLOW-STAGE-DAG`). |
| `directoryLandingReadmes` | `boolean` | `true` | Checks curated `docs/` and workspace `packages/<pkg>/` roots provide `README.md` and forbids boilerplate `README.md` inside `__tests__/` (`RFC-001-DIRECTORY-LANDING-README`). |
| `sourceRoots` / `allowedFiles` / `allowedDirs` | `readonly string[]` | `['src','packages']` / `[]` / `[]` | Source roots scanned plus explicit per-repo opt-out paths. |

---

## What Governance Checks Mechanically

1. **`build-once-gov lint` (AST & Static Repo Hygiene):**
   - `astRuleChecks.ts`: `: any`, `@ts-*` suppressions, `as unknown as` double casts, forbidden framework imports (`--no-frameworks`), `navigator.*` / `window.tizen|webOS|VIZIO|Hisense` leaks outside `platform/`, `store.getState()` outside `selectors/`, empty `catch {}`, `process.env` inside `controllers/`, and `TODO: implement` / `Not implemented` stubs.
   - `strictHygieneChecks.ts`: `!` non-null assertions, raw unsafe `as` casts, comment-only `catch`, `matchMedia` outside `platform/`, inline `style=`, and raw `#hex` literals outside theme files.
   - `structureCheck.ts`, `domainTypesCheck.ts`, `repoStaticChecks.ts`, `workflowDagCheck.ts`, `emptyDirCheck.ts`, `siblingPathCheck.ts`, `readabilityChecks.ts`: LOC limits, barrels, sibling shims, leaf-only domain `types.ts`/`types/`, `*Types.ts` prevention, `.nvmrc`/`engines.node` floor parity, fail-closed workflow DAG `needs:`, landing READMEs, blank-line statement runs, and exported contract JSDoc.
2. **`build-once-gov rfc-score`:** Runs `lint` + regex patterns + dependency-cycle DAG checks (`madge`-style JS/TS graph) + Markdown `max-words` (`3,500`) + `spec/product-spec.json` test-tag binding (`SPEC-*`).
3. **Sibling Governance Commands:** `check-changeset` (PR diff budget, ticket refs, secret/workstation path privacy, checklist & UI visual evidence URLs), `coverage-gate` (`80/75/80` non-mutating V8 floor), `check-doc-budget`, `ticket-delivery`, `reconcile-ticket-status`, `reconcile-priority-score`, `audit-repo-hygiene`.

---

## What Cannot Be Statically Checked (and Why)

- **Rendered Layout, Box Containment & Zero-FOUC (`RFC-005`):** CSS layout reflows, SVG `<text>` bounding-box escapes, `opacity: 0` stalled reveal cards, and pre-hydration FOUC only exist in a live DOM engine — verified by headless Chromium `test:e2e`, never regex.
- **Smart TV DRM, MSE & Device-Lab Recovery (`RFC-003 §2.8`):** EME session teardown, FairPlay certificate rotation, and buffer quota recovery require real runtime APIs and wire/hardware suites.
- **Cloud IAM Semantics & Live-Origin Parity (`RFC-002`, `RFC-003`, `RFC-001 §10.12`):** Beyond banning static `*` wildcards, real tenant isolation (`dynamodb:LeadingKeys`), apex/`www.` TLS cutovers, and `version.json` SHA deployment require CDK assertions and live ingress probes.
- **Agent Turn & Consent Boundaries (`RFC-004`, `RFC-007`):** Stopping at Zone 2, emitting `Running/Why/Result/Next` progress, and avoiding premature Done claims occur during live agent tool execution — enforced by harness pre-tool hooks, `AGENTIC_KILL_SWITCH`, and `@build-once-spa/agentic` clean-room checks.
- **Architectural & Pedagogical Quality (`RFC-001`, `RFC-004`):** Problem-first prose, Goodhart audits, domain decomposition boundaries, and UX craft require human judgment backed by non-blocking `--ai-advisory`.

---

## Where to Go Next

- **Governance Hub:** [Packages / Governance README →](../../packages/governance/README.md)
- **Full Schema Contract:** [Governance Config Data Contract →](./governance-config-contract.md)
