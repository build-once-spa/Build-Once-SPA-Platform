---
"@build-once-spa/governance": patch
---

Fix closed-issue delivery FSM GraphQL query by removing an extra trailing brace so `closedByPullRequestsReferences` resolves merged closing PRs instead of failing with a GraphQL syntax error.
