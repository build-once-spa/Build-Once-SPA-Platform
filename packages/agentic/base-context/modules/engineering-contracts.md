---
description: Strict typing, modularity, explicit data contracts, and fail-fast hygiene baseline
---

# engineering-contracts

<!-- rule:RFC-001-ASSIGN-AT-WORK-START -->
## RFC-001-ASSIGN-AT-WORK-START (MUST) — Create tickets unassigned and assign/claim only at implementation start
- **Why:** Auto-assigning backlog issues or issue templates on creation creates phantom ownership over unstarted work, while overwriting existing assignees causes multi-agent collisions.
- **Fix:** Leave created tickets and issue templates unassigned unless explicitly requested, assign/claim at implementation start, and never overwrite an existing assignee.

<!-- rule:RFC-001-ATOMIC-TASK-EFFORT-CAP -->
## RFC-001-ATOMIC-TASK-EFFORT-CAP (SHOULD) — Enforce configurable Composite Blast-Radius Ladder (<= 3 pts, 1-2 repos, <= 8 ACs) and 30-day PR-Budget Calibration Loop
- **Why:** Single-axis 1-day task estimates let multi-repo or high-AC issues slip into oversized PRs while lacking a feedback loop when type:task PRs repeatedly exceed the 750-LOC PR budget.
- **Fix:** Keep Task/Bug tickets <= 3 effort points (S/M), 1-2 repos, and <= 8 ACs; split Story-scope (TASK_EXCEEDS_SOFT_CAP) or Epic-scope (TASK_SHOULD_BE_EPIC) items, investigate TASK_SIZING_CALIBRATION_DRIFT (>20% rolling 30d type:task PRs >750 LOC or chore:large-diff-approved), or document ## Indivisible Rationale (reason, owner, review/expiry); run warn-first via @build-once-spa/governance ticket-create-validate / reusable-ticket-sync.yml.

<!-- rule:RFC-001-BACKWARDS-COMPAT-ADDITIVE -->
## RFC-001-BACKWARDS-COMPAT-ADDITIVE (SHOULD) — Backwards Compatibility, Additive Evolution & Deprecation Discipline (Advisory)
- **Why:** Unannounced breaking changes across shared npm exports, CSS tokens, CLI flags, URL params, and wire contracts silently break downstream apps, bookmarks, and integrations.
- **Fix:** Make contract changes additive by default (optional fields, var(--token, fallback), @deprecated aliases), or document explicit breaking notice, migration path, and SemVer alignment when breaking changes are justified.

<!-- rule:RFC-001-BARREL-EXPORTS -->
## RFC-001-BARREL-EXPORTS (SHOULD) — Require barrel index.ts in non-test source subdirectories
- **Why:** Barrel exports enforce explicit public APIs and prevent deep relative import coupling across submodules.
- **Fix:** Add an `index.ts` barrel exporting the public contracts of the subdirectory.

<!-- rule:RFC-001-BUG-REGRESSION-TEST -->
## RFC-001-BUG-REGRESSION-TEST (SHOULD) — Include a fail-before-patch / pass-after-patch regression test acceptance criterion on bug tickets
- **Why:** Fixing a bug without adding a regression test verified to fail before the patch leaves the exact defect class exposed to silent re-introduction in future refactors.
- **Fix:** Add an explicit regression-test Acceptance Criterion to the bug ticket, verify the new test fails on the unpatched build and passes after the fix (or document why deterministic pre-patch reproduction is infeasible with compensating checks).

<!-- rule:RFC-001-CHANGESET-HUMAN-READABILITY -->
## RFC-001-CHANGESET-HUMAN-READABILITY (SHOULD) — Prioritize human readability across authored diffs, PR descriptions, and .changeset release notes
- **Why:** Small line counts achieved via hand-minified strings, mixed formatting churn, or jargon-first PR headers degrade human review accuracy and hide subtle regressions.
- **Fix:** Format CSS/HTML/JSON across readable lines in source files, lead PR bodies and .changeset notes with plain-English What Changed & Why, isolate formatting passes, and split multi-concern diffs cleanly.

<!-- rule:RFC-001-CLEAN-NPM-TARBALL -->
## RFC-001-CLEAN-NPM-TARBALL (MUST) — Enforce fail-closed package.json files allowlists, publish condition stripping, and clean npm tarballs
- **Why:** Including raw src/ in files leaks unit tests, __fixtures__, internal helpers, and ~40%+ dead payload into published npm tarballs.
- **Fix:** Remove raw src/ from non-private files arrays, add negative !dist/** exclusions for tests/fixtures/maps, strip dev conditions during publish staging, and verify npm pack --dry-run --json.

<!-- rule:RFC-001-COHESIVE-DIR-BOUNDARIES -->
## RFC-001-COHESIVE-DIR-BOUNDARIES (SHOULD) — Prevent flat directory sprawl inside source folders
- **Why:** Flat folders with excessive unrelated modules obscure domain boundaries and encourage cross-layer imports.
- **Fix:** Group modules into cohesive domain subdirectories with barrel `index.ts` entrypoints.

<!-- rule:RFC-001-COLD-START-UX -->
## RFC-001-COLD-START-UX (SHOULD) — Cold-Start Walk-In UX & Progressive Disclosure Standard (Advisory)
- **Why:** Author-centric interfaces hide system value behind unexplained controls or blank states, causing cold visitors to bounce before experiencing the architecture.
- **Fix:** Use <sbc-cold-start-banner>, <sbc-before-after-card>, and <sbc-audit-trace-panel> (or equivalent structured overview/contrast/trace patterns) with populated synthetic defaults.

<!-- rule:RFC-001-COLOCATED-UNIT-TESTS -->
## RFC-001-COLOCATED-UNIT-TESTS (SHOULD) — Co-locate unit tests under __tests__/ and reserve tests/ for integration and E2E
- **Why:** Co-locating Tier 1 unit tests next to the modules they test keeps module ownership clear and top-level `tests/` focused on integration/E2E.
- **Fix:** Move unit test files from `tests/` into `<module>/__tests__/*.test.ts`.

<!-- rule:RFC-001-COVERAGE-SCOPE-COMPLETENESS -->
## RFC-001-COVERAGE-SCOPE-COMPLETENESS (MUST) — Require coverage.includes to cover every active non-CLI source root
- **Why:** Omitting active non-CLI directories from `coverage.includes` lets whole modules drop to 0% test coverage while global coverage thresholds still report green.
- **Fix:** Include every active non-CLI source root under `sourceRoots` in `coverage.includes` so omitted directories fail closed unless explicitly documented.

<!-- rule:RFC-001-DELIVERY-BOARD-STATUS-PARITY -->
## RFC-001-DELIVERY-BOARD-STATUS-PARITY (MUST) — Keep the single active delivery:* label, issue open/closed state, and every ProjectV2 Status column synced through configurable reconciliation
- **Why:** Board Status columns and delivery labels drifted silently across personal and organization boards (56 mismatched rows on 2026-12-25): delivery:live-verified tickets showed In Progress, closed verified tickets sat in Backlog, and closed legacy tickets lacked labels—making the canonical FSM projection untrustworthy.
- **Fix:** Run reconcile-ticket-status with configured projectIds/ownerLogins/statusMapping after delivery transitions and on a scheduled/mutating or dry-run enforce workflow; keep delivery:* labels canonical, never fabricate live-verified, and fail safe on conflicting labels.

<!-- rule:RFC-001-DELIVERY-LIFECYCLE-FSM -->
## RFC-001-DELIVERY-LIFECYCLE-FSM (MUST) — Deterministic 5-state CI-driven ticket delivery lifecycle FSM & closed-loop AI supervision (Advisory)
- **Why:** Native Closes #N marks issues Done on merge before post-merge CI, publishing, live-origin, or required human verification tiers succeed, creating false-Done tickets and causing AI coding agents to hallucinate production completion.
- **Fix:** Wire CI event-driven delivery:* state transitions via @build-once-spa/governance enforcing single-label mutual exclusion, auto-reopening on failure, and stamping delivery:live-verified only after the terminal gate and configured verification floor pass.

<!-- rule:RFC-001-DETERMINISTIC-MODULE-PLACEMENT -->
## RFC-001-DETERMINISTIC-MODULE-PLACEMENT (MUST) — Enforce deterministic 5-axis module and package placement across lifecycle partitions and runtime contracts
- **Why:** Placing dev-test-ci or build-time modules inside prod-runtime packages or mixing incompatible runtime environment contracts bloats production bundles and causes runtime import failures.
- **Fix:** Classify modules by lifecycle partition (prod-runtime | build-time | dev-test-ci), runtime contract (isomorphic-pure | browser-dom | node-cli | cloud-iac), DAG LCA reach, and minimal dependency hull before placing them.

<!-- rule:RFC-001-DIRECTORY-LANDING-README -->
## RFC-001-DIRECTORY-LANDING-README (SHOULD) — Provide concise landing READMEs in curated browsable doc directories without boilerplate in helpers
- **Why:** User-browsable documentation and hub directories such as docs/post-mortems/ and the docs quadrants lacked concise landing indexes for visitors opening those folders.
- **Fix:** Add a concise landing README.md (purpose, contents index with relative links, brief use/contribute guidance, Where to Go Next where appropriate) to applicable documentation/hub and curated collection directories; exempt generated, leaf-asset, archive, test/fixture, helper, empty, and trivial one-file folders already covered by a parent hub.

<!-- rule:RFC-001-DOC-WORD-BUDGET -->
## RFC-001-DOC-WORD-BUDGET (SHOULD) — Keep individual authored Markdown files <= 1,750 words soft (<= 3,500 hard)
- **Why:** Multi-thousand-word monolithic Markdown files overwhelm human working memory, bloat AI context tokens, and evade line-count checks via long unwrapped paragraphs.
- **Fix:** Split oversized Markdown files into a concise hub README.md linked to focused sub-chapters (<= 1,750 words each) with Where to Go Next footers.

<!-- rule:RFC-001-DOMAIN-OWNED-CO-LOCATION -->
## RFC-001-DOMAIN-OWNED-CO-LOCATION (SHOULD) — Co-locate cross-cutting assets with their closest domain owner and compose upward via dependency-inverted polymorphic providers
- **Why:** Centralizing skills, templates, or schemas into a single non-domain bucket causes sprawl and upside-down references to packages outside the bucket's dependency graph.
- **Fix:** Co-locate cross-cutting assets with their closest owning domain package, compose upward via dependency-inverted polymorphic provider interfaces, eliminate out-of-graph upside-down references, and bound single non-domain bucket sprawl under `off | warn | enforce`.

<!-- rule:RFC-001-DOMAIN-TYPE-MODULES -->
## RFC-001-DOMAIN-TYPE-MODULES (SHOULD) — Place shared feature/domain contracts in leaf-only types.ts or types/ modules
- **Why:** Scattering interfaces across implementation files or inventing ad-hoc `*Types.ts` names causes circular imports and inconsistent module discovery, while empty mandatory `types.ts` files add boilerplate.
- **Fix:** Consolidate shared folder contracts into a pure leaf-only `<folder>/types.ts` (or `<folder>/types/` above 150 LOC), re-export via `<folder>/index.ts`, and retire ad-hoc `*Types.ts` filenames.

<!-- rule:RFC-001-ECOSYSTEM-PROPAGATION-MATRIX -->
## RFC-001-ECOSYSTEM-PROPAGATION-MATRIX (SHOULD) — 6-Class Ecosystem Propagation Matrix for Non-Trivial Changesets (Advisory)
- **Why:** Limiting cross-repo propagation strictly to breaking API changes lets UX shifts, new capabilities, packaging boundaries, governance rules, and recurring error classes silently drift across docs, demos, portfolio, and downstream consumers.
- **Fix:** Classify the changeset against the 6 Propagating Changeset Classes (RFC-001 Section 10.11) and propagate updates across affected docs, demos, portfolio cards, RFCs, CI workflows, or downstream consumers.

<!-- rule:RFC-001-EXHAUSTIVE-TYPED-REGISTRIES -->
## RFC-001-EXHAUSTIVE-TYPED-REGISTRIES (MUST) — Require exhaustive typed registries and as-const frozen constant maps for finite domain identifiers
- **Why:** Loose Partial<Record<UnionId, ...>> or Record<string, ...> registries and unfrozen event/tag/storage maps allow missing view handlers and typoed magic strings to pass tsc silently.
- **Fix:** Use exhaustive Record<UnionId, ...> or satisfies Record<UnionId, ...> on finite domain registries and freeze *_EVENTS, *_TAGS, *_ROUTES, and STORAGE_KEYS maps with as const.

<!-- rule:RFC-001-EXPLICIT-DATA-CONTRACTS -->
## RFC-001-EXPLICIT-DATA-CONTRACTS (SHOULD) — Explicit Configuration & Data Contracts for Configurable Packages and CLIs (Advisory)
- **Why:** Shipping configurable abstractions with only a single usage snippet hides defaults, merge behavior, and failure modes, forcing consumers and AI agents to inspect internal source files and causing silent misconfiguration.
- **Fix:** Add a source-verified Configuration & Data Contract section to the package README.md documenting schema fields, defaults, merge rules, resolution precedence, preset expansions, CLI flags/env vars/exit codes, and exported interfaces.

<!-- rule:RFC-001-EXPLICIT-PACKAGE-BOUNDARIES -->
## RFC-001-EXPLICIT-PACKAGE-BOUNDARIES (MUST) — Mandate explicit package.json exports and forbid wildcard "./*" catch-all exports
- **Why:** Catch-all "./*" exports expose internal compiled dist/ files, defeat encapsulation, and turn internal file refactors into breaking changes.
- **Fix:** Declare explicit public subpaths in package.json exports and remove wildcard "./*" / "./**" entries.

<!-- rule:RFC-001-GRANULAR-COLOCATED-UNIT-TESTS -->
## RFC-001-GRANULAR-COLOCATED-UNIT-TESTS (MUST) — Enforce 1:1 co-located __tests__/<module>.test.ts mirroring under sourceRoots
- **Why:** Leaving behavioral source modules without a mirrored `<dir>/__tests__/<module>.test.ts` file hides missing unit test coverage while top-level `tests/` alone obscures per-module ownership.
- **Fix:** Add a behavioral `<dir>/__tests__/<module>.test.ts` unit test for every non-exempt module under `sourceRoots` (deterministic exemptions: `index.ts`, `types.ts`, `types/*.ts`, `*.d.ts`, `main.ts`, pure static `*Data.ts`/`*Styles.ts` catalogs with zero functions/classes, plus `allowedFiles`/`allowedDirs`).

<!-- rule:RFC-001-GRANULAR-SUBPATH-IMPORTS -->
## RFC-001-GRANULAR-SUBPATH-IMPORTS (MUST) — Mandate narrowest-subpath imports, strict import type, and ban all wildcard namespace imports, wildcard re-exports, and intra-slice self-barrel imports
- **Why:** Root-barrel imports, wildcard namespace imports (`import * as ns`), wildcard re-exports (`export *` / `export type *` on both local `./`/`../`/`#` barrels and external packages), runtime imports of type-only contracts, and intra-slice self-barrel imports (`./index.ts`) cause >20 KB gzip bundle bloat, silent public API leakage, symbol collisions, transitive compiler graph bloat, and circular initialization pressure.
- **Fix:** Import from the narrowest declared `package.json` `exports` subpath (`prefer-subpath-import`), replace `import * as ns` and all `export * from '...'` / `export type * from '...'` re-exports (both local `./`/`../`/`#` barrels and external packages) with explicit named `export { ... }` / `export type { ... }` declarations (`no-namespace-import` / `no-wildcard-reexport`, honoring import allowlists like `node:*` and `typescript`), enforce `import type` for type-only symbols (`strict-type-only-imports`), and import direct sibling files (`./foo.ts`) intra-slice while preserving `features/<name>/index.ts` barrels for cross-feature boundaries (`no-self-barrel-import`).

<!-- rule:RFC-001-LIVING-PACKAGE-DOCS-SYNC -->
## RFC-001-LIVING-PACKAGE-DOCS-SYNC (SHOULD) — Keep package and site READMEs synchronized with current public exports and valid links
- **Why:** Package READMEs drifted behind newly shipped exports and renamed symbols, confusing human and AI consumers.
- **Fix:** Update affected README/DEMO symbol tables and links in the same PR as public API or subpath changes.

<!-- rule:RFC-001-LOSSLESS-MODULAR-DECOMPOSITION -->
## RFC-001-LOSSLESS-MODULAR-DECOMPOSITION (SHOULD) — Decompose into linked files rather than truncating semantic meaning to satisfy size budgets
- **Why:** Gaming size budgets by deleting semantic nuance destroys pedagogical clarity and maintainability (Goodhart's Law), whereas modular hub-and-spoke splits preserve both comprehension and full fidelity.
- **Fix:** Restore full semantic detail and extract deep reference sections or cohesive logic into separate cross-linked files (docs/<topic>.md or barrel-exported sub-modules).

<!-- rule:RFC-001-MODULARITY-CEILING -->
## RFC-001-MODULARITY-CEILING (MUST) — Keep non-test source files at or below 250 LOC hard ceiling
- **Why:** Oversized modules mix unrelated responsibilities, increase merge conflicts, and resist isolated unit testing.
- **Fix:** Split cohesive helpers, types, or sub-workflows into sibling modules under the same directory and re-export via `index.ts`.

<!-- rule:RFC-001-MODULARITY-TARGET -->
## RFC-001-MODULARITY-TARGET (SHOULD) — Target <= 150 LOC for cohesive non-test source files
- **Why:** Files under 150 LOC fit cleanly in reviewer working memory and encourage crisp single-responsibility boundaries.
- **Fix:** Consider extracting pure formatting, parsing, or validation helpers into a dedicated sibling file.

<!-- rule:RFC-001-NO-CONTROLLER-ENV -->
## RFC-001-NO-CONTROLLER-ENV (MUST) — Forbid direct process.env reads inside controllers/
- **Why:** Direct `process.env.*` reads inside controllers break Middleware Dependency Injection and make unit tests depend on global process mutation.
- **Fix:** Read environment config once in bootstrap/middleware and inject it through `event.dependencies`.

<!-- rule:RFC-001-NO-COVERAGE-AUTOUPDATE -->
## RFC-001-NO-COVERAGE-AUTOUPDATE (MUST) — Forbid auto-mutating coverage thresholds (`autoUpdate: true`)
- **Why:** Auto-updating coverage config silently mutates thresholds during local runs instead of enforcing explicit reviewable safety floors.
- **Fix:** Remove `autoUpdate: true` and declare explicit `min-lines`, `min-branches`, and `min-funcs` constants.

<!-- rule:RFC-001-NO-CYCLES -->
## RFC-001-NO-CYCLES (MUST) — Enforce strictly acyclic workspace package and module dependency graphs (DAG)
- **Why:** Circular dependencies between packages or modules break topological npm publishing, cause undefined runtime exports, and tangle architectural layers.
- **Fix:** Extract shared types or pure helpers into a lower-layer package/module so all imports flow strictly downward in a DAG.

<!-- rule:RFC-001-NO-DOUBLE-CAST -->
## RFC-001-NO-DOUBLE-CAST (MUST) — Forbid unsafe double casts (`as unknown as T`) outside boundary bridges
- **Why:** Double-casting bypasses structural type compatibility checks and hides schema mismatches at runtime.
- **Fix:** Introduce a runtime validator/type guard function returning `value is TargetType` instead of `as unknown as TargetType`.

<!-- rule:RFC-001-NO-DUCK-TYPE-CLONES -->
## RFC-001-NO-DUCK-TYPE-CLONES (MUST) — Forbid hand-copied *Like duck-type interfaces that duplicate reachable workspace domain types
- **Why:** Local *Like structural clones silently drift from canonical upstream interfaces, compiling cleanly in isolation while breaking downstream bundles at runtime.
- **Fix:** Replace hand-copied *Like clones with direct import type references from the owning workspace package, or mark genuine OEM dependency-inversion ports with @port inside ports/ or platform/.

<!-- rule:RFC-001-NO-EMPTY-CATCH -->
## RFC-001-NO-EMPTY-CATCH (MUST) — Forbid silent uncommented empty catch blocks
- **Why:** Empty `catch {}` blocks silently swallow outages, invalid tokens, and parse failures without telemetry or fallback visibility.
- **Fix:** Log at the appropriate severity (`warn`/`error`), rethrow a domain error, or add a concise inline comment explaining why ignoring is safe.

<!-- rule:RFC-001-NO-GENERIC-BUCKETS -->
## RFC-001-NO-GENERIC-BUCKETS (SHOULD) — Forbid generic catch-all package and top-level directory names unless allowlisted with rationale or passing a thin polymorphic registry predicate
- **Why:** Generic catch-all package and top-level directory names (`utils`, `helpers`, `common`, `shared`, `misc`, `core`, `skills`, `general`) obscure domain ownership and accumulate unrelated transitive dependencies.
- **Fix:** Name packages and top-level directories after their owning domain capability, or configure `off | warn | enforce` with an explicit rationale-backed allowlist or a thin polymorphic registry/index entrypoint.

<!-- rule:RFC-001-NO-INTERNAL-BARRELS -->
## RFC-001-NO-INTERNAL-BARRELS (MUST) — Ban internal-only index.ts barrel files not declared in package.json exports
- **Why:** Internal-only index.ts barrels create phantom transitive dependencies, obscure module cycles, and bloat tree-shaken bundles.
- **Fix:** Delete internal-only index.ts files and import directly from the owning leaf module or #* subpath; keep index.ts only for declared package.json exports.

<!-- rule:RFC-001-NO-NON-NULL -->
## RFC-001-NO-NON-NULL (MUST) — Forbid non-null assertion operator (!) outside tests
- **Why:** Postfix `!` assertions suppress strict null checking and risk runtime TypeErrors on undefined values.
- **Fix:** Replace `!` with explicit null/bounds guards or fallback defaults.

<!-- rule:RFC-001-NO-PURE-JS-ENGINE-UPPER-BOUND -->
## RFC-001-NO-PURE-JS-ENGINE-UPPER-BOUND (MUST) — Forbid hard upper Node engine bounds on pure-JS/TS packages unless wrapping native C++/ABI gypfile addons
- **Why:** Declaring hard upper bounds (`<23`, `<=22`, `22.x`, `^22`) in `engines.node` on pure-JS/TS packages breaks downstream installs whenever consumers upgrade to newer Node LTS releases.
- **Fix:** Use open lower-bound semver ranges (`>=20.0.0`, `>=22.18.0`) in `engines.node` for pure-JS/TS packages, reserving hard upper bounds strictly for packages with native C++/ABI `gypfile` addons (`binding.gyp`).

<!-- rule:RFC-001-NO-REFLECT-ANY-ESCAPE -->
## RFC-001-NO-REFLECT-ANY-ESCAPE (MUST) — Forbid Reflect.get/set/construct and object-typed widening wrappers used to bypass DOM/WebIDL type checks
- **Why:** Using Reflect.get({ ... }) or const holder: object = el to launder DOM/WebIDL types disables TypeScript property and brand checks, masking runtime TypeErrors until browser execution.
- **Fix:** Declare HTMLElementTagNameMap entries for custom elements and narrow dynamic inputs using instanceof or quarantined domGuards helpers.

<!-- rule:RFC-001-NO-SIBLING-REPO-PATHS -->
## RFC-001-NO-SIBLING-REPO-PATHS (MUST) — Forbid hardcoded relative or workstation sibling-repository paths in authored scripts, configs, and workflows
- **Why:** Hardcoded sibling-repo paths work only on one developer checkout and fail immediately in CI runners or other machines while bypassing published package contracts.
- **Fix:** Replace ../<sibling>/... or workstation paths with declared package dependencies and package-resolved CLI invocations (`npx <cli>` / config paths), or document explicit local-only scripts in `lint.siblingPaths.allowedFiles`.

<!-- rule:RFC-001-NO-SIBLING-SHIMS -->
## RFC-001-NO-SIBLING-SHIMS (MUST) — Forbid duplicate sibling shims (foo.ts alongside foo/)
- **Why:** Keeping both `foo.ts` and `foo/index.ts` splits module ownership and confuses TypeScript resolution.
- **Fix:** Consolidate `foo.ts` exports into `foo/index.ts` and delete the sibling shim.

<!-- rule:RFC-001-NO-SYNONYM-ALIASES -->
## RFC-001-NO-SYNONYM-ALIASES (SHOULD) — Discourage pure identity type synonyms and 1:1 pass-through wrapper functions in downstream layers
- **Why:** Pure identity type synonyms and 1:1 pass-through wrappers inflate export surfaces, obscure canonical contracts, and add indirection without adaptation.
- **Fix:** Import and use the canonical shared type or function directly instead of re-exporting a renamed synonym or 1:1 pass-through wrapper.

<!-- rule:RFC-001-NO-UNNECESSARY-JS-FILES -->
## RFC-001-NO-UNNECESSARY-JS-FILES (MUST) — Forbid unnecessary untyped .js/.mjs/.cjs files in strict TypeScript repositories
- **Why:** Unnecessary untyped JS scripts bypass tsc typechecking even when Node >= 22.18 executes .ts natively without compilation.
- **Fix:** Convert .js/.mjs/.cjs modules and scripts to strict erasable TypeScript (.ts) or document explicit runtime-loader shims in an allowlist.

<!-- rule:RFC-001-ONBOARDING-STACK-FRESHNESS -->
## RFC-001-ONBOARDING-STACK-FRESHNESS (SHOULD) — Full Tech Stack Onboarding, Scalable Identity Defaults & Living Setup Freshness (Advisory)
- **Why:** Outdated onboarding docs and manual per-repo PAT loops waste days during contributor onboarding and cause recurring expired-token CI outages.
- **Fix:** Prefer OIDC or GitHub App org-level secrets (GOV_APP_ID + GOV_APP_PRIVATE_KEY) and update docs/TECH_STACK_ONBOARDING.md plus downstream onboarding links alongside stack changes.

<!-- rule:RFC-001-ONE-CLASS-PER-FILE -->
## RFC-001-ONE-CLASS-PER-FILE (SHOULD) — Export at most one class per source module
- **Why:** One exported class per file preserves single responsibility and predictable file discovery.
- **Fix:** Move each exported class into its own dedicated module and re-export from `index.ts`.

<!-- rule:RFC-001-PEDAGOGICAL-BOUNDARY-PROOF -->
## RFC-001-PEDAGOGICAL-BOUNDARY-PROOF (SHOULD) — Pedagogical Overview-to-Isolation Boundary Proof Minimum Bar (Advisory)
- **Why:** Demos that only show one pre-filtered view or print static text banners fail to prove that boundaries are genuinely enforced.
- **Fix:** Add a Sky-High Admin/Control-Plane overview tab, an interactive per-site/group/role isolation switcher showing allowed vs. blocked rows, and clickable boundary probes that emit exact policy evaluation traces.

<!-- rule:RFC-001-PLACEMENT-COHESION -->
## RFC-001-PLACEMENT-COHESION (SHOULD) — Detect 0-edge disconnected islands and block unrelated or dev modules from bumping prod bundle ceilings
- **Why:** Zero-edge disconnected island modules inside runtime packages indicate misplaced utilities that add dead bundle weight and obscure package cohesion.
- **Fix:** Relocate 0-edge disconnected islands to the lowest topological wave or upstream package matching their dependency hull and consumer reach, keeping prod bundle size ceilings intact.

<!-- rule:RFC-001-POST-DEPLOY-REGRESSION -->
## RFC-001-POST-DEPLOY-REGRESSION (MUST) — Mandatory post-merge main CI gate and post-deploy live-origin regression verification (Advisory)
- **Why:** Pre-merge PR checks only test isolated branch builds on localhost; without post-merge main gates and post-deploy live-origin SHA, fallback, and Chromium smoke checks, concurrent-PR coverage/budget drift, stale wrapper mirrors, CDN rewrite 404s, and production-only layout/asset regressions ship undetected.
- **Fix:** Wire a push-to-main merge gate plus a post-deploy workflow that polls <canonical-origin>/version.json until the merged source SHA matches, verifies deep-link HTML fallback, and runs headless Chromium smoke assertions (0 console/page errors, 0 HTTP >= 400 assets, hydrated DOM, 0px desktop/mobile overflow, and critical interactive/API probes).

<!-- rule:RFC-001-PR-DIFF-BUDGET -->
## RFC-001-PR-DIFF-BUDGET (SHOULD) — Keep authored Pull Requests <= 400 changed lines soft (<= 1,000 hard)
- **Why:** Oversized PRs degrade line-by-line review fidelity, increase rubber-stamping risk, and enlarge rollback blast radius.
- **Fix:** Slice multi-concern changes into small atomic PRs (1 sub-issue per PR) or document an explicit chore:large-diff-approved justification for indivisible mechanical migrations.

<!-- rule:RFC-001-PREFER-ARROW-FUNCTIONS -->
## RFC-001-PREFER-ARROW-FUNCTIONS (SHOULD) — Prefer lexical arrow functions configured via continuous strictness domain with structural exceptions
- **Why:** Standard function declarations/expressions bind `this` dynamically at call sites, carry implicit `arguments`, and hoist out of source order.
- **Fix:** Use `const fn = (...) => ...` for pure functions and callbacks; preserve standard syntax only for `allowedCases` (classMethods, generators, overloads, assertsPredicates, explicitThisParam, legacyCompatGlobs) under `lint.functions.strictness`.

<!-- rule:RFC-001-PRIORITY-SCORE-DEFAULT-ORDER -->
## RFC-001-PRIORITY-SCORE-DEFAULT-ORDER (MUST) — Maintain computed Priority Score = ROI / effort-days as the default backlog ordering while encouraging recorded context-fit alternatives
- **Why:** Boards drifted between hand-maintained Score values and missing score fields on sibling boards, with no explicit default ordering or permission for context-fit overrides; agents and humans could not justify priority order or trust missing/fabricated metrics.
- **Fix:** Configure ticketSync.priorityScore and run reconcile-priority-score after estimates/ROI changes and on schedule with dry-run/enforce reporting; align default Ranks to Priority Score order, document any intentional alternative-metric override rationale on the ticket/board, and never invent ROI/effort or fabricate scores.

<!-- rule:RFC-001-PROBLEM-FIRST-DOCS -->
## RFC-001-PROBLEM-FIRST-DOCS (SHOULD) — Problem-first framing and plain-language jargon definitions (Advisory)
- **Why:** Solution-first documentation hides why constraints exist and makes onboarding harder for new contributors.
- **Fix:** Lead with the concrete failure mode or cost being solved and add a one-line plain-language definition for specialized terms.

<!-- rule:RFC-001-QUANTITATIVE-ADOPTION-CASE -->
## RFC-001-QUANTITATIVE-ADOPTION-CASE (SHOULD) — Quantitative Cost, Engineering-Time & Deep Structural Impact Metrics (Advisory)
- **Why:** Qualitative technical arguments and surface commit/LOC vanity metrics obscure real engineering leverage; assumption-stated cost, engineering-time, and deep structural metrics make adoption and impact evaluations immediately defensible.
- **Fix:** Add a concise Before-vs-After comparative table with stated baseline assumptions (team size, blended hourly rate, cloud tier), deep structural impact metrics (relegating raw commits/LOC to secondary footnotes), conservative dollar/hour deltas, and a 'Where Not to Adopt' trade-off note.

<!-- rule:RFC-001-REAL-API-TEST-FIDELITY -->
## RFC-001-REAL-API-TEST-FIDELITY (MUST) — Require real-browser WebIDL smoke verification whenever unit tests stub native DOM/WebIDL host objects
- **Why:** Plain-JS mocks of WebIDL properties like ShadowRoot.adoptedStyleSheets pass unit tests while throwing TypeError in real Chromium when CSSStyleSheet instances are required.
- **Fix:** Pair unit tests touching WebIDL host objects with a headless Chromium smoke gate asserting zero pageerror/console.error events and genuine CSSStyleSheet instances.

<!-- rule:RFC-001-RUNTIME-ENGINE-HYGIENE -->
## RFC-001-RUNTIME-ENGINE-HYGIENE (MUST) — Enforce 3-Class Build & Runtime Engine Selection Policy across engines, devEngines, .nvmrc, CI floor tests, and browser/edge target hygiene
- **Why:** Conflating published runtime `engines` with repo `devEngines`, pinning odd-major Node floors, skipping CI floor tests, or leaking `node:*` imports into browser/edge packages breaks downstream installs and runtime compatibility.
- **Fix:** Classify each package as Class A (Browser/Edge/Isomorphic), Class B (Node CLI/Plugin/Server), or Class C (Private App/Root); separate `engines` from `devEngines` + `.nvmrc`, use tested even-LTS floors, ban `node:*` in Class A, and justify floor bumps via native APIs or polyfill removal.

<!-- rule:RFC-001-RUNTIME-VERSION-FLOOR-AND-LATEST -->
## RFC-001-RUNTIME-VERSION-FLOOR-AND-LATEST (SHOULD) — Commit single-source runtime floors and track latest feasible versions with constrained-device exceptions
- **Why:** Repositories drifted between undeclared runtime expectations and inconsistent Node/dependency pins without documented exceptions.
- **Fix:** Keep .nvmrc and package.json#engines aligned and document any legacy/constrained target pins with owner and review cadence.

<!-- rule:RFC-001-SELECTOR-ONLY-STATE -->
## RFC-001-SELECTOR-ONLY-STATE (MUST) — Read application state exclusively through selectors
- **Why:** Direct nested `store.getState().a.b` access couples views and controllers to internal store shapes.
- **Fix:** Extract an atomic `select<Slice>(state)` helper in `selectors/` and call it with `store.getState()`.

<!-- rule:RFC-001-SEMANTIC-READABILITY -->
## RFC-001-SEMANTIC-READABILITY (SHOULD) — Enforce §7.5 visual phase spacing and exported contract JSDoc
- **Why:** Dense walls of statements and undocumented exported interfaces slow code review and obscure failure preconditions.
- **Fix:** Insert single blank lines between Guard, Setup, Compute, and Return phases and add concise intent-level JSDoc above exported interfaces.

<!-- rule:RFC-001-SHARED-CORE-HARNESS-FIRST -->
## RFC-001-SHARED-CORE-HARNESS-FIRST (SHOULD) — Author reusable capabilities in a consumer-agnostic shared core, verify in an isolated reference harness, then fan out to consumers
- **Why:** Building reusable capabilities directly inside a downstream app couples shared contracts to app-specific routing/state and pushes integration coverage onto slow, flaky full-app test suites, while shipping shared libraries without an isolated harness hides boundary leaks until consumer release.
- **Fix:** Extract the reusable contract into a consumer-agnostic shared core, prove it inside an isolated reference harness without consumer imports or harness leakage into production bundles, then release and wire thin consumer adapters topologically.

<!-- rule:RFC-001-SPA-LAYER-BOUNDARIES -->
## RFC-001-SPA-LAYER-BOUNDARIES (SHOULD) — Enforce one-way app -> routes -> features -> components -> shared SPA layer boundaries
- **Why:** Upward layer imports, route-to-route imports, cross-feature deep imports, and shared-kernel dependencies on higher layers create cycles and accidental coupling that defeat feature-first change locality.
- **Fix:** Import only downward (app -> routes -> features -> components -> shared), compose cross-feature behavior in routes/ or app/, import other features only via features/<domain>/index.ts, keep shared/ external-only, keep main.ts -> app/ and index.ts re-exports only, and route exceptions through documented review.

<!-- rule:RFC-001-SPA-SRC-TOPOLOGY -->
## RFC-001-SPA-SRC-TOPOLOGY (MUST) — Enforce the opt-in feature-first browser SPA src/ topology and entry barrels
- **Why:** Browser SPAs without one closed src/ topology scatter entry, binders, renderers, styles, and domain code across competing root directories and ad-hoc files, forcing contributors to guess placement and breaking change locality.
- **Fix:** For opted-in SPA roots, keep only app/, routes/, features/, components/, shared/ (+ optional assets/, __tests__/, __fixtures__/) and root index.ts + main.ts, require per-route/per-feature index.ts barrels, or configure documented allowedRootDirs/allowedRootFiles/rfc-allow exceptions with a linked sunset issue (mode off -> audit -> enforce).

<!-- rule:RFC-001-STRICT-TSCONFIG -->
## RFC-001-STRICT-TSCONFIG (SHOULD) — Enforce strictest TypeScript compiler flags in tsconfig.json
- **Why:** Strict compiler flags (`strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noImplicitReturns`, `noPropertyAccessFromIndexSignature`, `verbatimModuleSyntax`) catch boundary defects statically.
- **Fix:** Enable every required strict flag in `tsconfig.json` compilerOptions.

<!-- rule:RFC-001-STRONGLY-TYPED-FIRST -->
## RFC-001-STRONGLY-TYPED-FIRST (SHOULD) — Language-agnostic strongly-typed-first code, scripts, and automation (Advisory)
- **Why:** Untyped dynamic scripts (.js/.mjs/.cjs, unannotated Python, complex Bash/zsh) defer contract, schema, and argument bugs to CI or production runtime when strongly typed defaults catch them at compile/typecheck time with zero or minimal friction.
- **Fix:** Use strict erasable .ts on Node >= 22.18 and remove unnecessary .js/.mjs/.cjs files (reserving documented bin/ shims and non-TS loaders), add full PEP 484/604 type annotations checked by mypy --strict/pyright in Python, and replace >30-line or JSON/API Bash scripts with typed CLIs.

<!-- rule:RFC-001-SUBPATH-ABSOLUTE-IMPORTS -->
## RFC-001-SUBPATH-ABSOLUTE-IMPORTS (SHOULD) — Enforce bounded relative imports (<= 1 parent hop), Node #subpath imports, and no tsconfig paths/baseUrl
- **Why:** Deep `../../` relative traversals couple modules to brittle directory nesting, while compiler-only `tsconfig.json` `paths`/`baseUrl` aliases are not rewritten in emitted `dist/` or Node native type-stripping and break `dist-legacy/` browser/npm consumers.
- **Fix:** Allow `./` and single-level `../` (`maxRelativeDepth: 1`); replace `../../` or deeper parent traversals with Node `package.json` `"imports"` (`#<layer>/...`) or `@scope/pkg`, remove `tsconfig.json` `paths`/`baseUrl`, and verify `dist-legacy/` browser/npm compatibility.

<!-- rule:RFC-001-TICKET-FIRST-MANDATORY -->
## RFC-001-TICKET-FIRST-MANDATORY (MUST) — Require ticket-first atomic issues and narrow human-applied exemptions before opening PRs
- **Why:** When agents can self-apply chore:no-ticket, every routine PR becomes exempt: 14 merged PRs in 24 hours had 0 linked tickets (13 chore:no-ticket, 1 off-gate), breaking atomic traceability, sub-issue rollup, and delivery FSM accountability.
- **Fix:** Create or claim the atomic issue first (with acceptance criteria), branch and open the PR with Closes #<N> or Refs #<N> for a tracked multi-repo slice, and ask a human to apply chore:no-ticket/hotfix only for genuinely exempt changes; wire check-changeset/check-pr in every repo including engineering-rfcs.

<!-- rule:RFC-001-TS-NO-ANY -->
## RFC-001-TS-NO-ANY (MUST) — Forbid explicit TypeScript any keyword
- **Why:** Explicit `any` disables TypeScript boundary checks and lets silent runtime type defects propagate across packages.
- **Fix:** Replace `any` with `unknown` plus a runtime type guard or an explicit interface contract.

<!-- rule:RFC-001-TS-NO-SUPPRESSION -->
## RFC-001-TS-NO-SUPPRESSION (MUST) — Forbid @ts-ignore, @ts-expect-error, and @ts-nocheck directives
- **Why:** Compiler suppression directives mask real contract regressions and break strict cross-package compilation.
- **Fix:** Remove the `@ts-*` directive and fix the underlying type signature or narrow the value with a type guard.

<!-- rule:RFC-001-UI-CRAFT-POLISH -->
## RFC-001-UI-CRAFT-POLISH (SHOULD) — Cinema-Grade UI Craft, Adaptive Navigation & Visual Polish (Advisory)
- **Why:** Mechanically passing apps still read as prototypes when desktop sidebars stay permanently expanded, heroes are boxed in neon borders, or developer telemetry clutters the consumer home viewport.
- **Fix:** Use adaptive top/rail/bottom navigation, full-bleed multi-stop hero scrims, neutral #0b0c10 surfaces with one accent color, monochrome SVG icons, and progressive disclosure.

<!-- rule:RFC-001-WORKFLOW-STAGE-DAG -->
## RFC-001-WORKFLOW-STAGE-DAG (MUST) — Require dependency-ordered fail-closed workflow stage DAGs across providers, stages, and automation
- **Why:** Multi-step workflows relying on convention, UI ordering, or provider defaults let expensive or side-effecting stages run before prerequisite correctness gates pass and deploy/preview/publish/mutate after failures (evidence: parallel PR gate jobs, deploy workflows bypassing typecheck/lint/test, preview/deploy races, post-deploy continue-on-error).
- **Fix:** Express stage dependencies with native needs/stages/requires/depends_on or fail-fast awaited orchestration; gate build/test/deploy/post-deploy/downstream edges in order; remove continue-on-error/if: always()/allow_failure advancement from correctness paths (keep only labeled cleanup/rollback/report branches that still fail the run); combine or chain preview/deploy workflows behind successful gates; preserve parallel independent checks and artifact reuse; scope fast paths and approvals explicitly.

<!-- rule:RFC-001-WORKSPACE-DEP-AND-DIR-HYGIENE -->
## RFC-001-WORKSPACE-DEP-AND-DIR-HYGIENE (MUST) — Forbid undeclared workspace package imports and package.json-less ghost package directories
- **Why:** Undeclared workspace imports succeed only via monorepo hoisting and break isolated package installs, while package.json-less ghost directories pollute workspace globs and governance scans.
- **Fix:** Declare every imported @scope/pkg in the package's package.json (dependencies/peerDependencies for src, devDependencies for tests) and remove stale package.json-less directories under packages/.

<!-- rule:RFC-001-ZERO-PLATFORM-LEAK -->
## RFC-001-ZERO-PLATFORM-LEAK (MUST) — Isolate navigator.userAgent strictly inside platform/ modules
- **Why:** Reading `navigator.userAgent` in UI or business logic couples components to specific browsers/TVs and breaks SSR and testability.
- **Fix:** Read a declarative capability flag from `DeviceContext` (populated inside `platform/`) instead of `navigator.userAgent`.
