---
"@build-once-spa/governance": patch
---

### What Changed & Why It Matters

Previously, `delivery:live-verified` treated automated CI checks, developer walkthroughs, and dedicated QA sign-off as one undifferentiated boolean. Teams had to choose between frictionless automated closing or manual spreadsheet tracking.

`@build-once-spa/governance` now ships **Delivery FSM v2** with a trust-ordered verification hierarchy (`QA > dev > agentic`), a SHA-bound idempotent **Verification Ledger** comment (`<!-- bos-verification-ledger -->`) persisted across both GitHub Issues and Jira Cloud via the 5-op `TaskTrackerAdapter`, and configurable `delivery.verification.floor` (`'agentic'` default for 100% backwards compatibility; `'dev'`, `'qa'`, or `'all'` for 3-tier pre-prod and post-prod Gold Standard gates) while strictly preserving the single-active `delivery:*` label invariant.
