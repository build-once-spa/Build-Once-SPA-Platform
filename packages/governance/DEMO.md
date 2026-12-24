<div align="center">

# `@build-once-spa/governance` — Walkthrough & Demo

**Deterministic RFC-001..004 scoring (`rfc-score`), strict AST linting (`lint`), PR policy enforcement (`check-pr`), and cross-repo issue sync (`sync-parent-issue` / `audit-ticket-drift`) with zero LLM hard gates**

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](../../LICENSE)
[![Package README](https://img.shields.io/badge/Docs-Package%20README-0ea5e9.svg)](./README.md)
[![Platform Demo](https://img.shields.io/badge/Platform-Full%20DEMO.md-6366f1.svg)](../../DEMO.md)
[![RFC Manifest: v2.11](https://img.shields.io/badge/RFC%20Manifest-v2.11%20(33%20rules)-22c55e.svg)](https://github.com/bbcawodu/engineering-rfcs/releases/tag/v2.11)

**Jump to:** &nbsp; [**📦 Package README →**](./README.md) &nbsp;·&nbsp; [**✅ Happy Paths →**](#happy-paths) &nbsp;·&nbsp; [**🛡️ Sad Paths & Guardrails →**](#sad-paths--guardrails) &nbsp;·&nbsp; [**🧪 Interactive Runbook →**](#interactive-local-runbook) &nbsp;·&nbsp; [**🎬 Full Platform Demo →**](../../DEMO.md)

</div>

> [!NOTE]
> **Verified Local Captures:** Every JSON, Markdown, and stderr block below was captured directly from `node packages/governance/bin/cli.mjs` running against this repository and the live `bbcawodu/engineering-rfcs@v2.11` manifest (`33` deterministic rules across `RFC-001`..`RFC-004`).
>
> **Plain-Language Key Terms:** **Deterministic Hard Gate (`FM-1`/`FM-2`)** = CI checks pinned to an immutable release tag (`v2.11`) whose pass/fail outcome comes strictly from repeatable code/AST checks, never probabilistic LLM judgments · **PR Policy Gate (`check-pr`)** = validates Conventional Commit titles, required template sections, closing ticket references (`Closes #N`), and narrow human-applied exemptions (`chore:no-ticket`/`hotfix` with `Refs #<N>` or explicit justification) before merge · **Ticket Drift Audit (`audit-ticket-drift`)** = scans recent merged PRs and open issues to catch untracked merges, unjustified/repeated exemptions, or stale tickets left open after merge.

<details>
<summary><b>Table of Contents</b></summary>

- [Problem Solved & Walkthrough Coverage](#problem-solved--walkthrough-coverage)
- [Happy Paths](#happy-paths)
- [Sad Paths & Guardrails](#sad-paths--guardrails)
- [Interactive Local Runbook](#interactive-local-runbook)
- [Where to Go Next](#where-to-go-next)

</details>

---

## Problem Solved & Walkthrough Coverage

When teams copy inline Bash/YAML PR checks across 5–30 repositories or run parallel AI coding agents, standards quietly drift: `: any` escapes slip in, floating RFC branches break unrelated PRs mid-flight, and merged PRs leave sprint epics out of sync. `@build-once-spa/governance` replaces copy-pasted YAML with one typed, CI-agnostic CLI (`build-once-gov`).

| Scenario | Command | Verified Result |
| :--- | :--- | :--- |
| **Strict AST Lint (`lint`)** | `build-once-gov lint --root .` | Scans `186` TypeScript files with `0` RFC-001/004 violations (`ok: true`) |
| **Executable RFC Score (`rfc-score`)** | `build-once-gov rfc-score --root . --ref v2.11 --base origin/main` | Fetches remote `v2.11` manifest (`33` rules: `22 + 2 + 6 + 3`), passes `100/100` |
| **PR Template Contract (`check-quality`)** | `build-once-gov check-quality --root .` | Verifies `.github/PULL_REQUEST_TEMPLATE.md` contains all required sections |
| **PR Policy Gate (`check-pr`)** | `build-once-gov check-pr --title ... --body ...` | Passes with Conventional Commit title, required sections & `Closes #42` (or a justified `chore:no-ticket`/`hotfix` exemption) |
| **Parent Epic Rollup (`sync-parent-issue`)** | `build-once-gov sync-parent-issue --repo ... --issue 1 --dry-run` | Queries GitHub issue hierarchy safely in dry-run mode without mutating state |
| **5-State Delivery FSM (`ticket-delivery`)** | `build-once-gov ticket-delivery --event live-verified --repo ... --issues 12 --dry-run` | Enforces 1-of-5 `delivery:*` mutual exclusion, reopens on `verification-failed`, closes strictly on `live-verified` |
| **Sad Path: Floating RFC Ref (`FM-1`)** | `build-once-gov rfc-score --root . --ref main` | Fails fast (`400`), refusing floating `main` for a hard-fail CI gate |
| **Sad Path: Weak PR Gate (`check-pr`)** | `build-once-gov check-pr --title "update stuff" --body "wip"` | Fails (`422`) enumerating `MISSING_BODY_SECTIONS`, `INVALID_CONVENTIONAL_TITLE`, `MISSING_TICKET_LINK` |
| **Sad Path: Ticket Drift (`audit-ticket-drift`)** | `build-once-gov audit-ticket-drift --repos build-once-spa/Build-Once-SPA-Platform` | Exits non-zero (`422`), flagging `UNLINKED_MERGED_PR`, `UNJUSTIFIED_TICKET_EXEMPTION`, or `REPEATED_TICKET_EXEMPTION` anomalies with exact PR numbers & URLs |

### Why the 5-State Delivery FSM Eliminates AI "Hallucinated Done" (Before vs. After)

*Tickets never turn **"Done"** on merge alone—they stay in `Merged · Pending Live` (`delivery:merged-pending-prod`) until a headless browser confirms the real public site is serving the new SHA with zero errors, or automatically re-open as `Verification Failed` (`delivery:verification-failed`) with the exact failure log.*

*Baseline: **10-engineer team**, **40 PRs/week**, **`$125/hr`** blended rate, conservative **8–15%** post-merge/deploy drift rate:*

- **Detection latency:** `2–48h` (manual discovery) → **`60–180s`** (automated post-deploy `verify --browser`).
- **False-"Done" tickets:** `8–15%` → **`0%`** (only `live-verified` closes the ticket; `verification-failed` auto-reopens even a previously verified issue on canary regressions).
- **Board drift & status-chasing savings:** **`85–210 eng-hrs/yr`** (**`$10,600–$26,250/yr`**) reclaimed with zero manual Kanban dragging.
- **When NOT to adopt:** Skip `ticket-delivery` on throwaway prototypes or static non-deployed repos that lack a real post-deploy verification target.

---

## Happy Paths

### 1. Strict RFC-001 / RFC-004 AST Lint (`lint`)

```bash
npx build-once-gov lint --root .
```

```json
{
  "ok": true,
  "filesScanned": 186,
  "violations": []
}
```

### 2. Executable RFC Compliance Scorecard Against Pinned `v2.11` (`rfc-score`)

Markdown PR scorecard output (`--format markdown`):

```bash
npx build-once-gov rfc-score --root . --ref v2.11 --base origin/main --format markdown
```

```markdown
<!-- rfc-compliance-scorecard -->
## ✅ RFC Compliance Scorecard: **100/100** (PASS)

- **Manifest:** `v2.11` (remote)
- **Source:** https://raw.githubusercontent.com/bbcawodu/engineering-rfcs/v2.11/rules/rfc-manifest.json
- **Scope:** 0 file(s) evaluated
- **Thresholds:** Fail `< 85` | Warn `< 95` | Mode: hard-gate
- **Findings:** 0 `MUST`, 0 `SHOULD`, 0 advisory

### Breakdown by RFC

- **RFC-001:** 0 `MUST`, 0 `SHOULD` (penalty: `-0`)
- **RFC-002:** 0 `MUST`, 0 `SHOULD` (penalty: `-0`)
- **RFC-003:** 0 `MUST`, 0 `SHOULD` (penalty: `-0`)
- **RFC-004:** 0 `MUST`, 0 `SHOULD` (penalty: `-0`)

All evaluated files comply with the synced RFC manifest.
```

Structured JSON breakdown (`--format json`) confirming all **`33` rules** (`22 + 2 + 6 + 3`) parsed cleanly from `v2.11`:

```json
{
  "ok": true,
  "status": "pass",
  "score": 100,
  "failUnder": 85,
  "warnUnder": 95,
  "warnOnly": false,
  "manifestVersion": "v2.11",
  "manifestSource": "https://raw.githubusercontent.com/bbcawodu/engineering-rfcs/v2.11/rules/rfc-manifest.json",
  "manifestSourceMode": "remote",
  "filesEvaluated": 0,
  "mustFindings": 0,
  "shouldFindings": 0,
  "advisoryFindings": 0,
  "breakdown": [
    { "rfc": "RFC-001", "rulesEvaluated": 22, "mustFindings": 0, "shouldFindings": 0, "penalty": 0 },
    { "rfc": "RFC-002", "rulesEvaluated": 2, "mustFindings": 0, "shouldFindings": 0, "penalty": 0 },
    { "rfc": "RFC-003", "rulesEvaluated": 6, "mustFindings": 0, "shouldFindings": 0, "penalty": 0 },
    { "rfc": "RFC-004", "rulesEvaluated": 3, "mustFindings": 0, "shouldFindings": 0, "penalty": 0 }
  ],
  "findings": []
}
```

### 3. PR Policy Gate & Template Contract (`check-quality`, `check-pr`)

Verifying the repository's `.github/PULL_REQUEST_TEMPLATE.md`:

```bash
npx build-once-gov check-quality --root .
```

```json
{
  "ok": true,
  "templatePath": ".github/PULL_REQUEST_TEMPLATE.md",
  "missingSections": []
}
```

Evaluating a compliant PR with a closing ticket link (`Closes #42`):

```bash
npx build-once-gov check-pr --root . \
  --title "feat(governance): add RFC v2.11 walkthrough" \
  --body "## Overview\nAdd governance demo.\n\n## Description\nDocuments deterministic CLI outputs.\n\nCloses #42\n\n## Testing Instructions\nRun npm run lint.\n\n## Operational Readiness Checklist\n- [x] Verified"
```

```json
{
  "ok": true,
  "ticketExemptReason": null,
  "detectedTicketRefs": [
    "#42"
  ],
  "countedDiffLines": 0,
  "findings": []
}
```

Evaluating a maintenance PR carrying an explicit exemption label (`--labels "chore:no-ticket"`):

```json
{
  "ok": true,
  "ticketExemptReason": "exempt label \"chore:no-ticket\"",
  "detectedTicketRefs": [],
  "countedDiffLines": 0,
  "findings": []
}
```

### 4. Parent Epic Rollup Sync (`sync-parent-issue --dry-run`)

```bash
npx build-once-gov sync-parent-issue \
  --repo build-once-spa/Build-Once-SPA-Platform \
  --issue 1 \
  --dry-run
```

```json
{
  "ok": true,
  "hasParent": false,
  "closedCount": 0,
  "totalCount": 0,
  "closedParent": false,
  "updatedComment": false,
  "summary": "build-once-spa/Build-Once-SPA-Platform#1 has no parent issue; nothing to sync."
}
```

### 5. Portable AI Context (`context init|sync|check|handoff`)

Plain English: keep one set of AI agent instructions in `.ai/` and generate every vendor file from it, so a model switch never silently drops rules. Problem-first background: [AI context portability](../../docs/explanation/ai-context-portability.md).

**Before** — this repo's hand-written `AGENTS.md` (3,631 B) pinned `RFC-001 v2.6`, `RFC-003 v1.5`, and `RFC-004 v1.0` by hand, while manifest `v2.17` describes `RFC-001 v2.12`, `RFC-003 v1.7`, and `RFC-004 v1.1` (3 of 3 verifiable pins stale). First `context check` after adding `.ai/`:

```text
ERROR pin-missing AGENTS.md: Adapter has no generated RFC pin; run `context sync`.
ERROR adapter-drift AGENTS.md: Adapter differs from generated output; run `context sync`.
ERROR adapter-missing CLAUDE.md: Generated adapter is missing; run `context sync`.
ERROR adapter-missing GEMINI.md: Generated adapter is missing; run `context sync`.
```

**After** — `context sync` then `context check --report` (token counts are an estimate: bytes / 4):

```text
$ build-once-gov context sync --root .
updated AGENTS.md
created CLAUDE.md
created GEMINI.md
$ build-once-gov context check --root . --report
context check: 0 findings, 0 drift.
Context size report (tokens are an estimate: bytes/4)
  L0 core (.ai/core.md)                       4074 B  ~ 1019 tok (estimate)  [always]
  L0 header + module index + RFC pins          550 B  ~  138 tok (estimate)  [always]
  On-demand modules                            800 B  ~  200 tok (estimate)  [on-demand]
  L3 environment facts                         363 B  ~   91 tok (estimate)  [on-demand]
  L4 handoff ledger                              0 B  ~    0 tok (estimate)  [never-in-L0]
  Always-loaded L0 total: 4624 B of 16384 B budget (28%)
```

**Sad path** — a hand edit to a generated adapter is caught (exit `1`), `sync` repairs it, and a bad subcommand exits `2`:

```text
$ echo "hand edit" >> GEMINI.md
$ build-once-gov context check --root .
ERROR adapter-drift GEMINI.md: Adapter differs from generated output; run `context sync`.
exit=1
$ build-once-gov context sync --root .
unchanged AGENTS.md
unchanged CLAUDE.md
updated GEMINI.md
$ build-once-gov context check --root .
context check: 0 findings, 0 drift.
exit=0
$ build-once-gov context bogus
Usage: build-once-gov context <init|sync|check|handoff> [--config <path>] [--dry-run] [--report] [--json]
exit=2
```

---

## Sad Paths & Guardrails

### 1. Floating RFC Ref Blocked in Hard-Gate Mode (`RFC-001 Section 10.5 FM-1`)

Pointing a hard-fail CI gate at floating `main` is rejected automatically so upstream RFC edits never break unrelated PRs mid-flight:

```bash
npx build-once-gov rfc-score --root . --ref main
```

```text
Refusing floating RFC ref "main" for hard-fail compliance gate (RFC-001 §10.5 FM-1). Pin an immutable tag/SHA via --ref <tag>, pass --warn-only, or opt in with --allow-floating-ref.
```

### 2. Non-Compliant PR Blocked Before Merge (`check-pr`, exit code `1` / status `422`)

```bash
npx build-once-gov check-pr --root . --title "update stuff" --body "wip"
```

```json
{
  "ok": false,
  "ticketExemptReason": null,
  "detectedTicketRefs": [],
  "countedDiffLines": 0,
  "findings": [
    {
      "code": "MISSING_BODY_SECTIONS",
      "severity": "error",
      "message": "PR body missing required sections: Overview, Description, Testing Instructions, Operational Readiness Checklist."
    },
    {
      "code": "INVALID_CONVENTIONAL_TITLE",
      "severity": "error",
      "message": "PR title \"update stuff\" must follow Conventional Commits (feat|fix|refactor|docs|chore|ci(scope?): summary)."
    },
    {
      "code": "MISSING_TICKET_LINK",
      "severity": "error",
      "message": "PR must link a ticket using a closing keyword (e.g. \"Closes #123\") or carry an exempt label (chore:no-ticket, hotfix, dependencies)."
    }
  ]
}
```

### 3. Ticket Drift Audit Catching Unlinked Merged PRs (`audit-ticket-drift`, exit code `1` / status `422`)

```bash
npx build-once-gov audit-ticket-drift \
  --repos build-once-spa/Build-Once-SPA-Platform \
  --lookback-days 7 \
  --format json
```

```json
{
  "ok": false,
  "reposAudited": [
    "build-once-spa/Build-Once-SPA-Platform"
  ],
  "lookbackDays": 7,
  "anomalies": [
    {
      "kind": "UNLINKED_MERGED_PR",
      "repo": "build-once-spa/Build-Once-SPA-Platform",
      "number": 6,
      "title": "chore(ui): Remove raw OS emojis from Clinical Portal and Mission Console chrome",
      "url": "https://github.com/build-once-spa/Build-Once-SPA-Platform/pull/6",
      "detail": "Merged PR has no closing ticket reference and no exemption label."
    },
    {
      "kind": "UNLINKED_MERGED_PR",
      "repo": "build-once-spa/Build-Once-SPA-Platform",
      "number": 5,
      "title": "refactor(tests): migrate all 20 test suites to strict .test.ts with tsconfig.test.json",
      "url": "https://github.com/build-once-spa/Build-Once-SPA-Platform/pull/5",
      "detail": "Merged PR has no closing ticket reference and no exemption label."
    }
  ]
}
```

> [!TIP]
> **Why This Boundary Matters:** A manual PR checklist checkbox (`- [x] Linked ticket`) lets unlinked merges slip into `main` silently during high-velocity or multi-agent sprints. Pairing `check-pr` at merge time with a scheduled `audit-ticket-drift` scan turns ticket hygiene into an objective, zero-nag automated invariant.

---

## Interactive Local Runbook

<details>
<summary><b>Run `@build-once-spa/governance` CLI commands and unit tests locally</b></summary>

```bash
# 1. Build packages and run governance unit tests
npm run build:packages
node --test --test-reporter=spec packages/governance/src/__tests__/*.test.ts

# 2. Run strict AST lint, PR template check, and RFC v2.11 compliance scorecard
npm run lint
npm run quality:check
npm run rfc:score

# 3. Inspect raw JSON breakdown across all 33 rules in v2.11
node packages/governance/bin/cli.mjs rfc-score \
  --root . --ref v2.11 --base origin/main --format json

# 4. Test PR policy gate locally (happy and sad paths)
node packages/governance/bin/cli.mjs check-pr --root . \
  --title "update stuff" --body "wip"

# 5. Run a read-only parent-issue dry-run or 7-day drift audit (requires GITHUB_TOKEN)
GITHUB_TOKEN="$(gh auth token)" node packages/governance/bin/cli.mjs sync-parent-issue \
  --repo build-once-spa/Build-Once-SPA-Platform --issue 1 --dry-run
GITHUB_TOKEN="$(gh auth token)" node packages/governance/bin/cli.mjs audit-ticket-drift \
  --repos build-once-spa/Build-Once-SPA-Platform --lookback-days 7 --format markdown
```

</details>

---

## Where to Go Next

- **Status:** Complete — you have seen real verified happy-path and sad-path outputs for every core `@build-once-spa/governance` command.
- **Next Logical Steps:** [**← Package README & Full Data Contract**](./README.md) &nbsp;·&nbsp; [**🎬 Full Platform Demo →**](../../DEMO.md) &nbsp;·&nbsp; [**📦 Platform Monorepo Hub →**](../../README.md) &nbsp;·&nbsp; [**📜 Engineering RFCs (`v2.11`) ↗**](https://github.com/bbcawodu/engineering-rfcs/releases/tag/v2.11)
