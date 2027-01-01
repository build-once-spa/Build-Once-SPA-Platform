---
name: gh-pr-triage
description: >-
  Reusable GitHub PR check audit, concurrency/trigger diagnosis, stalled-workflow
  recovery, and merge-queue triage across repositories. Use when PR checks fail,
  hang in pending/queued state, or block merge queues.
---

# GitHub PR Check Triage & Stalled-Workflow Recovery

## 1. Activation & Scope

Use this skill when a pull request has failing, pending, missing, or stalled CI checks, concurrency cancellations, or merge-queue blocks across any GitHub repository.

## 2. PR Check & SHA Freshness Audit

Always verify that remote check results correspond to the latest pushed commit before diagnosing or reporting status:

1. **Confirm `headRefOid` parity:**
   - Run `gh pr view <pr> --json headRefOid,mergeable,mergeStateStatus,statusCheckRollup`.
   - Compare `headRefOid` against `git rev-parse HEAD` (or the expected pushed SHA). If they differ, wait for or trigger the push/sync before trusting check results.
2. **Audit check completeness:**
   - Run `gh pr checks <pr>` and verify `observed >= expected` required checks, `pending === 0`, and `failed === 0`.
   - Never treat `mergeable: MERGEABLE` or a subset of passing checks as green when required checks are missing or still queued.

## 3. Failure & Stalled-Workflow Diagnosis

Classify every non-green check into one of four categories using observed evidence:

1. **Deterministic code, test, or policy failures:**
   - Inspect failed logs directly: `gh run view <run-id> --log-failed`.
   - Separate build/typecheck/test regressions from changeset, PR-body, or lint-gate failures; reproduce and fix locally before pushing.
2. **Stalled, missing, or cancelled workflows (triggers & concurrency):**
   - Inspect recent runs on the branch: `gh run list --branch <branch> --limit 10 --json databaseId,workflowName,status,conclusion,event,headSha`.
   - Check for `concurrency` `cancel-in-progress` collisions, `paths`/`paths-ignore` filters skipping required jobs, or missing `merge_group` / `pull_request` triggers when a check never starts.
3. **Transient infrastructure or runner flakes:**
   - Identify network timeouts, registry 5xx errors, or runner disconnects in `--log-failed` output.
   - Verify the failure is non-deterministic before re-running.
4. **Merge-queue & branch-protection blocks:**
   - Inspect `mergeStateStatus` (`BEHIND`, `BLOCKED`, `DIRTY`, `UNSTABLE`) and review decision (`reviewDecision`).
   - Resolve merge conflicts, update behind branches, or request missing required approvals.

## 4. Recovery Actions

- **Confirmed transient flake:** Re-run only failed jobs (`gh run rerun <run-id> --failed`).
- **Stranded workflow / missing trigger:** Re-synchronize the PR head or trigger the missing workflow event cleanly; if a required check is gated on `paths`, verify whether the branch protection rule expects a path-filtered job.
- **Behind or conflicted branch:** Rebase or merge the target base branch locally, re-run affected local gates, and push.
- **External block (permissions, secrets, outage):** Stop retrying and escalate with exact `run-id`, `headRefOid`, failing job/step name, and log excerpt.

## 5. Output Contract

Report PR triage status concisely with:
- **Target:** `<owner/repo>#<pr>` and verified `headRefOid`
- **Check Summary:** `passed/expected` completed, `pending`, and `failed` counts
- **Diagnosis:** Category (`code/policy`, `trigger/concurrency`, `transient-infra`, `branch-protection`) with `run-id` and observed evidence
- **Next Action:** Exact recovery command, local fix, or escalation blocker
