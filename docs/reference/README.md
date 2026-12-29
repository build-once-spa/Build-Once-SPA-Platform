<div align="center">

# Reference — Schemas, Contracts, Provider Ports & Mechanical Checks

**Authoritative, source-verified specifications for `build-once-spa.config.ts` (`v2.49`: `98` rules, `43` static mechanical), provider-agnostic ports, portable AI context, and platform ROI.**

[![Diataxis: Reference](https://img.shields.io/badge/Quadrant-Reference-0ea5e9.svg)](#available-reference-contracts)
[![RFC Manifest v2.49](https://img.shields.io/badge/RFCs-v2.49%20(98%20Rules)-22c55e.svg)](#available-reference-contracts)

**Jump to:** &nbsp; [**← Docs Hub**](../README.md) &nbsp;·&nbsp; [**Config Contract →**](./governance-config-contract.md) &nbsp;·&nbsp; [**Mechanical Checks →**](./governance-mechanical-checks.md) &nbsp;·&nbsp; [**Agentic Context →**](./agentic-context-contract.md) &nbsp;·&nbsp; [**Polyglot & BYO RFCs →**](./governance-polyglot-and-byo-rfcs.md) &nbsp;·&nbsp; [**Where to Go Next →**](#where-to-go-next)

</div>

---

## Problem Solved

Teams integrating `@build-once-spa/governance`, `@build-once-spa/agentic`, or `@build-once-spa/deploy-cli` need exact TypeScript field names, merge precedence, exit codes, and vendor port contracts in one predictable directory instead of hunting across source files.

## Available Reference Contracts

| Reference | Contract Documented |
| :--- | :--- |
| [**Governance Config Contract →**](./governance-config-contract.md) | `GovernanceConfig` schema, 7-layer precedence, `lint.structure` (`v2.49` options), `coverage`, `rfcScore`, `spec/product-spec.json`, `changesetPolicy`, `ticketSync`, `delivery`, and 5 presets. |
| [**Mechanical vs. Non-Mechanical Check Boundary →**](./governance-mechanical-checks.md) | Complete `lint.structure` table (including all 10 `v2.49` structural/docs/handoff checks), AST/CLI inventory, and why runtime/judgment checks stay out of static AST. |
| [**Repo Metrics Capture & Diff Engine →**](./repo-metrics.md) | Generic single/multi-repo `metrics capture` and `metrics diff` schemas, topology/placement/purity/bundle/manifest collectors, and CLI/API usage (`@build-once-spa/governance/metrics`, `@build-once-spa/agentic/metrics`). |
| [**Topology, Wave-Depth & Placement Contracts →**](./topology-and-placement-contracts.md) | Property-by-property interfaces and plain-language intent for Kahn wave depth (`criticalPath`), Tarjan SCC, deterministic placement (`islands`, `gravity`), and `DiscoveredPackage`. |
| [**Portable AI Context (`aiContext`) Contract →**](./agentic-context-contract.md) | `aiContext`, `workLog`, `repoScaffolds`, rule registries/digests, and `contextBundle` / `contextDuplicates` / `contextCoverage` / `contextHooks` / `contextInstall` exports. |
| [**Agentic Skills & Command Side-Effects Contract →**](./agentic-skills-contract.md) | Zero-side-effect `SkillRegistry`, 3-layer `skills` CLI, `opencode` / `.agents/skills` targets, and full `build-once-agentic` command side-effects matrix. |
| [**Polyglot `[0, 1]` Typing & BYO RFCs →**](./governance-polyglot-and-byo-rfcs.md) | Multi-language strictness (`typescript`, `javascript`, `python`, `csharp-aspnet`, `cpp`), `--sarif-in` SARIF 2.1.0 ingestion, and `rfc-manifest.json` schema. |
| [**Changeset Provider Port →**](./changeset-provider-port.md) | Vendor-neutral `ChangesetProviderAdapter` across GitHub PRs, GitLab MRs, and local `git diff`. |
| [**Task Tracker Provider Port →**](./task-tracker-provider-port.md) | 5-operation `TaskTrackerAdapter` contract across GitHub Issues/Projects v2 and Jira Cloud. |
| [**Cloud Hosting Provider Adapters →**](./cloud-hosting-provider-adapters.md) | `HostingProviderAdapter` capability matrix across GCP Firebase Spark, AWS S3/CloudFront, Cloudflare, and GitHub Pages. |
| [**Shared CI Build Job Artifacts Contract →**](./shared-build-artifact-contract.md) | Cross-repo build duplication inventory, applicability guardrails, `reusable-shared-build.yml` contract, fork-PR untrusted-artifact isolation, and rollback path. |
| [**Platform ROI & Problem Cost Matrix →**](./platform-roi-and-problem-matrix.md) | Full 6-problem Before vs. After cost/time savings analysis, 6-role value breakdown, 4-demo showcase, and AWS line-item floor. |

---

## Where to Go Next

- **Status:** Reference landing page (`docs/reference/`).
- **Next Logical Steps:** [**← Back to Docs Hub**](../README.md) &nbsp;·&nbsp; [**🧭 Codebase Tour →**](../../CODEBASE_TOUR.md) &nbsp;·&nbsp; [**🏛️ Explanation Guides →**](../explanation/README.md)
