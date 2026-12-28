---
name: attribution-aware-review
description: >-
  Guides attribution-aware code review, Class A/B/C downstream dependency impact
  analysis, and evidence-backed root-cause isolation across shared packages and
  consumers. Use when triaging cross-repo defects, reviewing PRs, or scoping
  shared dependency rollouts.
---

# Attribution-Aware Code & Dependency Review

## 1. Attribution & Fault Isolation Rules

1. **Verify before attributing:** Attribute a failure to a dependency, runtime, or upstream service only after reproducing with a minimal local check or inspecting the exact failing call site and version.
2. **Distinguish defect classes (`A / B / C`):**
   - **Class A (Shared contract/API break):** Exported symbol signature, event name, or schema contract changed — requires upstream compatibility shim or coordinated consumer update.
   - **Class B (Behavioral/runtime regression):** Implementation bug inside shared package while contract stays unchanged — fix upstream first, add regression test, then roll forward.
   - **Class C (Consumer misuse/drift):** Caller passes invalid config or pins stale version — fix consumer directly without altering shared contract.
3. **Zero unverified blame:** Never guess root causes from memory or suppress failing tests to mask an upstream bug.

## 2. Review Checklist

- Confirm linked ticket matches the root-cause layer (`upstream` vs `consumer`).
- Verify reproduction test fails before the fix and passes after the fix.
- Check additive deprecation paths (`@deprecated` + sunset owner/version) for any signature evolution.
- Confirm PR description states exact commands run, observed results, and remaining cross-repo follow-ups.
