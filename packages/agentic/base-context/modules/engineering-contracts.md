---
description: Strict typing, modularity, explicit data contracts, and fail-fast hygiene baseline
---

# engineering-contracts

<!-- rule:RFC-001-ATOMIC-TASK-EFFORT-CAP -->
## RFC-001-ATOMIC-TASK-EFFORT-CAP (SHOULD) — Enforce configurable Composite Blast-Radius Ladder (<= 3 pts, 1-2 repos, <= 8 ACs) and 30-day PR-Budget Calibration Loop
- **Why:** Single-axis 1-day task estimates let multi-repo or high-AC issues slip into oversized PRs while lacking a feedback loop when type:task PRs repeatedly exceed the 750-LOC PR budget.
- **Fix:** Keep Task/Bug tickets <= 3 effort points (S/M), 1-2 repos, and <= 8 ACs; split Story-scope (TASK_EXCEEDS_SOFT_CAP) or Epic-scope (TASK_SHOULD_BE_EPIC) items, investigate TASK_SIZING_CALIBRATION_DRIFT (>20% rolling 30d type:task PRs >750 LOC or chore:large-diff-approved), or document ## Indivisible Rationale (reason, owner, review/expiry); run warn-first via @build-once-spa/governance ticket-create-validate / reusable-ticket-sync.yml.
- **Examples:** `examples/rfc-001-readability-and-gates.md#rfc-001-atomic-task-effort-cap`

<!-- rule:RFC-001-BACKWARDS-COMPAT-ADDITIVE -->
## RFC-001-BACKWARDS-COMPAT-ADDITIVE (MUST) — Backwards Compatibility, Additive Evolution & Deprecation Discipline
- **Why:** Unannounced breaking changes break downstream apps, while zombie @deprecated exports still imported internally and unbounded shims accumulate permanent dead weight.
- **Fix:** Prefer additive optional fields/defaults first; migrate all in-repo callers before marking an export @deprecated; and annotate every external @deprecated shim with 'Use <Replacement> instead' plus 'sunset: <semver|YYYY-MM-DD>' or 'tracking: #<issue>'.
- **Examples:** `examples/rfc-001-readability-and-gates.md#rfc-001-backwards-compat-additive`

<!-- rule:RFC-001-BUG-REGRESSION-TEST -->
## RFC-001-BUG-REGRESSION-TEST (SHOULD) — Include a fail-before-patch / pass-after-patch regression test acceptance criterion on bug tickets
- **Why:** Fixing a bug without adding a regression test verified to fail before the patch leaves the exact defect class exposed to silent re-introduction in future refactors.
- **Fix:** Add an explicit regression-test Acceptance Criterion to the bug ticket, verify the new test fails on the unpatched build and passes after the fix (or document why deterministic pre-patch reproduction is infeasible with compensating checks).
- **Examples:** `examples/rfc-001-readability-and-gates.md#rfc-001-bug-regression-test`

<!-- rule:RFC-001-CLEAN-NPM-TARBALL -->
## RFC-001-CLEAN-NPM-TARBALL (MUST) — Enforce fail-closed package.json files allowlists, publish condition stripping, and clean npm tarballs
- **Why:** Including raw src/ in files leaks unit tests, __fixtures__, internal helpers, and ~40%+ dead payload into published npm tarballs.
- **Fix:** Remove raw src/ from non-private files arrays, add negative !dist/** exclusions for tests/fixtures/maps, strip dev conditions during publish staging, and verify npm pack --dry-run --json.
- **Examples:** `examples/rfc-001-readability-and-gates.md#rfc-001-clean-npm-tarball`

<!-- rule:RFC-001-CLOSED-LITERAL-BOUNDARY -->
## RFC-001-CLOSED-LITERAL-BOUNDARY (MUST) — Classify scattered runtime literals across 5 ordered classes and 2 explicit boundary exemptions with 100.0% zero-silent-drop AST literal accounting
- **Why:** Unclassified inline literals recreate untyped protocols, brittle DOM selectors, magic configs, and inconsistent diagnostics, while naive ban-all-literals checks create noise on language primitives and SSOT catalogs.
- **Fix:** Lift scattered literals into frozen L0 SSOT catalogs, coupled error/telemetry registries, or *_DEFAULTS config objects while keeping STRUCTURAL_OR_SSOT and LANGUAGE_PRIMITIVE literals exempt under 100% AST census accounting.
- **Examples:** `examples/rfc-001-arch-and-types.md#rfc-001-closed-literal-boundary`

<!-- rule:RFC-001-COVERAGE-SCOPE-COMPLETENESS -->
## RFC-001-COVERAGE-SCOPE-COMPLETENESS (MUST) — Require coverage.includes to cover every active non-CLI source root
- **Why:** Omitting active non-CLI directories from `coverage.includes` lets whole modules drop to 0% test coverage while global coverage thresholds still report green.
- **Fix:** Include every active non-CLI source root under `sourceRoots` in `coverage.includes` so omitted directories fail closed unless explicitly documented.
- **Examples:** `examples/rfc-001-readability-and-gates.md#rfc-001-coverage-scope-completeness`

<!-- rule:RFC-001-DELIVERY-LIFECYCLE-FSM -->
## RFC-001-DELIVERY-LIFECYCLE-FSM (MUST) — Deterministic 5-state CI-driven ticket delivery lifecycle FSM & closed-loop AI supervision (Advisory)
- **Why:** Conflating 'PR opened with remote CI running' and 'all required remote CI checks green + CLEAN mergeability' causes agents and authors to report unverified PRs as Ready for Review; post-merge, native Closes #N marks issues Done before post-merge CI, publishing, live-origin, or required human verification tiers succeed, creating false-Done tickets and causing AI coding agents to hallucinate production completion; meanwhile, failing PR merges on transient tracker API/token errors blocks engineering velocity when scheduled fail-closed reconciliation already self-heals drift.
- **Fix:** Separate pre-merge PR states into delivery:pr-checks-running (local verified, pushed, remote CI running) and delivery:ready-for-review (all required remote CI checks finished green + CLEAN mergeability -> ready for human review/merge), notify at every transition (PR Opened · Local Verified · Remote CI Running -> Remote CI Failed / Ready for Review · Remote CI Green & Mergeable), wire CI event-driven delivery:* state transitions via @build-once-spa/governance (ticket-delivery + GitHub Actions workflow scaffolds) enforcing single-label mutual exclusion, auto-reopening on failure, stamping delivery:live-verified only after the terminal gate and configured verification floor pass, keeping PR policy validation and scheduled reconciliation (drift-audit, delivery-status-sync, priority-score-sync, board-upsert) fail-closed while making synchronous PR-time tracker mutations (ticket-delivery, parent-rollup) fail-open (continue-on-error: true) with ::warning:: + $GITHUB_STEP_SUMMARY.
- **Examples:** `examples/rfc-001-readability-and-gates.md#rfc-001-delivery-lifecycle-fsm`

<!-- rule:RFC-001-DETERMINISTIC-MODULE-PLACEMENT -->
## RFC-001-DETERMINISTIC-MODULE-PLACEMENT (MUST) — Enforce deterministic 5-axis module and package placement across lifecycle partitions and runtime contracts
- **Why:** Misplaced modules, generic utility buckets, and cross-domain asset sprawl bloat production bundles, cause runtime import failures, and weaken package cohesion.
- **Fix:** Place modules using the 5-axis protocol (lifecycle, runtime contract, DAG LCA, minimal hull, cohesion), ban generic buckets, and co-locate domain assets via dependency-inverted providers.
- **Examples:** `examples/rfc-001-readability-and-gates.md#rfc-001-deterministic-module-placement`

<!-- rule:RFC-001-DOC-WORD-BUDGET -->
## RFC-001-DOC-WORD-BUDGET (SHOULD) — Keep individual authored Markdown files <= 1,750 words soft (<= 3,500 hard)
- **Why:** Multi-thousand-word monolithic Markdown files overwhelm human working memory, bloat AI context tokens, and evade line-count checks via long unwrapped paragraphs.
- **Fix:** Split oversized Markdown files into a concise hub README.md linked to focused sub-chapters (<= 1,750 words each) with Where to Go Next footers.
- **Examples:** `examples/rfc-001-readability-and-gates.md#rfc-001-doc-word-budget`

<!-- rule:RFC-001-DOMAIN-TYPE-MODULES -->
## RFC-001-DOMAIN-TYPE-MODULES (SHOULD) — Place shared feature/domain contracts in leaf-only types.ts or types/ modules
- **Why:** Scattering interfaces across implementation files or inventing ad-hoc `*Types.ts` names causes circular imports and inconsistent module discovery, while empty mandatory `types.ts` files add boilerplate.
- **Fix:** Consolidate shared folder contracts into a pure leaf-only `<folder>/types.ts` (or `<folder>/types/` above 150 LOC), re-export via `<folder>/index.ts`, and retire ad-hoc `*Types.ts` filenames.
- **Examples:** `examples/rfc-001-readability-and-gates.md#rfc-001-domain-type-modules`

<!-- rule:RFC-001-ECOSYSTEM-PROPAGATION-MATRIX -->
## RFC-001-ECOSYSTEM-PROPAGATION-MATRIX (SHOULD) — 6-Class Ecosystem Propagation Matrix for Non-Trivial Changesets (Advisory)
- **Why:** Limiting cross-repo propagation strictly to breaking API changes lets UX shifts, new capabilities, packaging boundaries, governance rules, and recurring error classes silently drift across docs, demos, portfolio, and downstream consumers.
- **Fix:** Classify the changeset against the 6 Propagating Changeset Classes (RFC-001 Section 10.11) and propagate updates across affected docs, demos, portfolio cards, RFCs, CI workflows, or downstream consumers.
- **Examples:** `examples/rfc-001-readability-and-gates.md#rfc-001-ecosystem-propagation-matrix`

<!-- rule:RFC-001-EXPLICIT-DATA-CONTRACTS -->
## RFC-001-EXPLICIT-DATA-CONTRACTS (SHOULD) — Explicit Configuration & Data Contracts for Configurable Packages and CLIs (Advisory)
- **Why:** Shipping configurable abstractions with only a single usage snippet hides defaults, merge behavior, and failure modes, forcing consumers and AI agents to inspect internal source files and causing silent misconfiguration.
- **Fix:** Add a source-verified Configuration & Data Contract section to the package README.md documenting schema fields, defaults, merge rules, resolution precedence, preset expansions, CLI flags/env vars/exit codes, and exported interfaces.
- **Examples:** `examples/rfc-001-readability-and-gates.md#rfc-001-explicit-data-contracts`

<!-- rule:RFC-001-EXPLICIT-PACKAGE-BOUNDARIES -->
## RFC-001-EXPLICIT-PACKAGE-BOUNDARIES (MUST) — Mandate explicit package.json exports and forbid wildcard "./*" catch-all exports
- **Why:** Catch-all "./*" exports expose internal compiled dist/ files, defeat encapsulation, and turn internal file refactors into breaking changes.
- **Fix:** Declare explicit public subpaths in package.json exports and remove wildcard "./*" / "./**" entries.
- **Examples:** `examples/rfc-001-arch-and-types.md#rfc-001-explicit-package-boundaries`

<!-- rule:RFC-001-GRANULAR-COLOCATED-UNIT-TESTS -->
## RFC-001-GRANULAR-COLOCATED-UNIT-TESTS (MUST) — Enforce 1:1 co-located __tests__/<module>.test.ts mirroring under sourceRoots
- **Why:** Leaving behavioral source modules without a mirrored `<dir>/__tests__/<module>.test.ts` file hides missing unit test coverage while top-level `tests/` alone obscures per-module ownership.
- **Fix:** Add a behavioral `<dir>/__tests__/<module>.test.ts` unit test for every non-exempt module under `sourceRoots` (deterministic exemptions: `index.ts`, `types.ts`, `types/*.ts`, `*.d.ts`, `main.ts`, pure static `*Data.ts`/`*Styles.ts` catalogs with zero functions/classes, plus `allowedFiles`/`allowedDirs`).
- **Examples:** `examples/rfc-001-readability-and-gates.md#rfc-001-granular-colocated-unit-tests`

<!-- rule:RFC-001-GRANULAR-SUBPATH-IMPORTS -->
## RFC-001-GRANULAR-SUBPATH-IMPORTS (MUST) — Mandate narrowest-subpath imports, strict import type, and ban all wildcard namespace imports, wildcard re-exports, and intra-slice self-barrel imports
- **Why:** Root-barrel imports, wildcard namespace imports (`import * as ns`), wildcard re-exports (`export *` / `export type *` on both local `./`/`../`/`#` barrels and external packages), runtime imports of type-only contracts, and intra-slice self-barrel imports (`./index.ts`) cause >20 KB gzip bundle bloat, silent public API leakage, symbol collisions, transitive compiler graph bloat, and circular initialization pressure.
- **Fix:** Import from the narrowest declared `package.json` `exports` subpath (`prefer-subpath-import`), replace `import * as ns` and all `export * from '...'` / `export type * from '...'` re-exports (both local `./`/`../`/`#` barrels and external packages) with explicit named `export { ... }` / `export type { ... }` declarations (`no-namespace-import` / `no-wildcard-reexport`, honoring import allowlists like `node:*` and `typescript`), enforce `import type` for type-only symbols (`strict-type-only-imports`), and import direct sibling files (`./foo.ts`) intra-slice while preserving `features/<name>/index.ts` barrels for cross-feature boundaries (`no-self-barrel-import`).
- **Examples:** `examples/rfc-001-readability-and-gates.md#rfc-001-granular-subpath-imports`

<!-- rule:RFC-001-HIGH-SIGNAL-DOCS -->
## RFC-001-HIGH-SIGNAL-DOCS (SHOULD) — Problem-first, cold-start accessible, quantitative, and stack-fresh documentation
- **Why:** Solution-first, jargon-heavy, unquantified, or stale docs hide why constraints exist and cause cold visitors and new contributors to bounce.
- **Fix:** Lead with the concrete problem and Before-vs-After quantitative framing, include populated cold-start defaults and boundary proofs, co-locate each rule's example link directly inside its owning rule section (never dumped in a top-of-page preamble strip), and keep OIDC/App onboarding docs fresh with stack changes.
- **Examples:** `examples/rfc-001-readability-and-gates.md#rfc-001-high-signal-docs`

<!-- rule:RFC-001-LAZY-NON-ENTRY-ROUTES -->
## RFC-001-LAZY-NON-ENTRY-ROUTES (MUST) — Code-split non-entry SPA routes with dynamic import() when >= 4 routes exist and warn when > 6 loaders share one barrel
- **Why:** Eagerly importing all non-entry SPA routes bloats the initial entry bundle, slows cold boot on constrained devices, and forces users to download code for unvisited views.
- **Fix:** Keep only eagerEntryRoutes (e.g. ['home']) as static imports, convert non-entry route views to () => import('./routes/...') dynamic loaders, and split route-loader barrels exceeding 6 entries.
- **Examples:** `examples/rfc-001-arch-and-types.md#rfc-001-lazy-non-entry-routes`

<!-- rule:RFC-001-LIVING-PACKAGE-DOCS-SYNC -->
## RFC-001-LIVING-PACKAGE-DOCS-SYNC (SHOULD) — Keep package and site READMEs synchronized with current public exports and valid links
- **Why:** Package READMEs drifted behind newly shipped exports and renamed symbols, confusing human and AI consumers.
- **Fix:** Update affected README/DEMO symbol tables and links in the same PR as public API or subpath changes.
- **Examples:** `examples/rfc-001-readability-and-gates.md#rfc-001-living-package-docs-sync`

<!-- rule:RFC-001-MAXIMAL-UNIVERSAL-PORT-KERNEL -->
## RFC-001-MAXIMAL-UNIVERSAL-PORT-KERNEL (MUST) — Maximize vendor-neutral L0 port kernels with opaque IDs and execution-boundary descriptors (no UI provider branching or adapter NotImplemented stubs)
- **Why:** Thin vendor-leaking wrappers force UI layers to hardcode provider-specific parameters and branch on backend identity, while bloated vendor unions or NotImplemented stubs break substitutability.
- **Fix:** Define a canonical L0 port with opaque IDs and explicit execution-boundary descriptors, implement it across every peer adapter, and remove UI provider-identity branches and adapter NotImplemented stubs.
- **Examples:** `examples/rfc-001-arch-and-types.md#rfc-001-maximal-universal-port-kernel`

<!-- rule:RFC-001-MODULARITY-CEILING -->
## RFC-001-MODULARITY-CEILING (MUST) — Enforce file modularity target (<=150 LOC) and hard ceiling
- **Why:** Oversized modules mix unrelated responsibilities, strain reviewer working memory, increase merge conflicts, and resist isolated unit testing.
- **Fix:** Target <=150 LOC per file and strictly enforce hard LOC ceilings by extracting cohesive helpers, types, or sub-workflows into sibling modules.
- **Examples:** `examples/rfc-001-arch-and-types.md#rfc-001-modularity-ceiling`

<!-- rule:RFC-001-NO-COVERAGE-AUTOUPDATE -->
## RFC-001-NO-COVERAGE-AUTOUPDATE (MUST) — Forbid auto-mutating coverage thresholds (`autoUpdate: true`)
- **Why:** Auto-updating coverage config silently mutates thresholds during local runs instead of enforcing explicit reviewable safety floors.
- **Fix:** Remove `autoUpdate: true` and declare explicit `min-lines`, `min-branches`, and `min-funcs` constants.
- **Examples:** `examples/rfc-001-readability-and-gates.md#rfc-001-no-coverage-autoupdate`

<!-- rule:RFC-001-NO-CYCLES -->
## RFC-001-NO-CYCLES (MUST) — Enforce strictly acyclic workspace package and module dependency graphs (DAG)
- **Why:** Circular dependencies between packages or modules break topological npm publishing, cause undefined runtime exports, and tangle architectural layers.
- **Fix:** Extract shared types or pure helpers into a lower-layer package/module so all imports flow strictly downward in a DAG.
- **Examples:** `examples/rfc-001-arch-and-types.md#rfc-001-no-cycles`

<!-- rule:RFC-001-NO-DOUBLE-CAST -->
## RFC-001-NO-DOUBLE-CAST (MUST) — Forbid unsafe double casts (`as unknown as T`) outside boundary bridges
- **Why:** Double-casting bypasses structural type compatibility checks and hides schema mismatches at runtime.
- **Fix:** Introduce a runtime validator/type guard function returning `value is TargetType` instead of `as unknown as TargetType`.
- **Examples:** `examples/rfc-001-arch-and-types.md#rfc-001-no-double-cast`

<!-- rule:RFC-001-NO-EMPTY-CATCH -->
## RFC-001-NO-EMPTY-CATCH (MUST) — Forbid silent uncommented empty catch blocks
- **Why:** Empty `catch {}` blocks silently swallow outages, invalid tokens, and parse failures without telemetry or fallback visibility.
- **Fix:** Log at the appropriate severity (`warn`/`error`), rethrow a domain error, or add a concise inline comment explaining why ignoring is safe.
- **Examples:** `examples/rfc-001-arch-and-types.md#rfc-001-no-empty-catch`

<!-- rule:RFC-001-NO-INTERNAL-BARRELS -->
## RFC-001-NO-INTERNAL-BARRELS (MUST) — Ban internal-only index.ts barrel files not declared in package.json exports
- **Why:** Internal-only index.ts barrels create phantom transitive dependencies, obscure module cycles, and bloat tree-shaken bundles.
- **Fix:** Delete internal-only index.ts files and import directly from the owning leaf module or #* subpath; keep index.ts only for declared package.json exports.
- **Examples:** `examples/rfc-001-arch-and-types.md#rfc-001-no-internal-barrels`

<!-- rule:RFC-001-NO-NON-NULL -->
## RFC-001-NO-NON-NULL (MUST) — Forbid non-null assertion operator (!) outside tests
- **Why:** Postfix `!` assertions suppress strict null checking and risk runtime TypeErrors on undefined values.
- **Fix:** Replace `!` with explicit null/bounds guards or fallback defaults.
- **Examples:** `examples/rfc-001-arch-and-types.md#rfc-001-no-non-null`

<!-- rule:RFC-001-NO-ORPHAN-DEFERRED-MODULE -->
## RFC-001-NO-ORPHAN-DEFERRED-MODULE (MUST) — Require live production callers and domain-owned placement for boot-tier deferred modules
- **Why:** Orphan deferred modules and generic deferred/ buckets accumulate dead code, hide unshipped features, and break domain ownership.
- **Fix:** Move deferred modules into domain-owned feature directories and ensure each #deferred/* or *.lazy.ts entry has a live production caller in src/.
- **Examples:** `examples/rfc-001-arch-and-types.md#rfc-001-no-orphan-deferred-module`

<!-- rule:RFC-001-NO-REFLECT-ANY-ESCAPE -->
## RFC-001-NO-REFLECT-ANY-ESCAPE (MUST) — Forbid Reflect.get/set/construct and object-typed widening wrappers used to bypass DOM/WebIDL type checks
- **Why:** Using Reflect.get({ ... }) or const holder: object = el to launder DOM/WebIDL types disables TypeScript property and brand checks, masking runtime TypeErrors until browser execution.
- **Fix:** Declare HTMLElementTagNameMap entries for custom elements and narrow dynamic inputs using instanceof or quarantined domGuards helpers.
- **Examples:** `examples/rfc-001-arch-and-types.md#rfc-001-no-reflect-any-escape`

<!-- rule:RFC-001-NO-SIBLING-REPO-PATHS -->
## RFC-001-NO-SIBLING-REPO-PATHS (MUST) — Forbid hardcoded relative or workstation sibling-repository paths in authored scripts, configs, and workflows
- **Why:** Hardcoded sibling-repo paths work only on one developer checkout and fail immediately in CI runners or other machines while bypassing published package contracts.
- **Fix:** Replace ../<sibling>/... or workstation paths with declared package dependencies and package-resolved CLI invocations (`npx <cli>` / config paths), or document explicit local-only scripts in `lint.siblingPaths.allowedFiles`.
- **Examples:** `examples/rfc-001-readability-and-gates.md#rfc-001-no-sibling-repo-paths`

<!-- rule:RFC-001-NO-SIBLING-SHIMS -->
## RFC-001-NO-SIBLING-SHIMS (MUST) — Forbid duplicate sibling shims (foo.ts alongside foo/)
- **Why:** Keeping both `foo.ts` and `foo/index.ts` splits module ownership and confuses TypeScript resolution.
- **Fix:** Consolidate `foo.ts` exports into `foo/index.ts` and delete the sibling shim.
- **Examples:** `examples/rfc-001-arch-and-types.md#rfc-001-no-sibling-shims`

<!-- rule:RFC-001-NO-SYNONYM-ALIASES -->
## RFC-001-NO-SYNONYM-ALIASES (SHOULD) — Discourage pure identity type synonyms and 1:1 pass-through wrapper functions in downstream layers
- **Why:** Pure identity type synonyms and 1:1 pass-through wrappers inflate export surfaces, obscure canonical contracts, and add indirection without adaptation.
- **Fix:** Import and use the canonical shared type or function directly instead of re-exporting a renamed synonym or 1:1 pass-through wrapper.
- **Examples:** `examples/rfc-001-arch-and-types.md#rfc-001-no-synonym-aliases`

<!-- rule:RFC-001-NO-TEST-OR-MOCK-IN-PROD-BUNDLE -->
## RFC-001-NO-TEST-OR-MOCK-IN-PROD-BUNDLE (MUST) — Forbid test, mock, story, and fixture imports or emitted artifacts in production application bundles
- **Why:** Misclassified dependencies, barrel-hidden mock re-exports, runtime feature flags that defeat compile-time DCE, missing tsconfig test exclusions, and size-only budgets allow msw, mockServiceWorker.js, faker, and test fixtures to ship silently into production CDN bundles.
- **Fix:** Move mock/test packages to devDependencies, remove barrel-hidden mock exports, gate dev-only wiring behind compile-time constants (import.meta.env.DEV) or separate dev-sandbox entrypoints, exclude test/story globs from build tsconfig*.json, and run the post-build dist/ & bundle-manifest origin scanner before deploy.
- **Examples:** `examples/rfc-001-arch-and-types.md#rfc-001-no-test-or-mock-in-prod-bundle`

<!-- rule:RFC-001-ONE-CLASS-PER-FILE -->
## RFC-001-ONE-CLASS-PER-FILE (SHOULD) — Export at most one class per source module
- **Why:** One exported class per file preserves single responsibility and predictable file discovery.
- **Fix:** Move each exported class into its own dedicated module and re-export from `index.ts`.
- **Examples:** `examples/rfc-001-arch-and-types.md#rfc-001-one-class-per-file`

<!-- rule:RFC-001-PAIRED-GLOBAL-LISTENERS -->
## RFC-001-PAIRED-GLOBAL-LISTENERS (MUST) — Require every non-test window/document addEventListener to have paired cleanup or disposer
- **Why:** Unpaired window/document addEventListener calls leak global event handlers across SPA route transitions and Smart TV suspend/resume cycles; RFC-003 leaf-service suspend/beacon hooks remain valid when returning a disposer that calls removeEventListener.
- **Fix:** Pair every window/document addEventListener with removeEventListener, { signal }, or { once: true }, or return an explicit disposer function calling removeEventListener (preserving RFC-003 leaf-service suspend/beacon hooks).
- **Examples:** `examples/rfc-001-arch-and-types.md#rfc-001-paired-global-listeners`

<!-- rule:RFC-001-POST-DEPLOY-REGRESSION -->
## RFC-001-POST-DEPLOY-REGRESSION (MUST) — Mandatory post-merge main CI gate and post-deploy live-origin regression verification (Advisory)
- **Why:** Pre-merge PR checks only test isolated branch builds on localhost; without post-merge main gates and post-deploy live-origin SHA, fallback, and Chromium smoke checks, concurrent-PR coverage/budget drift, stale wrapper mirrors, CDN rewrite 404s, and production-only layout/asset regressions ship undetected.
- **Fix:** Wire a push-to-main merge gate plus a post-deploy workflow that polls <canonical-origin>/version.json until the merged source SHA matches, verifies deep-link HTML fallback, and runs headless Chromium smoke assertions (0 console/page errors, 0 HTTP >= 400 assets, hydrated DOM, 0px desktop/mobile overflow, and critical interactive/API probes).
- **Examples:** `examples/rfc-001-readability-and-gates.md#rfc-001-post-deploy-regression`

<!-- rule:RFC-001-PR-DIFF-BUDGET -->
## RFC-001-PR-DIFF-BUDGET (SHOULD) — Keep authored Pull Requests <= 400 changed lines soft (<= 1,000 hard)
- **Why:** Oversized PRs degrade line-by-line review fidelity, increase rubber-stamping risk, and enlarge rollback blast radius.
- **Fix:** Slice multi-concern changes into small atomic PRs (1 sub-issue per PR) or document an explicit chore:large-diff-approved justification for indivisible mechanical migrations.
- **Examples:** `examples/rfc-001-readability-and-gates.md#rfc-001-pr-diff-budget`

<!-- rule:RFC-001-PREFER-ARROW-FUNCTIONS -->
## RFC-001-PREFER-ARROW-FUNCTIONS (SHOULD) — Prefer lexical arrow functions configured via continuous strictness domain with structural exceptions
- **Why:** Standard function declarations/expressions bind `this` dynamically at call sites, carry implicit `arguments`, and hoist out of source order.
- **Fix:** Use `const fn = (...) => ...` for pure functions and callbacks; preserve standard syntax only for `allowedCases` (classMethods, generators, overloads, assertsPredicates, explicitThisParam, legacyCompatGlobs) under `lint.functions.strictness`.
- **Examples:** `examples/rfc-001-readability-and-gates.md#rfc-001-prefer-arrow-functions`

<!-- rule:RFC-001-REAL-API-TEST-FIDELITY -->
## RFC-001-REAL-API-TEST-FIDELITY (MUST) — Require real-browser WebIDL smoke verification whenever unit tests stub native DOM/WebIDL host objects
- **Why:** Plain-JS mocks of WebIDL properties like ShadowRoot.adoptedStyleSheets pass unit tests while throwing TypeError in real Chromium when CSSStyleSheet instances are required.
- **Fix:** Pair unit tests touching WebIDL host objects with a headless Chromium smoke gate asserting zero pageerror/console.error events and genuine CSSStyleSheet instances.
- **Examples:** `examples/rfc-001-readability-and-gates.md#rfc-001-real-api-test-fidelity`

<!-- rule:RFC-001-REGEX-CONSTANTS-AND-STATELESS-FLAGS -->
## RFC-001-REGEX-CONSTANTS-AND-STATELESS-FLAGS (MUST) — Hoist repeated or non-trivial domain regexes into named constants and ban stateful /g or /y module-level regexes without lastIndex reset or matchAll
- **Why:** Re-compiling non-trivial or repeated regexes inside functions and loops obscures domain intent and allocates needlessly, while module-level /g or /y regexes retain mutable lastIndex state across .test()/.exec() calls and cause alternating true/false Heisenbugs.
- **Fix:** Hoist repeated or non-trivial domain regexes into named module-level constants without /g or /y flags; when global matching is required, use String.prototype.matchAll() or construct a fresh RegExp / reset regex.lastIndex = 0 before each .test() or .exec().
- **Examples:** `examples/rfc-001-readability-and-gates.md#rfc-001-regex-constants-and-stateless-flags`

<!-- rule:RFC-001-RUNTIME-ENGINE-HYGIENE -->
## RFC-001-RUNTIME-ENGINE-HYGIENE (MUST) — Enforce 3-Class Build & Runtime Engine Selection Policy across engines, devEngines, .nvmrc, CI floor tests, and browser/edge target hygiene
- **Why:** Conflating published runtime `engines` with repo `devEngines`, pinning odd-major Node floors, skipping CI floor tests, or leaking `node:*` imports into browser/edge packages breaks downstream installs and runtime compatibility.
- **Fix:** Classify each package as Class A (Browser/Edge/Isomorphic), Class B (Node CLI/Plugin/Server), or Class C (Private App/Root); separate `engines` from `devEngines` + `.nvmrc`, use tested even-LTS floors, ban `node:*` in Class A, and justify floor bumps via native APIs or polyfill removal.
- **Examples:** `examples/rfc-001-readability-and-gates.md#rfc-001-runtime-engine-hygiene`

<!-- rule:RFC-001-SELECTOR-ONLY-STATE -->
## RFC-001-SELECTOR-ONLY-STATE (MUST) — Read application state exclusively through selectors
- **Why:** Direct nested `store.getState().a.b` access couples views and controllers to internal store shapes.
- **Fix:** Extract an atomic `select<Slice>(state)` helper in `selectors/` and call it with `store.getState()`.
- **Examples:** `examples/rfc-001-arch-and-types.md#rfc-001-selector-only-state`

<!-- rule:RFC-001-SEMANTIC-READABILITY -->
## RFC-001-SEMANTIC-READABILITY (SHOULD) — Enforce §7.5 visual phase spacing and exported contract JSDoc
- **Why:** Dense walls of statements and undocumented exported interfaces slow code review and obscure failure preconditions.
- **Fix:** Insert single blank lines between Guard, Setup, Compute, and Return phases and add concise intent-level JSDoc above exported interfaces.
- **Examples:** `examples/rfc-001-readability-and-gates.md#rfc-001-semantic-readability`

<!-- rule:RFC-001-SHARED-CORE-HARNESS-FIRST -->
## RFC-001-SHARED-CORE-HARNESS-FIRST (SHOULD) — Author reusable capabilities in a consumer-agnostic shared core, verify in an isolated reference harness, then fan out to consumers
- **Why:** Building reusable capabilities directly inside a downstream app couples shared contracts to app-specific routing/state and pushes integration coverage onto slow, flaky full-app test suites, while shipping shared libraries without an isolated harness hides boundary leaks until consumer release.
- **Fix:** Extract the reusable contract into a consumer-agnostic shared core, prove it inside an isolated reference harness without consumer imports or harness leakage into production bundles, then release and wire thin consumer adapters topologically.
- **Examples:** `examples/rfc-001-readability-and-gates.md#rfc-001-shared-core-harness-first`

<!-- rule:RFC-001-SINGLE-LIFECYCLE-OWNER -->
## RFC-001-SINGLE-LIFECYCLE-OWNER (MUST) — Enforce single lifecycle ownership without self-referential TDZ initializers or inverted boot-pipeline teardown
- **Why:** Self-referential initializer TDZ closures (const x = fn({ ... x ... })) throw ReferenceError at runtime or bind stale references, while inverted parent boot-pipeline teardown or duplicate pagehide -> dispose() inside createSpaBootPipeline phases races teardown and leaks handles.
- **Fix:** Separate config/controller creation from callback wiring to avoid TDZ self-references, and register phase cleanup through createSpaBootPipeline's onDispose hook instead of calling parent dispose() or adding duplicate pagehide -> dispose() listeners.
- **Examples:** `examples/rfc-001-arch-and-types.md#rfc-001-single-lifecycle-owner`

<!-- rule:RFC-001-SOUND-TYPE-GUARDS -->
## RFC-001-SOUND-TYPE-GUARDS (MUST) — Ban partial-field value is T predicates, as* domain coercion shims, and *Like duck-type clones in favor of sound guards, parse* parsers, and *Port DI boundaries
- **Why:** Partial-field type predicates, as* coercion shims, and *Like duck-type clones let malformed runtime values bypass TypeScript narrowing and cause silent contract drift or missing-property failures.
- **Fix:** Replace partial predicates with full-field is* predicates or parse* boundary parsers, replace as* coercion helpers with parse*, canonical ID lookup, or Pick<T, ...>, and replace *Like clones (except ArrayLike) with canonical imports, Pick<T, ...>, or *Port DI interfaces.
- **Examples:** `examples/rfc-001-arch-and-types.md#rfc-001-sound-type-guards`

<!-- rule:RFC-001-SPA-SRC-TOPOLOGY -->
## RFC-001-SPA-SRC-TOPOLOGY (MUST) — Enforce the opt-in feature-first browser SPA src/ topology and entry barrels
- **Why:** Browser SPAs without one closed src/ topology scatter entry, binders, renderers, styles, and domain code across competing root directories and ad-hoc files, forcing contributors to guess placement and breaking change locality.
- **Fix:** For opted-in SPA roots, keep only app/, routes/, features/, components/, shared/ (+ optional assets/, __tests__/, __fixtures__/) and root index.ts + main.ts, require per-route/per-feature index.ts barrels, or configure documented allowedRootDirs/allowedRootFiles/rfc-allow exceptions with a linked sunset issue (mode off -> audit -> enforce).
- **Examples:** `examples/rfc-001-readability-and-gates.md#rfc-001-spa-src-topology`

<!-- rule:RFC-001-STRICT-TSCONFIG -->
## RFC-001-STRICT-TSCONFIG (MUST) — Enforce strictest TypeScript compiler flags in tsconfig.json
- **Why:** Strict compiler flags (`strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noImplicitReturns`, `noPropertyAccessFromIndexSignature`, `verbatimModuleSyntax`) catch boundary defects statically, while workspace `customConditions` inheritance and local `apps/<app>/tsconfig.json` files keep live source resolution and IDE discoverability aligned.
- **Fix:** Enable every required strict flag in `tsconfig.json` compilerOptions, inherit workspace source `customConditions` in app/test tsconfigs when packages export a source condition, and provide a local `apps/<app>/tsconfig.json` for every `apps/<app>/` directory containing `.ts` files.
- **Examples:** `examples/rfc-001-arch-and-types.md#rfc-001-strict-tsconfig`

<!-- rule:RFC-001-TICKET-AND-BOARD-HYGIENE -->
## RFC-001-TICKET-AND-BOARD-HYGIENE (MUST) — Ticket-first PR linkage, delivery board status parity, and ROI/Effort priority score
- **Why:** Ticketless PRs, hand-edited board columns, and ungrounded priority scores break traceability, FSM parity, and backlog ordering.
- **Fix:** Link every PR to an atomic issue (Closes/Refs #N; human-only exemptions), keep delivery:* labels as single source of truth via reconcile-ticket-status, and order by computed Priority Score (ROI/effort) with documented overrides.
- **Examples:** `examples/rfc-001-readability-and-gates.md#rfc-001-ticket-and-board-hygiene`

<!-- rule:RFC-001-TOTAL-COUPLED-REGISTRIES -->
## RFC-001-TOTAL-COUPLED-REGISTRIES (MUST) — Enforce total coupled registries and closed-world domain closure across paired tables with zero silent fallback
- **Why:** Uncoupled string keys across paired tables (routes vs viewRegistry, navItems vs routes), duplicated >=2-file discriminants/object shapes, bare string keys ('force-update': ...) in Record<ClosedEnum, T> maps, or loose Record<string, Reducer> + raw dispatch literals pass tsc when entries drift and mask miswired handlers.
- **Fix:** Use cohesive fusion, a shared <TKey extends string> span with assertAllKeysCovered, or frozen L0 enum-objects + createEnumGuard/createEnumParser + closed-world Record<ClosedEnum, ...> using computed [ENUM.KEY] property keys instead of bare string keys (swept bottom-up L0->L1->L2 after an AST scan); keep standard DOM/HTML/CSS tokens, one-off UI prose, and test mocks inline.
- **Examples:** `examples/rfc-001-arch-and-types.md#rfc-001-total-coupled-registries`

<!-- rule:RFC-001-TS-NO-ANY -->
## RFC-001-TS-NO-ANY (MUST) — Forbid explicit TypeScript any keyword
- **Why:** Explicit `any` disables TypeScript boundary checks and lets silent runtime type defects propagate across packages.
- **Fix:** Replace `any` with `unknown` plus a runtime type guard or an explicit interface contract.
- **Examples:** `examples/rfc-001-arch-and-types.md#rfc-001-ts-no-any`

<!-- rule:RFC-001-TS-NO-SUPPRESSION -->
## RFC-001-TS-NO-SUPPRESSION (MUST) — Forbid @ts-ignore, @ts-expect-error, and @ts-nocheck directives
- **Why:** Compiler suppression directives mask real contract regressions and break strict cross-package compilation.
- **Fix:** Remove the `@ts-*` directive and fix the underlying type signature or narrow the value with a type guard.
- **Examples:** `examples/rfc-001-arch-and-types.md#rfc-001-ts-no-suppression`

<!-- rule:RFC-001-UI-CRAFT-POLISH -->
## RFC-001-UI-CRAFT-POLISH (SHOULD) — Cinema-Grade UI Craft, Adaptive Navigation & Visual Polish (Advisory)
- **Why:** Mechanically passing apps still read as prototypes when desktop sidebars stay permanently expanded, heroes are boxed in neon borders, or developer telemetry clutters the consumer home viewport.
- **Fix:** Use adaptive top/rail/bottom navigation, full-bleed multi-stop hero scrims, neutral #0b0c10 surfaces with one accent color, monochrome SVG icons, and progressive disclosure.
- **Examples:** `examples/rfc-001-readability-and-gates.md#rfc-001-ui-craft-polish`

<!-- rule:RFC-001-WORKFLOW-STAGE-DAG -->
## RFC-001-WORKFLOW-STAGE-DAG (MUST) — Require dependency-ordered fail-closed workflow stage DAGs across providers, stages, and automation
- **Why:** Multi-step workflows relying on convention, UI ordering, or provider defaults let expensive or side-effecting stages run before prerequisite correctness gates pass and deploy/preview/publish/mutate after failures (evidence: parallel PR gate jobs, deploy workflows bypassing typecheck/lint/test, preview/deploy races, post-deploy continue-on-error).
- **Fix:** Express stage dependencies with native needs/stages/requires/depends_on or fail-fast awaited orchestration; gate build/test/deploy/post-deploy/downstream edges in order; remove continue-on-error/if: always()/allow_failure advancement from correctness paths (keep only labeled cleanup/rollback/report branches that still fail the run); combine or chain preview/deploy workflows behind successful gates; preserve parallel independent checks and artifact reuse; scope fast paths and approvals explicitly.
- **Examples:** `examples/rfc-001-readability-and-gates.md#rfc-001-workflow-stage-dag`

<!-- rule:RFC-001-WORKSPACE-DEP-AND-DIR-HYGIENE -->
## RFC-001-WORKSPACE-DEP-AND-DIR-HYGIENE (MUST) — Forbid undeclared workspace package imports and package.json-less ghost package directories
- **Why:** Undeclared workspace imports succeed only via monorepo hoisting and break isolated package installs, while package.json-less ghost directories pollute workspace globs and governance scans.
- **Fix:** Declare every imported @scope/pkg in the package's package.json (dependencies/peerDependencies for src, devDependencies for tests) and remove stale package.json-less directories under packages/.
- **Examples:** `examples/rfc-001-readability-and-gates.md#rfc-001-workspace-dep-and-dir-hygiene`

<!-- rule:RFC-001-ZERO-DEP-SHARED-CONTRACTS -->
## RFC-001-ZERO-DEP-SHARED-CONTRACTS (MUST) — Isolate cross-boundary and multi-consumer schemas in zero-dependency, isomorphic-pure Wave-0 contract packages
- **Why:** Coupling shared wire and domain types to runtime libraries, Node built-ins, or DOM APIs drags unwanted dependencies and side effects into browser, constrained-device, and serverless bundles, while copy-pasting types across repos causes silent contract drift.
- **Fix:** Extract cross-boundary or multi-consumer (>= 2) contracts into a Wave-0 package with zero runtime dependencies, sideEffects: false, explicit domain-scoped subpath exports, and only pure TypeScript types, discriminated unions, and as const tables; keep parsers and codecs in Wave-1+ packages.
- **Examples:** `examples/rfc-001-arch-and-types.md#rfc-001-zero-dep-shared-contracts`

<!-- rule:RFC-001-ZERO-PLATFORM-LEAK -->
## RFC-001-ZERO-PLATFORM-LEAK (MUST) — Isolate navigator.userAgent strictly inside platform/ modules
- **Why:** Reading `navigator.userAgent` in UI or business logic couples components to specific browsers/TVs and breaks SSR and testability.
- **Fix:** Read a declarative capability flag from `DeviceContext` (populated inside `platform/`) instead of `navigator.userAgent`.
- **Examples:** `examples/rfc-001-arch-and-types.md#rfc-001-zero-platform-leak`
