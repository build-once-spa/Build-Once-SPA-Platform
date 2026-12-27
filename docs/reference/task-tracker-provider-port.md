<div align="center">

# Provider-Agnostic TaskTracker Port (`WorkItemRef` & `TaskTrackerAdapter`)

**Vendor-neutral 5-operation task tracker contract supporting repo-scoped GitHub Issues/Projects v2 (`owner/repo#42`) and cross-repo Jira Cloud REST v3 string keys (`PROJ-123`)—enabling `GitHub + Jira` and `GitLab + Jira` delivery workflows.**

[![RFC-001 §7.4](https://img.shields.io/badge/RFC--001-7.4_Backwards_Compat-22c55e.svg)](#backwards-compatibility--planned-sunset-020)
[![Scope Cap: 5 Ops](https://img.shields.io/badge/Port_Scope-Strict_5_Operations-0ea5e9.svg)](#5-operation-tasktrackeradapter-contract)

**Jump to:** [**Problem Solved →**](#problem-solved) · [**Configuration & Data Contract →**](#configuration--data-contract) · [**5-Op Contract & Capabilities →**](#5-operation-tasktrackeradapter-contract) · [**CLI Reference →**](#cli-reference) · [**Planned Sunset (`0.2.0`) →**](#backwards-compatibility--planned-sunset-020)

</div>

---

## Problem Solved

`IssueRef` previously assumed repository-scoped integer issue numbers (`{ owner, repo, number }`) and coupled the Delivery FSM (`deliveryGithub.ts`) directly to GitHub labels and Projects v2 GraphQL—preventing teams from composing `GitHub + Jira` or `GitLab + Jira` workflows without rewriting delivery automation.

`@build-once-spa/governance` now provides a canonical, provider-agnostic **`TaskTracker`** port (`WorkItemRef`, `TaskTrackerAdapter`, `createGitHubTaskTrackerAdapter`, `createJiraTaskTrackerAdapter`, `applyWorkItemDeliveryTransitions`, and `syncParentWorkItem`) capped at **5 operations** while keeping legacy `IssueRef` / `IssueTrackerAdapter` / `createGitHubTrackerAdapter` exports as `@deprecated` aliases until `@build-once-spa/governance@0.2.0`.

---

## Configuration & Data Contract

`TaskTrackerAdapter` options follow strict resolution precedence: **CLI flags > env vars (`JIRA_LIVE_URL` / `JIRA_BASE_URL`, `JIRA_EMAIL`, `JIRA_API_TOKEN`, `JIRA_BEARER_TOKEN`, `GITHUB_LIVE_URL`, `GOV_APP_ID`, `SYNC_TOKEN`, `GITHUB_TOKEN`) > `build-once-spa.config.ts` `ticketSync` > `DEFAULT_TICKET_SYNC_POLICY`**.

| Option / Field | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `WorkItemRef` | `{ provider: 'github', owner, repo, number } \| { provider: 'jira', key, projectKey }` | — | Canonical work-item reference parsed by `parseWorkItemRef`. |
| `JiraTaskTrackerAdapterOptions.baseUrl` | `string` | `JIRA_LIVE_URL` / `JIRA_BASE_URL` | Jira Cloud tenant origin (e.g., [Acme Jira Tenant Example](https://acme.atlassian.net)). |
| `JiraTaskTrackerAdapterOptions.email` + `apiToken` | `string` | `JIRA_EMAIL` / `JIRA_API_TOKEN` | HTTP Basic auth credentials for Jira Cloud REST API v3. |
| `JiraTaskTrackerAdapterOptions.bearerToken` | `string` | `JIRA_BEARER_TOKEN` | OAuth 2.0 Bearer token alternative for Jira Cloud REST v3. |
| `GitHubTrackerAdapterOptions.apiBaseUrl` | `string` | [GitHub REST API (`api.github.com`) ↗](https://api.github.com) | GitHub REST endpoint (overrideable via `GITHUB_LIVE_URL`). |

---

## 5-Operation `TaskTrackerAdapter` Contract

| # | Operation | GitHub Adapter (`boardSync: true`) | Jira Cloud REST v3 Adapter (`boardSync: false`) |
| :-: | :--- | :--- | :--- |
| 1 | `getWorkItemHierarchy(ref)` | REST `/issues/:n`, `/parent`, `/sub_issues` | `GET /rest/api/3/issue/:key?fields=summary,status,labels,parent,subtasks` |
| 2 | `transitionDeliveryState(ref, event, ctx)` | Label exclusion + open/close + comment | Label `PUT` + `/transitions` workflow move + ADF comment `POST` |
| 3 | `upsertIdempotentComment(ref, marker, body)` | Marker scan + `PATCH` or `POST` comment | ADF marker scan + `PUT /comment/:id` or `POST /comment` |
| 4 | `syncBoardFields(ref, state)` | Projects v2 GraphQL status sync | Capability-flagged no-op returning `0` |
| 5 | `listDriftCandidates(scope, sinceIso)` | Open repo issues + sub-issue counts | `POST /rest/api/3/search/jql` open project issues + subtask counts |

---

## CLI Reference

| Command | New Provider-Agnostic Flags | Legacy Compatibility |
| :--- | :--- | :--- |
| `build-once-gov ticket-delivery` | `--work-items <PROJ-123,owner/repo#42>`, `--tracker <github\|jira>`, `--jira-url <url>` | `--repo <owner/repo> --issues <1,2>` unchanged |
| `build-once-gov sync-parent-issue` | `--work-item <PROJ-123\|owner/repo#42>`, `--jira-url <url>` | `--repo <owner/repo> --issue <num>` unchanged |

Exit codes: `0` (`200 OK`), `1` (`400` invalid flags/work-item ref or upstream tracker API error).

---

## Backwards Compatibility & Planned Sunset (`0.2.0`)

| Canonical Symbol (`0.1.x+`) | Deprecated Alias (Removed in `0.2.0`) |
| :--- | :--- |
| `WorkItemRef` (`parseWorkItemRef` / `formatWorkItemRef`) | `IssueRef` |
| `TaskTrackerAdapter` (5-operation port) | `IssueTrackerAdapter` |
| `createGitHubTaskTrackerAdapter` / `createJiraTaskTrackerAdapter` | `createGitHubTrackerAdapter` |
| `syncParentWorkItem` | `syncParentIssue` |

---

## Where to Go Next

- Changeset port companion contract: [`./changeset-provider-port.md`](./changeset-provider-port.md)
- Governance package overview: [`../../packages/governance/README.md`](../../packages/governance/README.md)
