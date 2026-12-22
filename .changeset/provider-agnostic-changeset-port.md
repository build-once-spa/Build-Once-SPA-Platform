---
"@build-once-spa/governance": patch
---

### What Changed & Why It Matters

Introduces the provider-agnostic `Changeset` port (`evaluateChangeset`, `ChangesetInput`, `ChangesetPolicyConfig`, `ChangesetProviderAdapter`, and `build-once-gov check-changeset`) in `@build-once-spa/governance` (`#79`) so teams on GitHub, GitLab, Jira/Linear, or local git diffs share one deterministic governance gate.

- Adds wire-tested GitHub PR, GitLab MR (REST v4), and local `git diff` adapters, multi-syntax closing ticket extraction (`#123`, `owner/repo#123`, `group/sub/repo#123`, `!123`, `PROJ-123`), `.gitlab/merge_request_templates/Default.md` discovery, provider-neutral preview comments, and `@deprecated` `Pr*` / `check-pr` aliases scheduled for removal in `0.2.0`.
