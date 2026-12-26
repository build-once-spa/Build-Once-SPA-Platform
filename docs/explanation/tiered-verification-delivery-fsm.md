<div align="center">

# Tiered Verification Delivery FSM (`QA > dev > agentic`)

**SHA-bound verification ledger and configurable `delivery.verification.floor` across GitHub Issues and Jira Cloud—preserving strictly one active `delivery:*` label while scaling from frictionless solo OSS (`agentic`) to 3-tier enterprise Gold Standard (`agentic + dev + qa`).**

[![RFC-001 §10.12.6](https://img.shields.io/badge/RFC--001-10.12.6_Tiered_FSM-22c55e.svg)](#configuration--data-contract)
[![Default Floor: agentic](https://img.shields.io/badge/Default_Floor-agentic-0ea5e9.svg)](#floor-expansion-matrix)

**Jump to:** [**Problem Solved →**](#problem-solved) · [**Configuration & Data Contract →**](#configuration--data-contract) · [**Floor Expansion Matrix →**](#floor-expansion-matrix) · [**CLI Reference →**](#cli-reference) · [**Programmatic Exports →**](#programmatic-exports)

</div>

---

## Problem Solved

A single binary `live-verified` state conflates automated CI/agent checks (`agentic`), interactive developer checks (`dev`), and independent QA/product sign-off (`qa`). `@build-once-spa/governance` now enforces a trust-ordered verification hierarchy (**`QA > dev > agentic`**) with a SHA-bound idempotent **Verification Ledger** comment (`<!-- bos-verification-ledger -->`) and configurable `delivery.verification.floor`—keeping existing single-step CI workflows 100% backwards-compatible (`floor: 'agentic'`) while allowing production teams to require all 3 tiers before `pre-prod` promotion and `post-prod` Done.

---

## Configuration & Data Contract

Resolution precedence (highest to lowest): **CLI flags (`--floor`, `--tier`, `--stage`, `--verifier`) > `build-once-spa.config.ts` `delivery.verification` > `extends` > `presets` > `DEFAULT_DELIVERY_CONFIG`**.

| Field | Type | Default | Valid Values / Constraints | Merge Behavior |
| :--- | :--- | :--- | :--- | :--- |
| `delivery.verification.floor` | `VerificationFloor` | `'agentic'` | `'agentic' \| 'dev' \| 'qa' \| 'all'` | Replaces parent |
| `delivery.verification.preProdFloor` | `VerificationFloor` | Inherits `floor` (`'agentic'`) | `'agentic' \| 'dev' \| 'qa' \| 'all'` | Replaces parent |
| `delivery.verification.postProdFloor` | `VerificationFloor` | Inherits `floor` (`'agentic'`) | `'agentic' \| 'dev' \| 'qa' \| 'all'` | Replaces parent |
| `delivery.verification.ledgerCommentMarker` | `string` | `'<!-- bos-verification-ledger -->'` | Non-empty HTML comment marker | Replaces parent |

---

## Floor Expansion Matrix

| Configured Floor | Required Tiers (Same `commitSha` & `stage`) | Trust Dominance (`QA > dev > agentic`) | State While Incomplete (`post-prod`) |
| :--- | :--- | :--- | :--- |
| `'agentic'` *(default)* | `['agentic']` | `'dev'` or `'qa'` also satisfies with `0` failures | `delivery:merged-pending-prod` (open) |
| `'dev'` | `['agentic', 'dev']` | `'qa'` may satisfy `'dev'` alongside `'agentic'` | `delivery:merged-pending-prod` (open) |
| `'qa'` or `'all'` *(Gold)* | `['agentic', 'dev', 'qa']` | All 3 tiers required; any `fail` -> `delivery:verification-failed` | `delivery:merged-pending-prod` (open) |

---

## CLI Reference

`build-once-gov ticket-delivery --event <live-verified|verification-failed> (--repo <o/r> (--issues <n> | --from-commit <sha> | --pending-prod) | --work-items <PROJ-123>) [--tier agentic|dev|qa] [--stage pre-prod|post-prod] [--floor agentic|dev|qa|all] [--verifier <actor>] [--sha <sha>] [--live-url <url>] [--dry-run]`

- **Auto-Discovery:** `--from-commit <sha>` extracts `Closes/Fixes/Resolves #N` from the merged commit message and associated PRs; `--pending-prod` sweeps repo issues currently labeled `delivery:merged-pending-prod`. Commits with `0` discovered issues exit `0` cleanly.
- **Exit codes:** `0` (`200 OK`), `1` (`400` invalid `--tier` / `--stage` / `--floor` or tracker API failure).
- **Single-Label Invariant:** Strictly `1` active `delivery:*` label per work item; `pre-prod` records ledger progress without closing or stamping `delivery:live-verified`.

---

## Cross-Repo Closed Tickets & Parity Repair (`#183` / `#186` / `#202`)

- **`issues: closed` FSM trigger:** `ticket-sync.yml` calls `ticket-delivery --event pr-merged --resolve-closing-prs --repo <o/r> --issues <N>` when an issue closes. The resolver queries `closedByPullRequestsReferences` (cross-repo), skips `not_planned`, unmerged, or inactive-label issues, and runs the normal `pr-merged` transition (`delivery:in-progress` → `delivery:merged-pending-prod`) with the closing PR's merge commit/URL.
- **Parity repair vs reopen:** `reconcile-ticket-status` reads `closedByPullRequestsReferences` on each closed tracked issue:
  - **Closed + referenced by a merged PR:** the active label is stale; parity replaces it with `delivery:live-verified` and moves the board Status to `Live Verified` while keeping the issue closed.
  - **Closed + active label + no merged PR reference:** parity keeps the existing reopen behavior and posts an explanatory comment describing the stale active state.
- **Guardrails:** `enforceIssueState` and `parityMode: 'enforce'` remain unchanged; no new labels or Status columns are introduced.

---

## Programmatic Exports

- `VERIFICATION_TIERS`, `VERIFICATION_TIER_RANK`, `VERIFICATION_FLOORS`, `VERIFICATION_STAGES`, `DEFAULT_VERIFICATION_LEDGER_MARKER`, `DEFAULT_DELIVERY_CONFIG`
- `requiredTiersForFloor`, `upsertVerificationRecord`, `evaluateVerificationFloor`, `serializeVerificationLedgerComment`, `parseVerificationLedgerComment`, `formatVerificationBoardOption`
- `isTieredLedgerActive`, `resolveVerificationLedgerUpdate`

---

## Where to Go Next

- TaskTracker 5-op port contract: [`../reference/task-tracker-provider-port.md`](../reference/task-tracker-provider-port.md)
- Governance package overview: [`../../packages/governance/README.md`](../../packages/governance/README.md)
