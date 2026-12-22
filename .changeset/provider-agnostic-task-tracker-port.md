---
"@build-once-spa/governance": patch
---

What Changed & Why It Matters:
- Adds the provider-agnostic 5-operation `TaskTrackerAdapter` port and canonical `WorkItemRef` (`owner/repo#42` and Jira `PROJ-123`) so teams can compose `GitHub + Jira` or `GitLab + Jira` delivery workflows before implementing Tiered Verification FSM (`D7 #56`).
- Ships `createGitHubTaskTrackerAdapter` (Issues + Projects v2 `boardSync: true`), `createJiraTaskTrackerAdapter` (Jira Cloud REST v3 + ADF comments + `boardSync: false`), `--work-items` / `--work-item` / `--jira-url` CLI flags, dual-mode wire tests (`JIRA_LIVE_URL`), and `@deprecated` `0.2.0` sunset aliases for `IssueRef` / `IssueTrackerAdapter` / `createGitHubTrackerAdapter`.
