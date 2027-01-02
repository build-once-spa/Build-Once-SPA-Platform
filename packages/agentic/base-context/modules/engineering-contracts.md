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

<!-- rule:RFC-001-COVERAGE-SCOPE-COMPLETENESS -->
## RFC-001-COVERAGE-SCOPE-COMPLETENESS (MUST) — Require coverage.includes to cover every active non-CLI source root
- **Why:** Omitting active non-CLI directories from `coverage.includes` lets whole modules drop to 0% test coverage while global coverage thresholds still report green.
- **Fix:** Include every active non-CLI source root under `sourceRoots` in `coverage.includes`, remove `autoUpdate: true`, and declare explicit `min-lines`, `min-branches`, and `min-funcs` constants.
- **Examples:** `examples/rfc-001-readability-and-gates.md#rfc-001-coverage-scope-completeness`

<!-- rule:RFC-001-DELIVERY-LIFECYCLE-FSM -->
## RFC-001-DELIVERY-LIFECYCLE-FSM (MUST) — Deterministic 5-state CI-driven ticket delivery lifecycle FSM & closed-loop AI supervision (Advisory)
- **Why:** Conflating 'PR opened with remote CI running' and 'all required remote CI checks green + CLEAN mergeability' causes agents and authors to report unverified PRs as Ready for Review; post-merge, native Closes #N marks issues Done before post-merge CI, publishing, live-origin, or required human verification tiers succeed, creating false-Done tickets and causing AI coding agents to hallucinate production completion; meanwhile, failing PR merges on transient tracker API/token errors blocks engineering velocity when scheduled fail-closed reconciliation already self-heals drift.
- **Fix:** Separate pre-merge PR states into delivery:pr-checks-running (local verified, pushed, remote CI running) and delivery:ready-for-review (all required remote CI checks finished green + CLEAN mergeability -> ready for human review/merge), notify at every transition (PR Opened · Local Verified · Remote CI Running -> Remote CI Failed / Ready for Review · Remote CI Green & Mergeable), wire CI event-driven delivery:* state transitions via @build-once-spa/governance (ticket-delivery + GitHub Actions workflow scaffolds) enforcing single-label mutual exclusion, auto-reopening on failure, stamping delivery:live-verified only after the terminal gate and configured verification floor pass, keeping PR policy validation and scheduled reconciliation (drift-audit, delivery-status-sync, priority-score-sync, board-upsert) fail-closed while making synchronous PR-time tracker mutations (ticket-delivery, parent-rollup) fail-open (continue-on-error: true) with ::warning:: + $GITHUB_STEP_SUMMARY.
- **Examples:** `examples/rfc-001-readability-and-gates.md#rfc-001-delivery-lifecycle-fsm`

<!-- rule:RFC-001-DETERMINISTIC-MODULE-PLACEMENT -->
## RFC-001-DETERMINISTIC-MODULE-PLACEMENT (MUST) — Enforce deterministic 5-axis module and package placement across lifecycle partitions and runtime contracts
- **Why:** Misplaced modules, generic utility buckets, and cross-domain asset sprawl bloat production bundles, cause runtime import failures, and weaken package cohesion.
- **Fix:** Place modules via the 5-axis protocol, delete sibling shims into `foo/index.ts`, keep one exported class per file, consolidate folder contracts into `<folder>/types.ts`, and ban generic buckets.
- **Examples:** `examples/rfc-001-readability-and-gates.md#rfc-001-deterministic-module-placement`

<!-- rule:RFC-001-DOC-WORD-BUDGET -->
## RFC-001-DOC-WORD-BUDGET (SHOULD) — Keep individual authored Markdown files <= 1,750 words soft (<= 3,500 hard)
- **Why:** Multi-thousand-word monolithic Markdown files overwhelm human working memory, bloat AI context tokens, and evade line-count checks via long unwrapped paragraphs.
- **Fix:** Split oversized Markdown files into a concise hub README.md linked to focused sub-chapters (<= 1,750 words each) with Where to Go Next footers.
- **Examples:** `examples/rfc-001-readability-and-gates.md#rfc-001-doc-word-budget`

<!-- rule:RFC-001-EXPLICIT-DATA-CONTRACTS -->
## RFC-001-EXPLICIT-DATA-CONTRACTS (SHOULD) — Explicit Configuration & Data Contracts for Configurable Packages and CLIs (Advisory)
- **Why:** Shipping configurable abstractions with only a single usage snippet hides defaults, merge behavior, and failure modes, forcing consumers and AI agents to inspect internal source files and causing silent misconfiguration.
- **Fix:** Add a source-verified Configuration & Data Contract section to the package README.md documenting schema fields, defaults, merge rules, resolution precedence, preset expansions, CLI flags/env vars/exit codes, and exported interfaces.
- **Examples:** `examples/rfc-001-readability-and-gates.md#rfc-001-explicit-data-contracts`

<!-- rule:RFC-001-EXPLICIT-PACKAGE-BOUNDARIES -->
## RFC-001-EXPLICIT-PACKAGE-BOUNDARIES (MUST) — Mandate explicit package.json exports and forbid wildcard "./*" catch-all exports
- **Why:** Catch-all "./*" exports expose internal compiled dist/ files, defeat encapsulation, and turn internal file refactors into breaking changes.
- **Fix:** Declare explicit `package.json` `exports` subpaths (no `"./*"`/`"./**"` wildcards), declare every imported `@scope/pkg` in `dependencies`/`peerDependencies`/`devDependencies`, remove stale `package.json`-less dirs, and replace `file:`/`link:` deps with semver ranges or local Verdaccio.
- **Examples:** `examples/rfc-001-arch-and-types.md#rfc-001-explicit-package-boundaries`

<!-- rule:RFC-001-GRANULAR-COLOCATED-UNIT-TESTS -->
## RFC-001-GRANULAR-COLOCATED-UNIT-TESTS (MUST) — Enforce 1:1 co-located __tests__/<module>.test.ts mirroring under sourceRoots
- **Why:** Leaving behavioral source modules without a mirrored `<dir>/__tests__/<module>.test.ts` file hides missing unit test coverage while top-level `tests/` alone obscures per-module ownership.
- **Fix:** Add a behavioral `<dir>/__tests__/<module>.test.ts` unit test for every non-exempt module under `sourceRoots` (deterministic exemptions: `index.ts`, `types.ts`, `types/*.ts`, `*.d.ts`, `main.ts`, pure static `*Data.ts`/`*Styles.ts` catalogs with zero functions/classes, plus `allowedFiles`/`allowedDirs`).
- **Examples:** `examples/rfc-001-readability-and-gates.md#rfc-001-granular-colocated-unit-tests`

<!-- rule:RFC-001-GRANULAR-SUBPATH-IMPORTS -->
## RFC-001-GRANULAR-SUBPATH-IMPORTS (MUST) — Mandate narrowest-subpath imports, strict import type, and ban all wildcard namespace imports, wildcard re-exports, and intra-slice self-barrel imports
- **Why:** Root-barrel imports, wildcard namespace imports (`import * as ns`), wildcard re-exports (`export *` / `export type *` on both local `./`/`../`/`#` barrels and external packages), runtime imports of type-only contracts, and intra-slice self-barrel imports (`./index.ts`) cause >20 KB gzip bundle bloat, silent public API leakage, symbol collisions, transitive compiler graph bloat, and circular initialization pressure.
- **Fix:** Import from the narrowest declared `exports` subpath or direct sibling (`./foo.ts`), delete undeclared internal `index.ts` barrels, replace `import *` and `export *` with explicit named declarations, and enforce `import type` for type-only symbols.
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
- **Fix:** Target <=150 modular LOC (excluding contiguous leading import declarations and JSDoc blocks) and stay within <=250 effectiveLoc = max(modularLoc, logicalAstLoc) by extracting cohesive helpers, constants, types, or sub-workflows into sibling modules rather than compressing lines.
- **Examples:** `examples/rfc-001-arch-and-types.md#rfc-001-modularity-ceiling`

<!-- rule:RFC-001-NO-CYCLES -->
## RFC-001-NO-CYCLES (MUST) — Enforce strictly acyclic workspace package and module dependency graphs (DAG)
- **Why:** Circular dependencies between packages or modules break topological npm publishing, cause undefined runtime exports, and tangle architectural layers.
- **Fix:** Extract shared types or pure helpers into a lower-layer package/module so all imports flow strictly downward in a DAG.
- **Examples:** `examples/rfc-001-arch-and-types.md#rfc-001-no-cycles`

<!-- rule:RFC-001-NO-EMPTY-CATCH -->
## RFC-001-NO-EMPTY-CATCH (MUST) — Forbid silent uncommented empty catch blocks
- **Why:** Empty `catch {}` blocks silently swallow outages, invalid tokens, and parse failures without telemetry or fallback visibility.
- **Fix:** Log at the appropriate severity (`warn`/`error`), rethrow a domain error, or add a concise inline comment explaining why ignoring is safe.
- **Examples:** `examples/rfc-001-arch-and-types.md#rfc-001-no-empty-catch`

<!-- rule:RFC-001-NO-ORPHAN-DEFERRED-MODULE -->
## RFC-001-NO-ORPHAN-DEFERRED-MODULE (MUST) — Require live production callers and domain-owned placement for boot-tier deferred modules
- **Why:** Orphan deferred modules and generic deferred/ buckets accumulate dead code, hide unshipped features, and break domain ownership.
- **Fix:** Move deferred modules into domain-owned feature directories and ensure each #deferred/* or *.lazy.ts entry has a live production caller in src/.
- **Examples:** `examples/rfc-001-arch-and-types.md#rfc-001-no-orphan-deferred-module`

<!-- rule:RFC-001-NO-SIBLING-REPO-PATHS -->
## RFC-001-NO-SIBLING-REPO-PATHS (MUST) — Forbid hardcoded relative or workstation sibling-repository paths in authored scripts, configs, and workflows
- **Why:** Hardcoded sibling-repo paths work only on one developer checkout and fail immediately in CI runners or other machines while bypassing published package contracts.
- **Fix:** Replace ../<sibling>/... or workstation paths with declared package dependencies and package-resolved CLI invocations (`npx <cli>` / config paths), or document explicit local-only scripts in `lint.siblingPaths.allowedFiles`.
- **Examples:** `examples/rfc-001-readability-and-gates.md#rfc-001-no-sibling-repo-paths`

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

<!-- rule:RFC-001-POST-DEPLOY-REGRESSION -->
## RFC-001-POST-DEPLOY-REGRESSION (MUST) — Mandatory post-merge main CI gate and post-deploy live-origin regression verification (Advisory)
- **Why:** Pre-merge PR checks only test isolated branch builds on localhost; without post-merge main gates and post-deploy live-origin SHA, fallback, and Chromium smoke checks, concurrent-PR coverage/budget drift, stale wrapper mirrors, CDN rewrite 404s, and production-only layout/asset regressions ship undetected.
- **Fix:** Wire a push-to-main merge gate plus a post-deploy workflow that polls <canonical-origin>/version.json until the merged source SHA matches, verifies deep-link HTML fallback, and runs headless Chromium smoke assertions (0 console/page errors, 0 HTTP >= 400 assets, hydrated DOM, 0px desktop/mobile overflow, and critical interactive/API probes).
- **Examples:** `examples/rfc-001-readability-and-gates.md#rfc-001-post-deploy-regression`

<!-- rule:RFC-001-PR-DIFF-BUDGET -->
## RFC-001-PR-DIFF-BUDGET (MUST) — Keep authored Pull Requests <= 400 changed lines soft (<= 1,000 hard) and enforce lossless anti-golf decomposition
- **Why:** Oversized PRs and line-golfed code degrade review fidelity, mask defects, and defeat modular LOC ceilings without reducing true complexity.
- **Fix:** Decompose oversized modules into sibling *Constants.ts / *Helpers.ts files and slice multi-concern changes into small atomic PRs instead of compressing syntax, stripping JSDoc, or truncating tests.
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
- **Fix:** Separate controller creation from callback wiring, register cleanup through `createSpaBootPipeline` `onDispose` (no duplicate `pagehide` or parent `dispose()`), and pair every `window`/`document` `addEventListener` with `removeEventListener`, `{ signal }`, `{ once: true }`, or an explicit disposer.
- **Examples:** `examples/rfc-001-arch-and-types.md#rfc-001-single-lifecycle-owner`

<!-- rule:RFC-001-SOUND-TYPE-GUARDS -->
## RFC-001-SOUND-TYPE-GUARDS (MUST) — Ban partial-field value is T predicates, as* domain coercion shims, and *Like duck-type clones in favor of sound guards, parse* parsers, and *Port DI boundaries
- **Why:** Partial-field type predicates, as* coercion shims, and *Like duck-type clones let malformed runtime values bypass TypeScript narrowing and cause silent contract drift or missing-property failures.
- **Fix:** Replace double-casts, `!`, `Reflect.*`/`any`, partial predicates, `as*` coercions, and `*Like` clones with full-field `is*`/`parse*` guards, `instanceof`, `HTMLElementTagNameMap`, explicit null fallbacks, `Pick<T, ...>`, or `*Port` DI.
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
- **Fix:** Lift scattered literals and UI copy into frozen L0 enum-objects (`*_LABEL_KEY`, `*_DEFAULTS`), `ErrorCode` registries, and computed `Record<ClosedEnum, ...>` (`[ENUM.KEY]`) with `assertAllKeysCovered`; keep `STRUCTURAL_OR_SSOT` and `LANGUAGE_PRIMITIVE` exempt.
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

<!-- rule:RFC-001-WORKFLOW-STAGE-DAG -->
## RFC-001-WORKFLOW-STAGE-DAG (MUST) — Require dependency-ordered fail-closed workflow stage DAGs across providers, stages, and automation
- **Why:** Multi-step workflows relying on convention, UI ordering, or provider defaults let expensive or side-effecting stages run before prerequisite correctness gates pass and deploy/preview/publish/mutate after failures (evidence: parallel PR gate jobs, deploy workflows bypassing typecheck/lint/test, preview/deploy races, post-deploy continue-on-error).
- **Fix:** Express stage dependencies with native needs/stages/requires/depends_on or fail-fast awaited orchestration; gate build/test/deploy/post-deploy/downstream edges in order; remove continue-on-error/if: always()/allow_failure advancement from correctness paths (keep only labeled cleanup/rollback/report branches that still fail the run); combine or chain preview/deploy workflows behind successful gates; preserve parallel independent checks and artifact reuse; scope fast paths and approvals explicitly.
- **Examples:** `examples/rfc-001-readability-and-gates.md#rfc-001-workflow-stage-dag`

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
