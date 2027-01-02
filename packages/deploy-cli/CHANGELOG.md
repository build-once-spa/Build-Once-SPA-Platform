# @build-once-spa/deploy-cli

## 0.7.24

### Patch Changes

- 26e14e3: Rewire bypassed SSOT constants and hoist package-local atomic constants across leaf packages (`deploy-cli`, `k8s-paas`, `npm-publisher`, `create-app`, and `client-router`).
- 5b7596e: Wire `@build-once-spa/contracts` L0 primitives (`HTTP_METHOD`, `CONTENT_TYPE`, `CHECK_STATUS`, `STDIO_MODE`, `PACKAGE_MANIFEST_FILENAME`, `DTS_EXTENSION`) via narrow subpath imports across `deploy-cli`, `k8s-paas`, `npm-publisher`, and `create-app`.
- 6204577: Convert unbacked union types and implicit branch ladders in create-app, deploy-cli, and npm-publisher to one-way SSOT frozen domain objects (`RFC-001 §6.7.9`).
- Updated dependencies [815e31c]
- Updated dependencies [33691e6]
- Updated dependencies [0bb886f]
- Updated dependencies [16fa0c5]
- Updated dependencies [26e14e3]
- Updated dependencies [9b6c916]
- Updated dependencies [5b7596e]
- Updated dependencies [cd68597]
  - @build-once-spa/governance@0.59.0
  - @build-once-spa/contracts@0.10.0
  - @build-once-spa/k8s-paas@0.3.6

## 0.7.23

### Patch Changes

- 336576b: Format `packages/deploy-cli` and extract `uxFloorEvalExpression` helper without behavioral changes.
- Updated dependencies [ddf2eea]
- Updated dependencies [4d8486b]
- Updated dependencies [f099f2c]
  - @build-once-spa/governance@0.58.1
  - @build-once-spa/k8s-paas@0.3.5

## 0.7.22

### Patch Changes

- Updated dependencies [5c13c0e]
- Updated dependencies [2370b94]
  - @build-once-spa/governance@0.58.0

## 0.7.21

### Patch Changes

- aeadedc: Hoist inline HTTP status literals to `HTTP_STATUS.*` from `@build-once-spa/contracts/http` and consolidate repeated CLI flag names into frozen domain enums across `agentic` CLI and `deploy-cli` controllers.
- Updated dependencies [6480eb7]
  - @build-once-spa/governance@0.57.3

## 0.7.20

### Patch Changes

- Updated dependencies [1ec20af]
  - @build-once-spa/contracts@0.9.0
  - @build-once-spa/governance@0.57.2
  - @build-once-spa/k8s-paas@0.3.4

## 0.7.19

### Patch Changes

- 55574ce: Hoist stateless regex/glob escaping helpers (`escapeRegExp`, `escapeGlobLiteral`, `globToRegExp`) into `@build-once-spa/contracts/regex` and couple all 8 non-governance error-code families into frozen `{ code, message, ... }` descriptor registries.
- Updated dependencies [55574ce]
- Updated dependencies [fdc61b4]
- Updated dependencies [2e75e6c]
- Updated dependencies [602cc05]
  - @build-once-spa/contracts@0.8.0
  - @build-once-spa/k8s-paas@0.3.3
  - @build-once-spa/governance@0.57.0

## 0.7.18

### Patch Changes

- fbc70e8: Consolidate cross-package closed-world seam enums, `1+1` cross-package defaults, and `DEFAULT_META_TAG_NAME` into `@build-once-spa/contracts` and `@build-once-spa/runtime-base-path` (`#800`).
- Updated dependencies [4964cf2]
- Updated dependencies [cebac0b]
- Updated dependencies [fbc70e8]
  - @build-once-spa/governance@0.56.0
  - @build-once-spa/contracts@0.7.0
  - @build-once-spa/k8s-paas@0.3.2

## 0.7.17

### Patch Changes

- Updated dependencies [dfa188e]
  - @build-once-spa/governance@0.55.0

## 0.7.16

### Patch Changes

- Updated dependencies [839f265]
  - @build-once-spa/governance@0.54.0

## 0.7.15

### Patch Changes

- Updated dependencies [63300f5]
  - @build-once-spa/governance@0.53.0

## 0.7.14

### Patch Changes

- b397c93: Narrow open `Record<string, ...>` hotspots in `harnessConfig`, `llm`, and `deploy-cli` release-channel merge.
- Updated dependencies [b6080bc]
- Updated dependencies [be13b60]
  - @build-once-spa/governance@0.52.0

## 0.7.13

### Patch Changes

- Updated dependencies [c3df6ba]
- Updated dependencies [b6afc35]
  - @build-once-spa/governance@0.51.0

## 0.7.12

### Patch Changes

- Updated dependencies [f81adc5]
  - @build-once-spa/governance@0.50.0

## 0.7.11

### Patch Changes

- e2240f9: Lift CLI response/output-format contracts (`@build-once-spa/contracts/cli`) and closed-world `deploy-cli` config enums with frozen `as const` objects and 1-line runtime type guards (`RFC-001 §6.7`).
- Updated dependencies [b54d1c9]
- Updated dependencies [e2240f9]
  - @build-once-spa/governance@0.49.0
  - @build-once-spa/contracts@0.6.0

## 0.7.10

### Patch Changes

- Updated dependencies [da6692d]
  - @build-once-spa/governance@0.48.0

## 0.7.9

### Patch Changes

- Updated dependencies [e218726]
  - @build-once-spa/k8s-paas@0.3.0

## 0.7.8

### Patch Changes

- Updated dependencies [b5de48e]
  - @build-once-spa/governance@0.47.0

## 0.7.7

### Patch Changes

- Updated dependencies [395ba2b]
  - @build-once-spa/governance@0.46.0

## 0.7.6

### Patch Changes

- Updated dependencies [b156d37]
- Updated dependencies [8becf98]
  - @build-once-spa/k8s-paas@0.2.0
  - @build-once-spa/governance@0.45.0

## 0.7.5

### Patch Changes

- Updated dependencies [1651add]
- Updated dependencies [e6f61e0]
  - @build-once-spa/governance@0.44.0

## 0.7.4

### Patch Changes

- Updated dependencies [4ad8e52]
- Updated dependencies [7836414]
  - @build-once-spa/governance@0.43.0

## 0.7.3

### Patch Changes

- Updated dependencies [0694efc]
  - @build-once-spa/governance@0.42.0

## 0.7.2

### Patch Changes

- Updated dependencies [437d112]
- Updated dependencies [2f2e2a9]
- Updated dependencies [8eb5f6f]
  - @build-once-spa/governance@0.41.0

## 0.7.0

### Minor Changes

- 17befc5: Add schema-validated `base -> channel -> env` release-channel configuration overlay system (`releaseChannels.ts`), lockfile fingerprinting, deterministic per-channel manifest output, and `release-channels` CLI command (`--channel`, `--env`, `--dry-run`, `--json`).

## 0.6.16

### Patch Changes

- Updated dependencies [aab4439]
  - @build-once-spa/governance@0.39.0

## 0.6.15

### Patch Changes

- Updated dependencies [3abe8f2]
  - @build-once-spa/governance@0.38.0

## 0.6.14

### Patch Changes

- Updated dependencies [6a60f05]
  - @build-once-spa/governance@0.37.0

## 0.6.13

### Patch Changes

- Updated dependencies [d502352]
- Updated dependencies [48f336c]
  - @build-once-spa/governance@0.36.0

## 0.6.12

### Patch Changes

- Updated dependencies [e0e3b7c]
  - @build-once-spa/governance@0.35.0

## 0.6.11

### Patch Changes

- Updated dependencies [7390244]
  - @build-once-spa/governance@0.34.0

## 0.6.10

### Patch Changes

- Updated dependencies [3a62ae4]
  - @build-once-spa/governance@0.33.0

## 0.6.9

### Patch Changes

- Updated dependencies [215075e]
  - @build-once-spa/governance@0.32.0

## 0.6.8

### Patch Changes

- Updated dependencies [74ede13]
- Updated dependencies [f910f30]
  - @build-once-spa/governance@0.31.0

## 0.6.7

### Patch Changes

- 482d723: Standardize root and workspace `package.json` contracts (`type: module`, `packageManager`, `devEngines`, `./package.json` exports, explicit `sideEffects`, scoped `engines`, and package metadata hygiene lint), add configurable workflow/CLI npm provenance (`--provenance` / `--no-provenance` / `auto` with per-package `publishConfig.provenance`), and align `@build-once-spa/agentic` observability and `aiContext` documentation (`#480`, `#177`, `#230`).
- Updated dependencies [c4be2d3]
- Updated dependencies [482d723]
  - @build-once-spa/governance@0.30.0

## 0.6.6

### Patch Changes

- Updated dependencies [88fcfeb]
- Updated dependencies [713d112]
- Updated dependencies [bc482a0]
- Updated dependencies [2d063e5]
  - @build-once-spa/governance@0.29.0

## 0.6.5

### Patch Changes

- 93e2774: Add reusable continuous-to-discrete quantizer (`createContinuousQuantizer`, `createUniformQuantizer`), configurable continuous arrow-first function lint (`lint.functions` / `RFC-001-PREFER-ARROW-FUNCTIONS`), and `pull_request.types` (`ready_for_review`, `edited`, `labeled`, `unlabeled`) across Platform workflows and governance scaffolds.
- Updated dependencies [93e2774]
  - @build-once-spa/governance@0.28.0

## 0.6.4

### Patch Changes

- 479b1e2: Raise `DEFAULT_SELECTOR_TIMEOUT_MS` in `deploy-cli` browser smoke polling from `3000` ms to `10000` ms so cold-CDN multi-script SPA boots (e.g., `best-media`) finish hydrating before `browser-dom-render` fails. Also assert semver matching in `@build-once-spa/contracts` surface tests so automated Changeset version bumps pass cleanly.
- Updated dependencies [479b1e2]
  - @build-once-spa/governance@0.27.0

## 0.6.3

### Patch Changes

- 2218423: Poll `document.querySelector(expectSelector)` every 100ms up to `selectorTimeoutMs` (default 3000ms) after `settleMs` in browser smoke runners so async SPA hydration finishes reliably before asserting DOM readiness.
- ea45b1d: Raise `DEFAULT_SELECTOR_TIMEOUT_MS` in `deploy-cli` browser smoke polling from `3000` ms to `10000` ms so cold-CDN multi-script SPA boots (e.g., `best-media`) finish hydrating before `browser-dom-render` fails. Also assert semver matching in `@build-once-spa/contracts` surface tests so automated Changeset version bumps pass cleanly.
- 116a771: Add configurable workspace dependency-depth guardrail (`lint.structure.dependencyDepth`, `analyzeWorkspaceDependencyDepth`, `checkWorkspaceDependencyDepth`, and `build-once-gov check-deps`), configurable encapsulation guardrails (`lint.structure.upwardImportDepth`, `lint.structure.moduleExports`, `lint.structure.unusedSymbols` flagging unused imports and test-only/unused exports) (`#447`), and expose decoupled lightweight subpath exports (`./config`, `./context`, `./handoff`, `./parallel`, `./tracker`, `./lint`, `./changeset`, `./validators`) without transitive TypeScript AST linter loading (`#445`).
- Updated dependencies [116a771]
- Updated dependencies [bff88cb]
  - @build-once-spa/governance@0.26.0

## 0.6.2

### Patch Changes

- Updated dependencies [e938b49]
  - @build-once-spa/governance@0.25.0

## 0.6.1

### Patch Changes

- Updated dependencies [3ab90e2]
  - @build-once-spa/governance@0.24.0

## 0.6.0

### Minor Changes

- 8207184: **What Changed & Why It Matters:** Added schema-versioned (`1.0.0`) environment config validation, allowlist resolution, secret-leak scanning, and HMAC-SHA256 overlay signing/verification (`configSecretsLoader` / `configOverlaySigner` + `build-once-spa config validate|resolve`) to `@build-once-spa/deploy-cli`, paired with pure CDK signed runtime-config overlay artifact emission (`runtimeConfigOverlay`) in `@build-once-spa/cdk-spa-preview`.
  
  - Closes `#393`.
- 58bcde9: **What Changed & Why It Matters:** Added cross-org/repo ProjectV2 board auto-upsert (`board-upsert`), configurable ticket-creation field + ProjectV2 membership floor (`ticket-create-validate`), consolidated deterministic publish-safety audit (`audit-publish-safety`) and validator inventory in `@build-once-spa/governance`, and reusable RFC-005 box-containment DOM probe + live-origin `version.json` SHA/HTML freshness verifier in `@build-once-spa/deploy-cli`.
  
  - Resolves `build-once-spa/Build-Once-SPA-Platform#425`, `#249`, `#222`.

### Patch Changes

- Updated dependencies [58bcde9]
  - @build-once-spa/governance@0.23.0

## 0.5.15

### Patch Changes

- Updated dependencies [6fb10b3]
  - @build-once-spa/governance@0.22.0

## 0.5.14

### Patch Changes

- 4d1c22d: **What Changed & Why It Matters:** Updated `package.json` `#subpath` `"imports"` condition maps across all seven `@build-once-spa/*` packages to resolve `"types"` to compiled `./dist/*.d.ts` declarations rather than raw `./src/*.ts` files, while enabling `"customConditions": ["@openclient/source"]` in monorepo `tsconfig.base.json` so workspace builds stay cleanly source-linked. Downstream consumers using `moduleResolution: NodeNext` without `esModuleInterop: true` no longer fail `tsc --noEmit` inside packaged `src/*.ts` files.
  
  - Resolves `build-once-spa/Build-Once-SPA-Platform#365`.
- Updated dependencies [4d1c22d]
  - @build-once-spa/governance@0.21.1

## 0.5.13

### Patch Changes

- 8712555: **What Changed & Why It Matters:** Promoted nine engineering, documentation, and workflow invariants to mechanical enforcement in `@build-once-spa/governance` (`1:1` mirrored unit tests with documented deterministic exemptions, `coverage.includes` completeness auditing, `#subpath` import enforcement, repo-wide composition-root defaults/env boundary checks, living package-doc sync, handoff freshness cadence, assign-at-start checks, explicit merge-queue validation, clickable reference hygiene, and living visual-doc provenance), fixed reusable deployment workflow SHA propagation (`Build-Once-SPA-Platform#360`), and brought every platform package and example application into full `v2.49` strict TypeScript and modular structural compliance.
  
  - Resolves `Build-Once-SPA-Platform#358`, `#359`, `#152`, `#150`, `#156`, `#179`, `#174`, `#173`, `#165`, `#292`, and `#360`.
- Updated dependencies [8712555]
  - @build-once-spa/governance@0.21.0

## 0.5.12

### Patch Changes

- Updated dependencies [2384468]
  - @build-once-spa/governance@0.20.0

## 0.5.11

### Patch Changes

- Updated dependencies [1144ce3]
  - @build-once-spa/governance@0.19.0

## 0.5.10

### Patch Changes

- Updated dependencies [7c8f446]
  - @build-once-spa/governance@0.18.0

## 0.5.9

### Patch Changes

- Updated dependencies [2dd90b7]
  - @build-once-spa/governance@0.17.0

## 0.5.8

### Patch Changes

- Updated dependencies [72632ac]
  - @build-once-spa/governance@0.16.0

## 0.5.7

### Patch Changes

- Updated dependencies [96d595d]
- Updated dependencies [6479b7b]
- Updated dependencies [3d002e0]
- Updated dependencies [dbf8aeb]
- Updated dependencies [b8f955b]
- Updated dependencies [e255471]
- Updated dependencies [22227ff]
  - @build-once-spa/governance@0.15.0

## 0.5.6

### Patch Changes

- Updated dependencies [f28256e]
- Updated dependencies [ccc0f0f]
  - @build-once-spa/governance@0.14.0

## 0.5.5

### Patch Changes

- Updated dependencies [6cd54b4]
  - @build-once-spa/governance@0.13.0

## 0.5.4

### Patch Changes

- Updated dependencies [20040b0]
  - @build-once-spa/governance@0.12.0

## 0.5.3

### Patch Changes

- Updated dependencies [0790017]
  - @build-once-spa/governance@0.11.0

## 0.5.2

### Patch Changes

- Updated dependencies [7af4d51]
  - @build-once-spa/governance@0.10.0

## 0.5.1

### Patch Changes

- Updated dependencies [c3bb237]
  - @build-once-spa/governance@0.9.0

## 0.5.0

### Minor Changes

- 14b5a77: Add `listPreviewChannels` and quota-aware `ensurePreviewChannel` (bounded eviction of oldest closed-PR `pr-*` channels on `429 RESOURCE_EXHAUSTED`, never evicting open PRs when known or `live`), wire channel-ensure-before-upload into the reusable Firebase Hosting workflow, and add merge-triggered warning-only preview cleanup for Firebase Hosting and S3/CloudFront workflows so cleanup failures emit `::warning::` without blocking ticket completion.
  
  Require merge queues in the handoff template and governance docs to include package release/publish PRs (for example `chore(release): version packages` / `changeset-release/main`) as publish approval gates with post-publish verification.

### Patch Changes

- Updated dependencies [c8f5ce5]
- Updated dependencies [14b5a77]
- Updated dependencies [f4d5365]
  - @build-once-spa/governance@0.8.0

## 0.4.5

### Patch Changes

- Updated dependencies [0d52cba]
- Updated dependencies [69ef426]
  - @build-once-spa/governance@0.7.0

## 0.4.4

### Patch Changes

- Updated dependencies [2759d0e]
  - @build-once-spa/governance@0.6.0

## 0.4.3

### Patch Changes

- Updated dependencies [cbbb082]
- Updated dependencies [7689fb3]
  - @build-once-spa/governance@0.5.0

## 0.4.2

### Patch Changes

- 8000502: Harden headless Chrome browser-smoke startup with a 30s minimum startup timeout, bounded retries on fresh profiles, dbus-noise-filtered diagnostics, and an actionable `contents: write` hint when automated revert-branch creation fails with 404.
- Updated dependencies [5cba552]
- Updated dependencies [41b8d73]
  - @build-once-spa/governance@0.4.0

## 0.4.1

### Patch Changes

- Updated dependencies [017aef3]
  - @build-once-spa/governance@0.3.0

## 0.4.0

### Minor Changes

- 99d8076: ### What Changed & Why It Matters
  
  Brings all six agentic control-plane pillars (`RFC-007`) to executable parity and enables seamless, privacy-safe adoption of alternative coding tools (`Freebuff`, `OpenCode`, `Claude Code`, `Codex CLI`, `Gemini CLI`, `Cursor`, `Copilot`, `Aider/Ollama`) while cutting agent token burn during verification loops:
  
  - **`@build-once-spa/agentic`:** Added top-level `build-once-agentic handoff --to <tool>` (`#60`, `RFC-006 §2.4`) with `403 PRIVACY_EGRESS_BLOCKED` fail-closed protection and deterministic Turn-1 `CONTEXT_ECHO` verification; expanded `DEFAULT_AGENT_TARGETS` from 7 to 11 tools; added decomposed focused sub-module matching in `DEFAULT_CONTEXT_PROFILES`; added empirical quota/cost advisories (`--agy-remaining-pct`) to `observe summary`; added `--compact` single-line output across commands; aligned `AGENTIC_CLI_VERSION` to `0.3.0`.
  - **`@build-once-spa/governance`:** Added delta-first `--compact` mode (`lint`, `rfc-score`, `check-changeset`, `check-pr`, `check-quality`, `coverage-gate`); added zero-dependency `<= 600`-token stdio JSON-RPC 2.0 MCP server via `build-once-gov mcp [--task-class <cls>]` (`#37`); enforced uniform `AGENTIC_KILL_SWITCH=1` (`409 Kill Switch Active`) across remote mutating commands (`ticket-delivery`, `sync-parent-issue`, `setup-app-secrets`, and MCP `ticket_delivery`).
  - **`@build-once-spa/deploy-cli` & CI:** Added `--verify-url <origin>` post-rollback SHA verification (`422` fail-closed on mismatch) to `rollback` and wired it into `reusable-firebase-hosting-deploy.yml`.
  - **Agent-Native Discovery (`#36`):** Added root `llms.txt` and truncation-proof `docs/agent-setup.md` (`End of setup file.`).

### Patch Changes

- b055f41: ### What Changed & Why
  
  - **Problem:** In `bin/cli.mjs` across `@build-once-spa/governance`, `@build-once-spa/deploy-cli`, and `@build-once-spa/npm-publisher`, setting `process.exitCode = 1` lived inside the `else if (!response.ok)` branch after `if (typeof response.rawText === 'string')`. As a result, any failing command returning `rawText` (including `--compact` and `--format markdown` failures) exited with status `0` unless an explicit `response.exitCode` was set.
  - **Fix:** Decoupled exit-code evaluation from stdout/stderr formatting (matching `@build-once-spa/agentic`) so explicit numeric `response.exitCode` takes precedence and any `!response.ok` result always exits with code `1`.
  - **Verification:** Added a subprocess CLI regression test verifying that failing `--compact` commands return exit status `1` while passing `--compact` commands return exit status `0`.
- Updated dependencies [99d8076]
- Updated dependencies [b055f41]
- Updated dependencies [a26cb2b]
- Updated dependencies [02b28a7]
  - @build-once-spa/governance@0.2.0

## 0.3.0

### Minor Changes

- a5206bf: ### What Changed & Why It Matters
  
  Adds zero-click Firebase Hosting site auto-provisioning and multi-subpath SPA stamping for GCP Firebase Hosting Spark rollouts (`bbcawodu/portfolio#46`):
  
  - Adds `ensureFirebaseHostingSite` (`GET` -> `404` -> `POST /v1beta1/projects/{projectId}/sites?siteId={siteId}`) so CI workflows auto-create missing Firebase Hosting sites idempotently with zero Console clicks.
  - Upgrades `stamp-static --platform firebase-hosting` with optional `--site` / `--project` flags to emit `.firebaserc` target bindings and auto-discovered nested subpath SPA rewrites (`/defense/**`, `/finance/**`, `/bio/**`).
  - Upgrades `reusable-firebase-hosting-deploy.yml` with idempotent site provisioning, `post-build-command`, and multi-subpath live Chromium verification, and adds `firebase-hosting.yml` deploying `Build-Once-SPA-Platform` to `openweb-static-hosting`.

## 0.2.0

### Minor Changes

- 5406ce7: ### What Changed & Why It Matters
  
  - **Automated origin rollback & unmerged revert PR (`#63`):** Added `isAgenticKillSwitchActive`, `resolveLastLiveVerifiedSha`, and `openAutoRevertPullRequest` to `@build-once-spa/deploy-cli` so post-deploy live verification failures can automatically restore the last `delivery:live-verified` release on Firebase Hosting (via REST `v1beta1`) and open an unmerged conflict-free `revert/sha-*` PR for human review — while halting immediately whenever `AGENTIC_KILL_SWITCH=1` is set and failing safe on HTTP `401`/`403`.
  - **Verified GCP & Firebase Hosting Spark bootstrap runbook (`#68`):** Added `docs/gcp-firebase-spark-bootstrap-runbook.md` with a verified 7-screen Console walkthrough (Spark `$0` free baseline, 5 static sites, optional `$5` Cloud Billing budget alerts, 4 required APIs, keyless `firebase-deployer` SA, GitHub OIDC Workload Identity Federation, and GitHub Actions secrets).

## 0.1.6

### Patch Changes

- 81effb2: ### What Changed & Why It Matters
  
  Previously, `@build-once-spa/deploy-cli` was coupled exclusively to AWS S3 and CloudFront, leaving static site deployments blocked whenever AWS CloudFront account restrictions applied.
  
  `@build-once-spa/deploy-cli` now ships a provider-agnostic **`HostingProviderAdapter`** port (`resolveHostingProviderAdapter`, `createAwsS3CloudFrontAdapter`, `createGcpFirebaseHostingAdapter`, and dual-mode **`createFirebaseHostingRestClient`** for Firebase Hosting REST `v1beta1` using keyless GCP Workload Identity Federation OAuth tokens), adds `'firebase-hosting'` support to `stamp-static` (emitting `firebase.json`) and `verify`, adds `preview-cleanup` and `rollback` CLI commands, enforces verified Firebase Spark free-tier quotas (`10 GiB` storage / `2 GiB` single-file cap / `14d` preview TTL), and includes `.github/workflows/reusable-firebase-hosting-deploy.yml`.
