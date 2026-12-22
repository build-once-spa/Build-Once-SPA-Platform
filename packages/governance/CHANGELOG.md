# @build-once-spa/governance

## 0.1.12

### Patch Changes

- a347063: ### What Changed & Why It Matters
  
  Previously, post-merge terminal workflows (`reusable-static-deploy.yml`, `pages.yml`, and `publish-packages.yml`) required manually passing hardcoded `--issues` numbers—leaving merged issues stuck in `delivery:merged-pending-prod` even after live deployment and npm publish succeeded.
  
  `@build-once-spa/governance` now ships `--from-commit <sha>` and `--pending-prod` auto-discovery on `build-once-gov ticket-delivery` (via `discoverDeliveryIssuesForGithub`), and wires terminal deploy/publish workflows to automatically advance linked issues to `delivery:live-verified` (with `--tier agentic`) or `delivery:verification-failed` on failure, exiting `0` cleanly on ticket-exempt commits.

## 0.1.11

### Patch Changes

- 7ed779f: What Changed & Why It Matters:
  - Adds the provider-agnostic 5-operation `TaskTrackerAdapter` port and canonical `WorkItemRef` (`owner/repo#42` and Jira `PROJ-123`) so teams can compose `GitHub + Jira` or `GitLab + Jira` delivery workflows before implementing Tiered Verification FSM (`D7 #56`).
  - Ships `createGitHubTaskTrackerAdapter` (Issues + Projects v2 `boardSync: true`), `createJiraTaskTrackerAdapter` (Jira Cloud REST v3 + ADF comments + `boardSync: false`), `--work-items` / `--work-item` / `--jira-url` CLI flags, dual-mode wire tests (`JIRA_LIVE_URL`), and `@deprecated` `0.2.0` sunset aliases for `IssueRef` / `IssueTrackerAdapter` / `createGitHubTrackerAdapter`.
- 5bc140d: ### What Changed & Why It Matters
  
  Previously, `delivery:live-verified` treated automated CI checks, developer walkthroughs, and dedicated QA sign-off as one undifferentiated boolean. Teams had to choose between frictionless automated closing or manual spreadsheet tracking.
  
  `@build-once-spa/governance` now ships **Delivery FSM v2** with a trust-ordered verification hierarchy (`QA > dev > agentic`), a SHA-bound idempotent **Verification Ledger** comment (`<!-- bos-verification-ledger -->`) persisted across both GitHub Issues and Jira Cloud via the 5-op `TaskTrackerAdapter`, and configurable `delivery.verification.floor` (`'agentic'` default for 100% backwards compatibility; `'dev'`, `'qa'`, or `'all'` for 3-tier pre-prod and post-prod Gold Standard gates) while strictly preserving the single-active `delivery:*` label invariant.

## 0.1.10

### Patch Changes

- 2145954: ### What Changed & Why It Matters
  
  Introduces `@build-once-spa/agentic@0.1.0` (`build-once-agentic context <init|sync|check|handoff>`) as the dedicated home for model-agnostic AI context packs and upcoming agentic orchestration (`ADR-0001`, `#58`, `#59`).
  
  - **`@build-once-spa/governance`**: Marks `build-once-gov context` and `governance/src/context` exports as `@deprecated` with a stderr notice and planned sunset in `@build-once-spa/governance@0.2.0` (`RFC-001 §7.4`), keeping `0.1.x` 100% backwards-compatible.
- ee8bfbc: ### What Changed & Why It Matters
  
  Introduces the provider-agnostic `Changeset` port (`evaluateChangeset`, `ChangesetInput`, `ChangesetPolicyConfig`, `ChangesetProviderAdapter`, and `build-once-gov check-changeset`) in `@build-once-spa/governance` (`#79`) so teams on GitHub, GitLab, Jira/Linear, or local git diffs share one deterministic governance gate.
  
  - Adds wire-tested GitHub PR, GitLab MR (REST v4), and local `git diff` adapters, multi-syntax closing ticket extraction (`#123`, `owner/repo#123`, `group/sub/repo#123`, `!123`, `PROJ-123`), `.gitlab/merge_request_templates/Default.md` discovery, provider-neutral preview comments, and `@deprecated` `Pr*` / `check-pr` aliases scheduled for removal in `0.2.0`.

## 0.1.9

### Patch Changes

- 3c399ed: ## What Changed & Why It Matters
  
  Following Post-Mortem `PM-004` (`3/9` auxiliary repositories drifting on `delete_branch_on_merge=false` and missing `Protect main` rulesets), this release adds the `audit-repo-hygiene` command and exported `auditRepoHygiene` helper to `@build-once-spa/governance`.
  
  - Mechanically audits any comma-separated list of GitHub repositories for `delete_branch_on_merge === true` and an active default-branch `Protect main` ruleset (`current_user_can_bypass !== 'always'`), while gracefully recording `private-plan-hook-fallback` on GitHub Free private repositories (`HTTP 403`).

## 0.1.8

### Patch Changes

- 260571c: ## What Changed & Why It Matters
  
  Previously, `check-pr`'s `RFC-005 §2.6` visual evidence gate only checked for at least `2` hosted images across the entire Pull Request. In a multi-app monorepo (`PM-003`), a PR that modified 4 deployed websites could pass CI by attaching screenshots for only 1 site.
  
  - Extended `VisualEvidencePolicyConfig` additively with optional `surfaces` (`id`, `label`, `endpoint`, `globs`) and `sharedUiGlobs` fan-out so changing shared UI files automatically requires Before & After screenshots for every downstream deployed surface (`2 × N` hosted images plus per-surface mentions).
  - Added zero-config fallback detection when a PR modifies `>= 2` distinct `examples/<app>` or `apps/<app>` UI directories, while keeping single-surface repos 100% backwards compatible.

## 0.1.7

### Patch Changes

- 6c96cc8: Add `max-words` file-metric engine, atomic PR diff ceiling (`warnLines: 400`, `maxLines: 1000`, `chore:large-diff-approved` exemption), diff-scoped RFC-005 §2.6 UI PR visual evidence gate (`visualEvidence`), and Universal Floor + context-driven `Operational Readiness Checklist` gate and `render-checklist` CLI renderer. (`0.2.0` remains reserved for the `business-logic` alias sunset.)

## 0.1.6

### Patch Changes

- d00aebf: Add additive `aiContext` config and `build-once-gov context init|sync|check|handoff` for portable AI context (single `.ai/` source, generated vendor adapters, RFC pins from the manifest, 16,384-byte always-loaded budget, handoff ledger). Configs without `aiContext` behave identically. Version `0.2.0` stays reserved for the planned `business-logic` alias sunset.
- b38bbff: RFC-005 spec validator now accepts `SPEC-LAY-*` (layout) and `SPEC-MED-*` (media) ids, and accepts `business-logic` as a deprecated alias of `business` (sunset at 0.2.0). `rfc-score` pattern rules honor a line-scoped `// rfc-allow <RULE-ID>: <reason>` suppression (next line only; empty reason never suppresses).
