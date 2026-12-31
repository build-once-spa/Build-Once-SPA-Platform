<div align="center">

# Governance Reference — Mechanical vs. Non-Mechanical Check Boundary

**Exact inventory of what `@build-once-spa/governance` enforces mechanically (`v2.49`: `98` total rules / `43` static mechanical), full `lint.structure` configuration contract, and why runtime or judgment rules stay outside static AST.**

[![RFC-001 §10.10](https://img.shields.io/badge/Contract-lint.structure-22c55e.svg)](#lintstructure-configuration-contract)
[![Manifest v2.49](https://img.shields.io/badge/v2.49-43%20Static%20%2F%2098%20Total-0ea5e9.svg)](#what-governance-checks-mechanically)

**Jump to:** &nbsp; [**← Governance README**](../../packages/governance/README.md) &nbsp;·&nbsp; [**`lint.structure` Contract →**](#lintstructure-configuration-contract) &nbsp;·&nbsp; [**What Is Checked Mechanically →**](#what-governance-checks-mechanically) &nbsp;·&nbsp; [**Stage-2 & Round-Trip Fixed Points →**](#stage-2-self-check--round-trip-fixed-points) &nbsp;·&nbsp; [**What Is NOT Static AST (and Why) →**](#what-cannot-be-statically-checked-and-why) &nbsp;·&nbsp; [**Where to Go Next →**](#where-to-go-next)

</div>

> [!NOTE]
> **Plain-Language Key Terms:** **Static Mechanical Check** = a fast, deterministic AST, regex, file-metric, or dependency-graph rule in `v2.49` (`43` of `98` total manifest rules) that runs offline with `0%` flakiness · **Semantic / Judgment Rule** = architectural, UX craft, or runtime invariants (`55` rules in `v2.49`) verified by behavioral tests, live browser E2E, or human review.

---

## `lint.structure` Configuration Contract

Configured in `build-once-spa.config.ts` under `lint.structure` (`packages/governance/src/config/types/structurePolicy.ts`; booleans/numbers **Replace** via `override ?? base`, arrays `allowedFiles`/`allowedDirs`/`coverageExcludes` **Union (dedupe)**).

| Field | Type | Default | What It Checks Mechanically |
| :--- | :--- | :---: | :--- |
| `mode` | `'off' \| 'audit' \| 'enforce'` | `'off'` | `'audit'` emits non-blocking warnings; `'enforce'` fails `lint` & `rfc-score`. |
| `softMaxLoc` / `hardMaxLoc` | `number` | `150` / `250` | Flags non-test `.ts` source files exceeding LOC ceilings (`RFC-001-MODULARITY-*`). |
| `requireBarrels` | `boolean` | `true` | Requires `index.ts` in non-test source subdirectories (`RFC-001-BARREL-EXPORTS`). |
| `noSiblingShims` | `boolean` | `true` | Forbids `foo.ts` alongside `foo/` including `types.ts` + `types/` (`RFC-001-NO-SIBLING-SHIMS`). |
| `oneClassPerFile` / `maxFilesPerDir` | `boolean` / `number` | `true` / `15` | Flags multi-class modules and flat directory sprawl (`> 15` non-test files). |
| `strictTsConfig` / `requiredTsCompilerFlags` | `boolean` / `readonly string[]` | `true` / 6 strict flags | Enforces `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noImplicitReturns`, `noPropertyAccessFromIndexSignature`, `verbatimModuleSyntax`. |
| `requireColocatedUnitTests` | `boolean` | `true` | Requires unit tests under co-located `__tests__/` instead of top-level `tests/`. |
| `domainTypePurity` / `noEmptyTypeModules` / `noAdHocTypesFiles` / `requireTypeBarrelReExport` | `boolean` | `true` | Enforces leaf-only domain `types.ts`/`types/*.ts` modules, bans empty boilerplate or `*Types.ts` files, and checks barrel re-exports (`RFC-001-DOMAIN-TYPE-MODULES`). |
| `runtimeVersionFloor` / `workflowStageDag` | `boolean` | `true` | Checks `.nvmrc` vs `engines.node` and fail-closed workflow `needs:`. |
| `directoryLandingReadmes` | `boolean \| { enabled?, mode?, includeDirs?, excludeDirs?, exemptions? }` | `{ enabled: true, mode: 'inherit', ... }` | Audits curated docs/hub dirs (`docs`, RFC/ADR collections) and workspace package roots for landing `README.md` files; supports exclusions, reason-bearing exemptions (`{ path, reason, sunsetIssue? }`), and `off`/`audit`/`enforce` (or `inherit`). |
| `spaSrcTopology` *(#367)* | `{ mode?, roots?, allowedRootDirs?, allowedRootFiles? }` | `mode: 'off'`, `roots: ['src']`, canonical dir/file allowlists | Enforces feature-first SPA src layout, required `index.ts` + `main.ts`, route/feature barrels (`RFC-001-SPA-SRC-TOPOLOGY`), and import direction/facade rules (`RFC-001-SPA-LAYER-BOUNDARIES`). |
| `requireMirroredUnitTests` *(v2.49)* | `boolean` | `false` | Requires `<dir>/__tests__/<name>.test.ts` for every non-exempt behavioral `.ts` module (`RFC-001-GRANULAR-COLOCATED-UNIT-TESTS`). |
| `coverageScopeAudit` / `coverageIncludes` / `coverageExcludes` / `coverageDocumentedExclusions` *(v2.49)* | `boolean` / `string[]` | `false` / `[]` | Audits active behavioral source directories against `coverageIncludes` (`RFC-001-COVERAGE-SCOPE-COMPLETENESS`). |
| `subpathAbsoluteImports` / `maxRelativeDepth` / `forbidTsConfigPaths` *(v2.49)* | `boolean` / `number` / `boolean` | `false` / `1` / `true` | Enforces `#` `package.json#imports` mappings beyond `maxRelativeDepth` and bans `tsconfig.json` `paths`/`baseUrl` (`RFC-001-SUBPATH-ABSOLUTE-IMPORTS`). |
| `compositionRootDefaults` / `compositionRootGlobs` / `envAllowedGlobs` / `forbiddenRepoPatterns` *(v2.49)* | `boolean` / `string[]` | `false` / `[]` | Confines `process.env` reads and repo-specific slug defaults to composition roots (`RFC-004-COMPOSITION-ROOT-DEFAULTS`). |
| `livingDocsSync` *(v2.49)* | `boolean` | `false` | Verifies package `README.md` & `docs/` relative links exist and public exports/subpaths are documented (`RFC-001-LIVING-PACKAGE-DOCS-SYNC`). |
| `handoffFreshness` / `handoffPath` / `staleHandoffHours` *(v2.49)* | `boolean` / `string` / `number` | `false` / `'HANDOFF.md'` / `48` | Checks `HANDOFF.md` exists and is fresher than `staleHandoffHours` (`RFC-006-HANDOFF-LEDGER`). |
| `assignAtStart` *(v2.49)* | `boolean` | `false` | Forbids hardcoded `assignees:` in `.github/ISSUE_TEMPLATE/*.{yml,yaml,md}` (`RFC-001-ASSIGN-AT-WORK-START`). |
| `clickableReferences` *(v2.49)* | `boolean` | `false` | Flags backtick-wrapped raw `http(s)://` URLs and broken relative file links in active Markdown (`RFC-004-CLICKABLE-REFERENCE-HYGIENE`). |
| `explicitMergeQueues` *(v2.49)* | `boolean` | `false` | Validates `HANDOFF.md` / `MERGE_QUEUE.md` queues have contiguous numbered linked targets or explicit concrete rationale (`RFC-004-EXPLICIT-INSTRUCTIONS-AND-MERGE-QUEUES`). |
| `livingVisualDocs` *(v2.49)* | `boolean` | `false` | Verifies Markdown image paths resolve on disk and validates optional `visual-manifest.json` metadata (`RFC-005-LIVING-VISUAL-DOCS`). |
| `sourceRoots` / `allowedFiles` / `allowedDirs` | `readonly string[]` | `['src','packages']` / `[]` / `[]` | Source roots scanned plus explicit per-repo opt-out paths. |

### SPA `src/` Topology Contract (`#367`)

`lint.structure.spaSrcTopology` is opt-in (`mode: 'off'` by default) and can run independently of `lint.structure.mode`:

- Defaults: `roots: ['src']`, `allowedRootDirs: ['app', 'routes', 'features', 'components', 'shared', 'assets', '__tests__', '__fixtures__']`, `allowedRootFiles: ['index.ts', 'main.ts']`.
- Merge semantics: `mode` and `roots` replace base values; `allowedRootDirs` and `allowedRootFiles` union/dedupe additions. Additions should reference a linked sunset issue.
- `RFC-001-SPA-SRC-TOPOLOGY`: flags non-allowlisted root files/directories, missing `index.ts`/`main.ts`, and missing `index.ts` barrels under `routes/<route>/` or `features/<domain>/`.
- `RFC-001-SPA-LAYER-BOUNDARIES`: flags upward imports across `app → routes → features → components → shared`, deep cross-feature imports that bypass `features/<domain>/index.ts`, sibling route-to-route imports, and `main.ts` imports outside `app/`. Line-scoped `rfc-allow` comments and existing `allowedFiles`/`allowedDirs` remain supported.
- `mode: 'audit'` emits non-blocking `warnings`; `mode: 'enforce'` emits deterministic `file:line` `violations` and fails `lint` with exit code `1` (`422` response).

### Curated Landing README Policy (`#159`)

`directoryLandingReadmes: true` keeps legacy behavior under `lint.structure.mode`; passing an object enables policy overrides and explicit `mode`:

- Applicable directories: configured curated docs/hub roots (`docs`, `rfcs`, `adr`, `adrs`, `decisions`) with at least two navigable entries and Markdown descendants, plus workspace package roots (`packages/<pkg>/package.json`).
- Excluded by default: assets/static folders (`assets`, `images`, `img`, `fonts`, `icons`, `media`), generated/build directories (`dist*`, `coverage`, `generated`), `__tests__`, and `__fixtures__`; trivial one-file folders are skipped. Add repo-specific patterns through `excludeDirs`.
- Exemptions require a non-empty reason: `{ path: 'docs/generated', reason: '...', sunsetIssue?: '#123' }`. Blank reasons do not suppress findings.
- Use `mode: 'audit'` for warn-first migration; `mode: 'enforce'` fails `lint`; `off` disables the check.

---

## What Governance Checks Mechanically

1. **`build-once-gov lint` (AST, Structural & v2.49 Hygiene):**
   - `astRuleChecks.ts` & `strictHygieneChecks.ts`: `: any`, `@ts-*` suppressions, `as unknown as` double casts, forbidden framework imports (`--no-frameworks`), `navigator.*` / vendor TV leaks outside `platform/`, `store.getState()` outside `selectors/`, empty `catch {}`, `process.env` in `controllers/`, `TODO: implement` stubs, `!` assertions, inline `style=`, and raw `#hex` literals.
   - `structureCheck.ts`, `domainTypesCheck.ts`, `repoStaticChecks.ts`, `workflowDagCheck.ts`, `emptyDirCheck.ts`, `siblingPathCheck.ts`, `readabilityChecks.ts`, `spaTopologyCheck.ts`, `lint/v250/*`, and `lint/v249/*`: LOC ceilings, barrels, sibling shims, leaf domain `types`, `.nvmrc`, workflow DAG `needs:`, SPA src topology/import boundaries, landing READMEs, readability spans, and all 10 `v2.49` opt-in checks above.
2. **`build-once-gov rfc-score`:** Runs `lint` + regex patterns + dependency-cycle DAG checks (`madge`-style graph) + Markdown `max-words` (`3,500`) + `spec/product-spec.json` (`SPEC-*`) across `v2.49` (`98` rules: `33` AST, `3` file-metric, `6` pattern, `1` graph = `43` static mechanical + `55` semantic).
3. **Sibling Governance Commands:** `check-changeset`, `coverage-gate` (`80/75/80` + `coverageScopeAudit`), `check-doc-budget` (`2,500` default), `ticket-delivery`, `reconcile-ticket-status`, `reconcile-priority-score`, `audit-repo-hygiene`.

---

## Stage-2 Self-Check & Round-Trip Fixed Points

### 1. Stage-2 Self-Hosting (`npm run lint:stage2`)

`npm run lint:stage2` enforces the compiler-bootstrapping invariant `Check_new(Source_new) = PASS`:

1. Compiles L0 `@build-once-spa/contracts`, `@build-once-spa/math`, and L1 `@build-once-spa/governance` (`dist/`).
2. Runs the freshly built `node packages/governance/bin/cli.mjs lint --root packages/governance/src --compact` against governance's own source tree.
3. Paired with the colocated unit test `packages/governance/src/lint/__tests__/stage2SelfLint.test.ts` so `test:unit` also verifies zero self-lint violations.

### 2. Ouroboros Example — Frozen L0 Contracts vs. Raw String Arrays

AST guards such as `looseStringDispatchCheck.ts`, `closedWorldDispatchCheck.ts`, and `requireClosedEnumGuard.ts` reject bare string-literal dispatch lists (e.g., `['emit', 'on', 'once', 'off']`) and unguarded string unions. Instead of exempting `packages/governance/src`, the canonical frozen enum-object `EVENT_BUS_METHOD` and guard `isEventBusMethod` live in L0 (`packages/contracts/src/events/enums.ts`), so L1 rules inspect L2 code using the same L0 contract they enforce.

### 3. Round-Trip Drift Example (`Validate(Generate()) = PASS`)

Whenever governance both **generates** an artifact and **validates** it later, maintaining two separate string literals creates silent drift:

- **Generator (`packages/governance/src/scaffolds/prTemplate.ts`):** `renderPrTemplate` emits `.github/PULL_REQUEST_TEMPLATE.md` during `repo sync`, including `- [ ] **Safety & Privacy (RFC-004 §3.2):** ...` under `Operational Readiness Checklist`.
- **Validator (`packages/governance/src/pr/operationalChecklistRules.ts`):** `UNIVERSAL_FLOOR_ITEMS` checks the `safety` item with `/\b(deterministic gates|publish safety|post-edit|release notes|ai-assisted)\b/i`.

If the generated template phrasing omits the tokens matched by the validator regex, a freshly synced PR template fails `check-changeset` out of the box. Deriving template prompts and validator patterns from a single source—and asserting `Validate(Generate()) = PASS` in unit tests—eliminates generator/validator drift mechanically.

---

## What Cannot Be Statically Checked (and Why)

- **Rendered Layout, Box Containment & Zero-FOUC (`RFC-005`):** CSS layout reflows, SVG `<text>` bounding-box escapes, `opacity: 0` stalled reveal cards, and pre-hydration FOUC only exist in a live DOM engine — verified by headless Chromium `test:e2e`, never regex.
- **Smart TV DRM, MSE & Device-Lab Recovery (`RFC-003 Section 2.8`):** EME session teardown, FairPlay certificate rotation, and buffer quota recovery require real runtime APIs and wire/hardware suites.
- **Cloud IAM Semantics & Live-Origin Parity (`RFC-002`, `RFC-003`, `RFC-001 Section 10.12`):** Beyond banning static `*` wildcards, real tenant isolation (`dynamodb:LeadingKeys`), apex/`www.` TLS cutovers, and `version.json` SHA deployment require CDK assertions and live ingress probes.
- **Agent Turn & Consent Boundaries (`RFC-004`, `RFC-007`):** Stopping at Zone 2, emitting `Running/Why/Result/Next` progress, and avoiding premature Done claims occur during live agent execution — enforced by harness hooks, `AGENTIC_KILL_SWITCH`, and `@build-once-spa/agentic`.
- **Architectural & Pedagogical Quality (`RFC-001`, `RFC-004`):** Problem-first prose, Goodhart audits, domain decomposition boundaries, and UX craft require human judgment backed by non-blocking `--ai-advisory`.

---

## Where to Go Next

- **Governance Hub:** [Packages / Governance README →](../../packages/governance/README.md)
- **Full Schema Contract:** [Governance Config Data Contract →](./governance-config-contract.md)
- **AI Context Contract:** [Portable AI Context Contract →](./agentic-context-contract.md)
