<div align="center">

# Shared CI Build Job Artifacts Contract

**Authoritative specification for [`reusable-shared-build.yml`](../../.github/workflows/reusable-shared-build.yml): cross-repo duplication inventory, applicability guardrails, immutable SHA-keyed artifacts, fork-PR untrusted-artifact isolation, and zero-downtime rollback.**

[![Reusable Workflow](https://img.shields.io/badge/Workflow-reusable--shared--build.yml-0ea5e9.svg)](../../.github/workflows/reusable-shared-build.yml)
[![Pilot Delivery](https://img.shields.io/badge/Pilot-build--once--delivery.yml-22c55e.svg)](../../.github/workflows/build-once-delivery.yml)

**Jump to:** &nbsp; [**← Reference Index**](./README.md) &nbsp;·&nbsp; [**Duplication Inventory →**](#duplication-inventory-across-managed-repositories) &nbsp;·&nbsp; [**Applicability & Guardrails →**](#applicability-verdicts--no-adopt-guardrails) &nbsp;·&nbsp; [**Build Job Contract →**](#reusable-base-build-job-contract) &nbsp;·&nbsp; [**Fork-PR Isolation →**](#fork-pr-untrusted-artifact-isolation) &nbsp;·&nbsp; [**Rollback Path →**](#rollback-path)

</div>

---

## Problem Solved

Duplicating `actions/checkout`, `actions/setup-node`, `npm ci`, `npm run build`, and `actions/upload-artifact` across multiple repository workflows causes three recurring failures:

1. **Drift in Node Floor & Cache Keys:** Individual workflows pin stale Node versions or omit `.nvmrc` single-source floors (`RFC-001-RUNTIME-VERSION-FLOOR-AND-LATEST`), breaking native type-stripping parity.
2. **Mutable or Unpinned Artifact Names:** Non-SHA-keyed artifact names collide across concurrent PR commits, risking stale bundle deployments.
3. **Unsafe Fork-PR Artifact Consumption:** Workflows that blindly upload/download artifacts without gating downstream `pull_request` / deploy stages expose privileged `id-token` or hosting credentials to untrusted fork builds.

---

## Duplication Inventory Across Managed Repositories

| Repository | Current Build Pattern | Duplicated Steps | Pilot / Adoption Verdict |
| :--- | :--- | :--- | :--- |
| `build-once-spa/Build-Once-SPA-Platform` | `build-once-delivery.yml` | Checkout, `.nvmrc` Node setup, `npm ci`, `npm run build`, demo bundle assembly, `upload-artifact@v4` | **Adopt (Pilot)** — delegates canonical `platform-demos-dist-${{ github.sha }}` production to `reusable-shared-build.yml`. |
| `openwebclient/openwebclient` | CI / workbench bundle workflows | Checkout, Node setup, `npm ci`, `npm run build:lib`, artifact upload | **Adopt (Wave 3)** — consumes `reusable-shared-build.yml` with `build-command: npm run build:lib`. |
| `openwebclient/best-media-software-system-ever` | Composer SPA build & Firebase preview | Checkout, Node setup, `npm ci`, `npm run build`, `upload-artifact@v4` | **Adopt (Wave 3)** — consumes `reusable-shared-build.yml` after upstream `@openclient/*` publish. |
| `bbcawodu/portfolio` | Static site build & Firebase deploy | Checkout, Node setup, `npm ci`, `npm run build`, `version.json` stamp | **Adopt (Wave 3)** — compatible with standard `npm ci && npm run build` + `artifact-path: dist`. |
| `openwebclient/openclient-security-plane` | AWS CDK synthesis & wire tests | Multi-stack CDK synth (`npx cdk synth`), Wire API mocks | **No-Adopt (Guardrail)** — produces IAM/CDK templates rather than immutable SPA `dist/` bundles. |
| `bbcawodu/engineering-rfcs` | Pure Markdown & JSON manifest repo | Manifest validation only (no `dist/` build artifact) | **No-Adopt (Guardrail)** — no compiled bundle or static artifact to upload. |

---

## Applicability Verdicts & No-Adopt Guardrails

Adopt [`reusable-shared-build.yml`](../../.github/workflows/reusable-shared-build.yml) **only** when a repository satisfies all four criteria:

1. Uses Node.js (`>= 22.18.0` via `.nvmrc` or explicit `node-version`) with deterministic lockfile installation (`npm ci`).
2. Emits a self-contained directory artifact (`dist/`, `examples/clinical-portal/dist/`, etc.) that downstream deploy or verification jobs consume read-only.
3. Requires zero repository secrets during the build step (`permissions: contents: read`).
4. Does **not** inject environment-specific runtime secrets or per-environment URLs at build time (strict Build-Once SPA invariant).

**No-Adopt Guardrails:**

- **Never adopt** for pure documentation/RFC repositories (`bbcawodu/engineering-rfcs`) or infrastructure-only CDK/Terraform stacks (`openclient-security-plane`) where no immutable SPA artifact exists.
- **Never pass** cloud credentials, signing keys, or `SYNC_TOKEN` into `reusable-shared-build.yml` (`secrets` are intentionally omitted).
- **Never bypass** downstream `needs:` stage DAG verification (`typecheck-and-lint`, `coverage-and-integration-gate`) before `deploy-*` jobs download the emitted artifact.

---

## Reusable Base Build Job Contract

Workflow file: [`.github/workflows/reusable-shared-build.yml`](../../.github/workflows/reusable-shared-build.yml)

| Contract Surface | Name | Type / Default | Semantics |
| :--- | :--- | :--- | :--- |
| Input | `node-version-file` | `string` (`".nvmrc"`) | Single-source Node floor file when `node-version` is empty. |
| Input | `node-version` | `string` (`""`) | Optional explicit Node version override. |
| Input | `install-command` | `string` (`"npm ci"`) | Deterministic lockfile installation command. |
| Input | `build-command` | `string` (`"npm run build"`) | Primary build command producing immutable outputs. |
| Input | `assemble-command` | `string` (`""`) | Optional multi-app assembly command before upload. |
| Input | `artifact-name` | `string` (**required**) | Must include `${{ github.sha }}` to guarantee SHA immutability. |
| Input | `artifact-path` | `string` (**required**) | Path uploaded by `actions/upload-artifact@v4`. |
| Input | `retention-days` | `number` (`1`) | Short-lived retention minimizing stale artifact exposure. |
| Input | `if-no-files-found` | `string` (`"error"`) | Fails closed when build emits zero files. |
| Output | `artifact-name` | `string` | Echoed artifact name consumed by downstream deploy jobs. |
| Output | `artifact-sha` | `string` | `${{ github.sha }}` provenance bound to the artifact. |

### Pilot Wiring (`build-once-delivery.yml`)

In [`.github/workflows/build-once-delivery.yml`](../../.github/workflows/build-once-delivery.yml):

- Job `shared-build` calls `./.github/workflows/reusable-shared-build.yml` and emits `platform-demos-dist-${{ github.sha }}`.
- Job `coverage-and-integration-gate` declares `needs: [shared-build]` and runs `npm run test:coverage:gate`, `npm run test:cdk`, and `npm run release:check`.
- Jobs `deploy-firebase` and `deploy-pages` declare `needs: [shared-build, typecheck-and-lint, coverage-and-integration-gate]`, preserving all required branch-protection check names (`typecheck-and-lint`, `coverage-and-integration-gate`, `deploy-firebase`, `deploy-pages`, `pr-quality-and-security-gate`).

---

## Fork-PR Untrusted-Artifact Isolation

1. **Zero Secret Exposure in Build Job:** `reusable-shared-build.yml` declares `permissions: contents: read` and accepts zero `secrets:`. Untrusted fork PR code executed during `npm ci` / `npm run build` has no access to GCP OIDC (`id-token`), Firebase tokens, GitHub App keys, or npm publish tokens.
2. **Fork-PR Deploy Isolation:** In `build-once-delivery.yml`, `deploy-firebase` explicitly enforces:
   `(github.event_name != 'pull_request' || github.event.pull_request.head.repo.full_name == github.repository)`
   ensuring artifacts built from external forks are **never** downloaded or deployed into privileged hosting channels.
3. **Never Combine `pull_request_target` with Artifact Download:** Privileged workflows must never download artifacts produced by untrusted `pull_request` runs from forks.
4. **SHA-Bound Artifact Names & Fail-Closed `if-no-files-found: error`:** Prevents cross-commit artifact aliasing and silent empty uploads; downstream deploy verification (`verifyLiveDeployment` / `verifyLiveOrigin`) re-verifies `version.json` commit SHA on live origins.

---

## Rollback Path

Rollback requires zero runtime or package changes:

1. **Caller Rollback (Single PR):** Replace `uses: ./.github/workflows/reusable-shared-build.yml` in the caller workflow with the prior inline checkout/build/`upload-artifact@v4` steps (or pin an earlier immutable release tag `@vX.Y.Z` / commit SHA for external callers).
2. **Preserved Check Names:** Because `typecheck-and-lint`, `coverage-and-integration-gate`, `deploy-firebase`, `deploy-pages`, and `pr-quality-and-security-gate` keep identical job IDs and check names, branch protection rules require zero reconfiguration during rollback.
