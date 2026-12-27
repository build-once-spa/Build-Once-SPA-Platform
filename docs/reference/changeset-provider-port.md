<div align="center">

# Provider-Agnostic Changeset Port (`evaluateChangeset` & `ChangesetProviderAdapter`)

**Vendor-neutral changeset governance across GitHub Pull Requests, GitLab Merge Requests, and local `git diff`—with multi-tracker ticket extraction (`#123`, `group/sub/repo#123`, `!123`, `PROJ-123`) and `0.2.0` deprecation aliases.**

[![RFC-001 §7.4](https://img.shields.io/badge/RFC--001-7.4_Backwards_Compat-22c55e.svg)](#backwards-compatibility--planned-sunset-020)
[![Providers](https://img.shields.io/badge/Providers-GitHub_%7C_GitLab_%7C_Git-0ea5e9.svg)](#changesetprovideradapter-contract)

**Jump to:** [**Problem Solved →**](#problem-solved) · [**Configuration & Data Contract →**](#configuration--data-contract) · [**`ChangesetProviderAdapter` Contract →**](#changesetprovideradapter-contract) · [**Multi-Syntax Ticket Extraction →**](#multi-syntax-ticket-extraction) · [**CLI Reference (`check-changeset`) →**](#cli-reference-check-changeset) · [**Planned Sunset (`0.2.0`) →**](#backwards-compatibility--planned-sunset-020)

</div>

---

## Problem Solved

Governance checks originally hardcoded GitHub Pull Request terminology (`PrGateInput`, `prPolicy`, `evaluatePullRequest`, `check-pr`), `#123`-only ticket regexes, `.github/`-only templates, and AWS `"via S3 lifecycle rule"` preview copy—preventing teams on **GitLab**, **GitHub + Jira/Linear**, or **local pre-push hooks** from sharing one deterministic gate.

`@build-once-spa/governance` now exposes a canonical, provider-agnostic **`Changeset`** port (`evaluateChangeset`, `ChangesetInput`, `ChangesetPolicyConfig`, `ChangesetProviderAdapter`, and `build-once-gov check-changeset`) while preserving every `Pr*` / `check-pr` symbol as a backwards-compatible `@deprecated` alias until `@build-once-spa/governance@0.2.0` (`RFC-001 §7.4`).

---

## Configuration & Data Contract

`changesetPolicy` in `build-once-spa.config.ts` follows the standard 7-layer precedence (`CLI flags > env > --config > build-once-spa.config.* > presets > extends > DEFAULT_CHANGESET_POLICY`). If both `prPolicy` (deprecated) and `changesetPolicy` are provided, `changesetPolicy` overrides `prPolicy`, and both resolved keys stay synchronized.

| Field | Type | Default | Merge | Description |
| :--- | :--- | :--- | :--- | :--- |
| `changesetPolicy.templatePaths` | `readonly string[]` | `.github/PULL_REQUEST_TEMPLATE.md`, `.github/pull_request_template.md`, `.gitlab/merge_request_templates/Default.md`, `.gitlab/merge_request_templates/default.md`, `PULL_REQUEST_TEMPLATE.md` | Replace | Candidate PR/MR template paths checked by `check-quality`. |
| `changesetPolicy.requiredPrBodySections` | `readonly string[]` | `['Overview', 'Description', 'Testing Instructions', 'Operational Readiness Checklist']` | Replace | Required `## <Section>` headings in changeset descriptions. |
| `changesetPolicy.ticketPolicy.allowCrossRepo` | `boolean` | `true` | Replace | Allows cross-repo / nested GitLab subgroup refs (`owner/repo#123`, `group/sub/repo#123`, `group/sub/repo!123`). |
| `changesetPolicy.ticketPolicy.exemptLabels` | `readonly string[]` | `['chore:no-ticket', 'hotfix']` | Union | Human-applied narrow exemption labels; each requires `Refs #<N>` or an explicit `Exemption justification:`/`Hotfix justification:` line, else `UNJUSTIFIED_TICKET_EXEMPTION`. |
| `changesetPolicy.diffSizeBudget` | `{ warnLines, maxLines?, exemptLabels, excludeGlobs }` | `300` / `750` | Deep merge | Line-count diff ceiling evaluated across `ChangesetInput.changedFiles`. |
| `changesetPolicy.visualEvidence` | `VisualEvidencePolicyConfig` | Enabled | Deep merge | Enforces effectively-UI-scoped `RFC-005 §2.6` per-surface Before/After screenshots on UI diffs, UI/player dependency bumps, and optional shared-workflow surface changes (`PM-003`, `PM-010`). |
| `changesetPolicy.previewTesting` | `PreviewTestingPolicyConfig` | `enabled: true, mode: 'warn'` (`'error'` in `'spa-app'`) | Deep merge | Enforces `RFC-001 §10.4` deployed sandbox preview `https://` URL + Happy/Sad Path steps in `## Testing Instructions` on client diffs (paired with `build-once-gov sync-preview`). |
| `changesetPolicy.operationalChecklist` | `{ enabled, mode }` | `enabled: true, mode: 'warn'` | Deep merge | Enforces Universal Floor + diff-triggered Operational Readiness Checklist items. |

**Split-PR Playbook (`DIFF_SIZE_WARN` / `DIFF_SIZE_MAX`):** When a PR exceeds diff budgets, `evaluateChangeset` surfaces `report.remediation` in strict order: **(1)** split into atomic sub-issues (`<= 1d` each, `Closes #<sub>`) and separate or stacked PRs with a persisted merge queue (`HANDOFF.md`), **(2)** losslessly decompose oversized modules/docs into linked cohesive files, or **(3)** apply human-only `chore:large-diff-approved` when genuinely indivisible (never merge unrelated test files or strip blank lines solely to pass line caps, as observed in PR #278/#281).

---

## `ChangesetProviderAdapter` Contract

| Adapter Factory | Provider Kind | Transport / Data Source |
| :--- | :--- | :--- |
| `createGitHubChangesetAdapter(opts)` | `'github-pr'` | GitHub REST API (`/repos/:owner/:repo/pulls/:number` + `/files?per_page=100`). |
| `createGitLabChangesetAdapter(opts)` | `'gitlab-mr'` | GitLab REST v4 (`/projects/:encodedPath/merge_requests/:iid/changes`), parsing unified `diff` hunks into `additions`/`deletions`/`patch`. |
| `createLocalGitChangesetAdapter(opts)` | `'local-git'` | Local `git rev-parse` + `git diff --numstat` + `git diff -U0 <base>...<head>`. |

---

## Multi-Syntax Ticket Extraction

`extractClosingTicketRefs(body, closingKeywords?, allowCrossRepo?)` matches closing keywords (`Closes`, `Fixes`, `Resolves`, etc.) followed by any supported work-item reference:

| Syntax | Example | `allowCrossRepo: false` |
| :--- | :--- | :---: |
| Same-project issue | `Closes #123` | Allowed |
| Same-project GitLab MR | `Fixes !45` | Allowed |
| Jira / Linear key | `Resolves PROJ-123` | Allowed |
| Cross-repo GitHub / GitLab subgroup | `Closes group/sub/repo#56`, `Fixes group/sub/repo!90` | Filtered out |

---

## CLI Reference (`check-changeset`)

| Flag / Env Fallback | Default | Description |
| :--- | :--- | :--- |
| `--provider <github-pr\|gitlab-mr\|local-git>` | Auto-detected | Selects adapter (`--project`+`--mr` -> `gitlab-mr`, `--repo`+`--pr` -> `github-pr`, `--base` -> `local-git`). |
| `--project <group/sub/repo>` / `CI_PROJECT_PATH` | — | GitLab project path (URL-encoded automatically). |
| `--mr <iid>` / `CI_MERGE_REQUEST_IID` | — | GitLab Merge Request IID. |
| `--gitlab-url <url>` / `CI_API_V4_URL` | [GitLab REST v4 (`gitlab.com/api/v4`) ↗](https://gitlab.com/api/v4) | GitLab REST v4 base URL. |
| `--token <tok>` / `GITLAB_TOKEN` / `CI_JOB_TOKEN` | — | Bearer token for GitLab (or GitHub App / `GITHUB_TOKEN` for GitHub). |
| `--base <gitRef>` / `--head <gitRef>` | `origin/main` / `HEAD` | Git range for `local-git` diff evaluation. |
| `--title` / `--body` / `--body-file` / `--labels` | `CHANGESET_*` → `CI_MERGE_REQUEST_*` → `PR_*` | Metadata overrides for inline or `local-git` runs. |

Exit codes: `0` (`200 OK`), `1` (`400` invalid flags or `422` policy gate failure).

---

## Backwards Compatibility & Planned Sunset (`0.2.0`)

| Canonical Symbol (`0.1.x+`) | Deprecated Alias (Removed in `0.2.0`) |
| :--- | :--- |
| `ChangesetInput` / `ChangesetFileDiff` / `ChangesetFinding` / `ChangesetReport` | `PrGateInput` / `PrChangedFileInput` / `PrGateFinding` / `PrGateReport` |
| `ChangesetPolicyConfig` / `DEFAULT_CHANGESET_POLICY` / `config.changesetPolicy` | `PrPolicyConfig` / `DEFAULT_PR_POLICY` / `config.prPolicy` |
| `evaluateChangeset` / `renderChangesetPreviewComment` / `CHANGESET_COMMENT_MARKER` | `evaluatePullRequest` / `renderPrPreviewComment` / `PR_COMMENT_MARKER` |
| `build-once-gov check-changeset` | `build-once-gov check-pr` |

---

## Where to Go Next

- Governance package overview: [`../../packages/governance/README.md`](../../packages/governance/README.md)
- Topology & sunset ADR: [`../adr/0001-agentic-package-and-repo-topology.md`](../adr/0001-agentic-package-and-repo-topology.md)
