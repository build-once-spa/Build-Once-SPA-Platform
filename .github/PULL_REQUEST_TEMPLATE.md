## PR Checklist

> **Architecture / Contract Gate:** New packages, public API additions, edge routing changes, or schema/CDK contract changes must go through a design / TDD review before implementation.
> **Branching Policy:** Use clean branch workflows — non-urgent or extensive multi-package changes should target an integration branch before release promotion.

- [ ] **Overview Added** (concise one-line summary of what this PR does)
- [ ] **Issue / Ticket Linked**
- [ ] **Description Write-up Completed** (decisions, investigations, rejected approaches, and system impact)
- [ ] **Testing Instructions Added** (reproducible against the deployed ephemeral preview URL, not just `localhost`)
- [ ] **Testing Instructions Synced to Issue / Ticket** (QA source of truth updated)
- [ ] **Unit Tests Added / Updated**
- [ ] **Integration / Edge / CDK Assertion Tests Added / Updated**
- [ ] **Requires Lower-Env (STG / Preprod) Verification?** *(check if Yes, explain below)*
- [ ] **Requires Target Device / Downstream Consumer Repo Verification?** *(e.g., physical Smart TV WebView, packaged `file://` container, or consuming app)*
- [ ] **Backwards-Compatible Schema / Rule Migration?** *(if changing RFC manifest IDs/schema contracts: additive aliases with owner/reason/expiry, no double-scoring, historical pins untouched, docs/contract updated)*

## Release Checklist *(Releases & Device-Specific Changes Only)*

- [ ] **Target device / legacy WebView changes verified on hardware or matching engine** *(e.g., Chromium 53–70 / ES2017 legacy bundle, packaged `file://` runtime, low-memory / DRM constraints)*
- [ ] **Local edge parity & CDK synthesis verified after any env, path, or cache-policy change** (`npm run dev:edge`, `npm test`, `npm run test:cdk`)

## Linked Issue / Ticket

- Closes #

## Overview

<!-- One-line description of what this PR does. -->

## Description

<!--
Longer engineering write-up covering:
1. What this PR changes and WHY.
2. Investigations performed and what was learned (including approaches that did NOT work and why they were rejected).
3. High-level overview of any changes to how the system operates (runtime boot, edge routing, caching, security gating, CI/CD, or AWS resources) and the reasoning behind them.
-->

## Reviewer Roles

- **Major Reviewer (Domain Expert):** `@handle` — Verify Testing Instructions (both happy and sad paths) against the deployed preview environment AND perform a deep architecture/code review.
- **Minor Reviewer:** `@handle` — Perform a code review (readability, maintainability, naming, documentation, and domain awareness).

## Testing Instructions

**Deployed Ephemeral Preview URL:** `https://<preview-host>/` *(automatically backfilled by `build-once-gov sync-preview` once the PR preview deploys; client-side PRs fail `check-changeset` if this placeholder remains unreplaced)*
**Build Provenance Manifest:** `https://<preview-host>/version.json` *(confirm `commitSha` matches PR head)*

### Happy Paths to Verify
1. Open the deployed preview URL above (not just `localhost`).
2. Step-by-step verification path:
   - ...
3. Expected vs. observed behavior:
   - ...

### Sad Paths / Edge Cases to Verify
1. Invalid input, missing asset, unauthorized preview access, or fallback path:
   - ...
2. Expected error handling / guardrail behavior:
   - ...

## Before & After Visual Evidence *(UI PRs Only — RFC-005 §2.6)*

<!--
Required when changing UI files (CSS, HTML, *Styles.ts, *Render*.ts, packages/ui-*, examples/*/src) OR effectively UI-changing dependency bumps (UI/player/shared-component packages such as shared-browser-client-components / @openwebclient/* in package.json or lockfiles) or shared-workflow surface changes.
Hosted https:// image URLs only (never commit relative .png/.jpg/.webp paths); for dependency-only bumps record Before/After package versions + commit SHAs and capture on preview/live origin.
For verified pixel-neutral changes only, replace this block with:
No visual change: <concise reason>
-->

## Merge Queue

<!--
Multi-target or dependency-ordered fan-outs: persist the numbered linked queue here before reporting ready —
ordered linked targets, dependency rationale, prerequisites, stop conditions, post-step verification, and a
plan-only note that every Zone 1 action needs fresh per-action approval.
Single-step/independent work: write "No ordered merge queue required — <reason>".
Validate with: npx build-once-agentic context handoff --check HANDOFF.md --require merge-queue
-->

## Commands/Method

<!--
For derived calculations/rankings/audits/verification claims/handoffs: observable commands/queries/scripts run,
data source/selection criteria, and how the conclusion was computed.
-->

## Progress/Checkpoints

<!-- 1–3 line checkpoint updates at start, significant phase transitions, blockers, and completion. -->

## Operational Readiness Checklist

> Generate diff-scoped context items automatically with `npx build-once-gov render-checklist --base origin/main`.

### Universal Floor
- [ ] **Rollback / Revert Path:** Revert PR or roll back deployment/version cleanly without data loss.
- [ ] **Compatibility & SemVer:** Backward compatibility, additive evolution, SemVer/changeset, or planned sunset verified.
- [ ] **Monitoring & Post-Merge Verification:** Post-merge CI, live verification, or smoke checks green after merge.
- [ ] **Deterministic Gates & Safety:** Deterministic gates (`typecheck`, `lint`, `build`, `test`, `quality:check`), publish safety, post-edit verification, and AI-assisted review (`RFC-004`) completed.

### Context Extensions *(include sections matching your diff)*
- [ ] **UI Surface** *(CSS/HTML/views/components)*: Zero console errors, responsive `0px` overflow, and RFC-005 visual evidence verified.
- [ ] **Edge / Routing** *(`runtime-base-path`, `deploy-cli`, preview/hosting)*: Root & subpath deep-link parity, bare subpath `302` normalization, `404` static asset guardrail, and `version.json` provenance verified.
- [ ] **Smart TV / Player** *(`ui-player`, `platform/`, DRM/EME, `dist-legacy`)*: Legacy ES2017 / `file://` runtime safety, remote focus navigation, and DRM/EME or memory reclamation verified.
- [ ] **Cloud IAM / Backend** *(`cdk-*`, `infra/`, IAM/KMS/security)*: Least-privilege IAM/KMS policies, CDK synthesis/assertions (`npm run test:cdk`), and security boundaries verified.
- [ ] **Published Package / Config** *(`packages/*/package.json`, `src/index.ts`, `config/`)*: SemVer changeset, exported API / config data contract, and `npm run release:check` / publish safety verified.
