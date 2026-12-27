<div align="center">

# Contributing to Build-Once SPA Platform

**End-to-end onboarding for RFC-001 through RFC-007 (`v2.49`, `98` rules / `43` static mechanical), maximum-strict TypeScript packages governing polyglot `[0, 1]` repos, multi-org GitHub App governance, `npmjs.org` Org publishing, and zero-wildcard AWS CDK deployments.**

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![RFC Manifest v2.49](https://img.shields.io/badge/Standard-RFCs%20v2.49%20(98%20Rules)-0ea5e9.svg)](https://github.com/bbcawodu/engineering-rfcs)
[![Pure npmjs.org](https://img.shields.io/badge/Registry-npmjs.org%20Org%20Publish-cb3837.svg)](#4-npm-publishing-onboarding-build-once-spa-on-npmjsorg)
[![AWS CDK](https://img.shields.io/badge/AWS%20CDK-Zero--Wildcard%20IAM-FF9900.svg)](#5-aws-onboarding--cdk-deployment)

**Jump to:** &nbsp; [**🧰 Full Stack Onboarding ↗**](https://github.com/bbcawodu/engineering-rfcs/blob/main/docs/TECH_STACK_ONBOARDING.md) &nbsp;·&nbsp; [**📖 README →**](./README.md) &nbsp;·&nbsp; [**🧭 Codebase Tour →**](./CODEBASE_TOUR.md) &nbsp;·&nbsp; [**🎬 Visual Demo →**](./DEMO.md) &nbsp;·&nbsp; [**📐 Engineering RFCs ↗**](https://github.com/bbcawodu/engineering-rfcs) &nbsp;·&nbsp; [**🔒 Security Policy →**](./SECURITY.md) &nbsp;·&nbsp; [**🤝 Code of Conduct →**](./CODE_OF_CONDUCT.md)

</div>

> [!IMPORTANT]
> **Problem-first contribution rule:** Open an issue before introducing new `@build-once-spa/*` packages, changing runtime base-path contracts, or widening AWS IAM permissions so architecture and RFC boundaries stay aligned.

---

## Key Terms (Formal & Plain Language)

- **Build-Once Artifact Promotion:** Compiling a frontend bundle once and deploying the exact same hashed files across preview, staging, and production origins via runtime base-path resolution rather than rebuilding per environment.
- **Topological Publish Order (DAG):** Publishing workspace packages strictly from leaves (zero internal dependencies) upward to dependent packages so every `npm publish` resolves valid semver dependencies immediately.
- **Granular Access Token (GAT):** A scoped `npmjs.org` token restricted to a single npm organization or package list, saved once as a GitHub Organization secret (`NPM_TOKEN`) for automated CI publishing.
- **Sigstore Provenance (`--provenance`):** Cryptographic attestation signed by GitHub Actions proving a published npm tarball came directly from a specific commit and workflow run.
- **GitHub OIDC Federation:** Short-lived, tokenless AWS authentication using OpenID Connect (`aws-actions/configure-aws-credentials`) instead of storing static `AWS_ACCESS_KEY_ID` secrets in GitHub.
- **Continuous `[0, 1]` Typing Topology & SARIF 2.1.0:** A dimmer-switch strictness model letting legacy directories adopt gradual floors while changed PR files ratchet upward (`newCodeFloor`), combined with standard SARIF 2.1.0 ingestion from `mypy`, `pyright`, `ruff`, Roslyn, `clang-tidy`, and `eslint`.
- **AWS CDK Bootstrap:** One-time provisioning of the `CDKToolkit` staging bucket and deployment roles required in an AWS account/region before `cdk deploy` can upload assets.

---

## 1. Ecosystem & GitHub Org Topology

This repository is **Layer 0** of the multi-organization workspace:

- Personal RFCs & CS Guides: [bbcawodu/engineering-rfcs ↗](https://github.com/bbcawodu/engineering-rfcs)
- Platform Org (this repo, `@build-once-spa/*`): [build-once-spa/Build-Once-SPA-Platform ↗](https://github.com/build-once-spa/Build-Once-SPA-Platform)
- Client Ecosystem Org (`@openwebclient/*`, Composer, Security Plane): [github.com/openwebclient ↗](https://github.com/openwebclient)

- **Cross-Org Governance Auth (Zero PAT Sprawl):** Cross-repository ticket sync (`@build-once-spa/governance`) uses a single least-privilege GitHub App stored in Organization Actions Secrets (`GOV_APP_ID` + `GOV_APP_PRIVATE_KEY`) minting 1-hour RS256 per-owner tokens—see the canonical [**Full Tech Stack Onboarding Guide ↗**](https://github.com/bbcawodu/engineering-rfcs/blob/main/docs/TECH_STACK_ONBOARDING.md) for the complete Layers 0–5 setup across all repositories.

Always land and publish Layer 0 (`@build-once-spa/*`) changes **before** updating downstream Layer 1 (`openwebclient/openwebclient`) or Layer 2 (`best-media-software-system-ever`, `openclient-security-plane`) repositories.

---

## 2. Local Prerequisites & First-Run Setup

Install the pinned toolchain before running any commands:

- **Node.js:** `>= 22.18.0` (pinned in [`.nvmrc`](./.nvmrc) — run `nvm use`)
- **npm:** `>= 10`
- **GitHub CLI (`gh`):** authenticated to `github.com` for workflow inspection and PRs
- **AWS CLI v2 (`aws`):** required only for live AWS CDK deployments (local unit, integration, and synthesized CDK IAM tests run with `$0` cloud spend)

Clone, install, and run the full local verification gate:

```bash
git clone https://github.com/build-once-spa/Build-Once-SPA-Platform.git
cd Build-Once-SPA-Platform
nvm use
npm ci
npm run typecheck
npm run lint
npm run build
npm run test:coverage:gate
npm run test:cdk
npm run quality:check
```

---

## 3. Coding & Architecture Standards (`engineering-rfcs@v2.49` · 98 Rules / 43 Static Mechanical)

- **Strict TypeScript Authoring, Polyglot Governance:** All `@build-once-spa/*` packages are authored in maximum-strict TypeScript (`0 any`, zero `@ts-ignore`/`@ts-expect-error`/`@ts-nocheck`, consumable by both plain JS and strict TS apps), while `@build-once-spa/governance@0.1.5` configurably governs external TS, JS, Python, C#/ASP.NET, and C++ repos across `[0, 1]`.
- **Modularity & Filesystem-to-Package Bijection:** Keep every publishable `@build-once-spa/*` package directly under `packages/<pkg>/`, keep non-test source files `<= 150 LOC` soft target (`<= 250 LOC` hard ceiling), export at most one class per file, and include a barrel `index.ts` in every source subdirectory.
- **RFC-001 §7.5 Readability & Hygiene:** Place fail-fast guards first, separate logical phases with single blank lines, document exported interfaces/object types with concise intent-level JSDoc, and forbid uncommented empty `catch {}` blocks.
- **Zero-Wildcard CDK IAM:** Keep `BuildOnceSpaConstruct` and `CodeArtifactRegistryConstruct` free of wildcard IAM actions (`*` / `service:*`), wildcard resources (`*`), and unguarded public S3 buckets.
- **Cloud-Agnostic Capability Contracts:** Keep vendor-specific deployment stamping inside `@build-once-spa/deploy-cli` (`stamp-static --platform <id>`) rather than inline CI scripts.
- **Pre-Publish Safety:** Never commit `.env`, `.DS_Store`, `cdk.out/`, credentials, or hardcoded workstation paths.

---

## 4. npm Publishing Onboarding (`@build-once-spa/*` on `npmjs.org`)

All 8 `@build-once-spa/*` packages publish directly to public `npmjs.org` via `.github/workflows/publish-packages.yml` on every push to `main` (skipping versions that are already live).

### A. One-Time Org Maintainer Setup

1. Create or verify the npm organization scope:
   - [npmjs.com Org Create (`build-once-spa`) ↗](https://www.npmjs.com/org/create)
2. Create a Granular Access Token on npmjs:
   - [npmjs.com New Token ↗](https://www.npmjs.com/settings/~/tokens/new)
   - **Token name:** `github-org-build-once-spa-publish`
   - **Packages and scopes -> Permissions:** `Read and write`
   - **Packages and scopes -> Select packages:** Select organizations -> `build-once-spa`
   - **Organizations -> Permissions:** `No access`
   - **Bypass two-factor authentication (2FA):** Checked (required for headless GitHub Actions publishing)
3. Save the token once as a GitHub Organization Actions secret:
   - [GitHub Org Actions Secrets (`build-once-spa`) ↗](https://github.com/organizations/build-once-spa/settings/secrets/actions)
   - **Secret name:** `NPM_TOKEN`
   - **Repository access:** All repositories (or explicitly select `Build-Once-SPA-Platform`)

### B. Day-to-Day Release Workflow

1. Bump versions in each changed `packages/*/package.json` (and matching internal `@build-once-spa/*` dependency ranges).
2. Validate publish readiness and run a topological dry-run locally:

```bash
npm run release:check
npm run publish:packages -- --dry-run
```

3. Merge your PR into `main`. GitHub Actions automatically builds, runs all checks, writes a temporary `0600` `.npmrc`, publishes every unpublished `@build-once-spa/*` package in topological DAG order with `--provenance`, and skips already-published versions.

### C. Local Registry Testing (Optional Verdaccio Loop)

Test full tarball installation locally without touching `npmjs.org`:

```bash
# Terminal 1: start local Verdaccio on 127.0.0.1:4873
npm run registry:local

# Terminal 2: publish all workspace packages to local Verdaccio
NPM_REGISTRY_URL=http://127.0.0.1:4873 npm run publish:packages
```

Never commit auth tokens into `.npmrc` files.

---

## 5. Org-Scale AWS Credential Onboarding & CDK Deployment

Local CDK IAM policy assertions (`npm run test:cdk`) require **zero AWS credentials**. Complete the steps below when deploying live AWS S3 + CloudFront hosting (`examples/cdk-app`) or private CodeArtifact registries.

> **Zero Root · Zero Static Keys (`RFC-003 §2.3`):** Humans authenticate via **AWS IAM Identity Center (`aws sso login`)**; CI/CD authenticates via **GitHub Actions OIDC + IAM Permission Boundary**. Never use the AWS Root user or long-term `AKIA*` access keys.

### A. Human Engineers — AWS IAM Identity Center (SSO)

Configure once via `aws configure sso` (or copy the org `[sso-session]` block into `~/.aws/config`), then refresh short-lived STS tokens on demand:

```bash
aws sso login --sso-session org-sso
aws sts get-caller-identity --profile org-admin
```

### B. One-Time CDK Account Bootstrap

Bootstrap each AWS account and region once before your first `cdk deploy`:

```bash
npx aws-cdk bootstrap aws://<ACCOUNT_ID>/<REGION> --profile org-admin
```

> [!NOTE]
> **New AWS Account CloudFront Verification:** Brand-new AWS accounts must complete AWS CloudFront account verification (via AWS Support Center) before `BuildOnceSpaConstruct` can create CloudFront distributions. Until unlocked, local `cdk synth` and `npm run test:cdk` remain fully usable at `$0`.

### C. Synthesize, Diff, Deploy & Teardown (`examples/cdk-app`)

```bash
cd examples/cdk-app
npx aws-cdk synth -c appName=portfolio -c env=prod --profile org-admin
npx aws-cdk diff -c appName=portfolio -c env=prod --profile org-admin
npx aws-cdk deploy -c appName=portfolio -c env=prod --profile org-admin
# Tear down ephemeral preview stacks when finished:
npx aws-cdk destroy
```

### D. GitHub Actions OIDC & Free-Tier Guardrails

- Configure CI deployments using GitHub OIDC (`role-to-assume` scoped to `repo:build-once-spa/Build-Once-SPA-Platform:ref:refs/heads/main`) — never store long-lived `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` secrets.
- Keep zero idle NAT Gateways, enforce S3 lifecycle expiry (`previewExpirationDays`) on ephemeral PR prefixes, and keep `cdk.out/` gitignored.

---

- **Executable RFC Compliance Scoring (`rfc-score`, `RFC-001 Section 10.5`):** PRs are automatically scored `0–100` against an injectable `rules/rfc-manifest.json` (defaults to `bbcawodu/engineering-rfcs@v2.49`, `98` rules: `43` static mechanical + `55` semantic across `7` RFCs, overrideable via `--rfc-repo` / `--rfc-source` / `RFC_REPO`, with `--language`, `--runtime`, `--typing-strictness`, and `--sarif-in`). Hard-fail gates enforce pinned tags (`FM-1`), deterministic-only Tier 1 `MUST` blocking (`FM-2` — `--ai-advisory` is strictly non-blocking), diff + glob scoping (`FM-3`), and offline fallback resilience (`FM-4`).

```bash
node packages/governance/bin/cli.mjs rfc-score --root . --ref v2.49 --base origin/main --format markdown
```

## 6. Pull Request & Merge Gate Checklist

Run all checks locally and ensure zero warnings or skipped tests before opening a PR:

```bash
npm run typecheck
npm run lint
npm run build
npm run test:coverage:gate
npm run test:cdk
npm run quality:check
```

- Complete every section of `.github/PULL_REQUEST_TEMPLATE.md` (verified by `npm run quality:check`).
- Coverage floors (`80%` lines / `75%` branches / `80%` functions) must pass without lowering thresholds.
- Never force-push `main`; all changes land through protected PR merge gates.

---

## 7. AI-Assisted Contributions (`RFC-004`)

AI assistants are welcome under [**RFC-004 — AI Usage, Agentic Governance & Verification Invariants ↗**](https://github.com/bbcawodu/engineering-rfcs/blob/main/rfcs/rfc-004/README.md):
- **Human Ownership & Post-Edit Proof (`MUST`):** Review every AI-generated line, execute all local checks *after* your final edit, and confirm the AI verification checkbox in `.github/PULL_REQUEST_TEMPLATE.md`.
- **Zero Placeholder Stubs & Zero Fabrication (`MUST`):** `@build-once-spa/governance lint` mechanically blocks `TODO: implement` / `Not implemented` stubs in production code; verify every cited URL, benchmark, and console UI step against live sources.
- **Data Privacy (`MUST`):** Never paste credentials, `.env` files, PII, or proprietary former-employer code into external prompts or commits.
- **Single-Source Agent Contract (`SHOULD`):** Follow [`AGENTS.md`](./AGENTS.md) and keep blocking CI checks strictly deterministic (`FM-2`).

---

## Where to Go Next

- [**Platform Hub (`README.md`) →**](./README.md) · [**Governance Package & Polyglot `[0, 1]` Docs →**](./packages/governance/README.md) · [**Visual Walkthrough (`DEMO.md`) →**](./DEMO.md)
