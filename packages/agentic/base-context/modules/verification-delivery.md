---
description: Evidence-first verification, behavioral tests, fail-closed workflow DAGs, and live delivery checks
---

# verification-delivery

<!-- rule:RFC-002-CLOUD-AGNOSTIC-BOUNDARY -->
## RFC-002-CLOUD-AGNOSTIC-BOUNDARY (SHOULD) — Target provider-agnostic delivery & CI capability ports with thin AWS/GCP/Azure/Cloudflare adapters (Advisory)
- **Why:** Coupling application and CLI contracts directly to one cloud vendor turns account restrictions or quota blocks into hard delivery outages.
- **Fix:** Route static hosting, preview channels, object storage, DNS/TLS, and keyless OIDC identity through portable capability interfaces backed by thin native provider adapters.

<!-- rule:RFC-002-CONTAINER-WORKLOAD-PORT -->
## RFC-002-CONTAINER-WORKLOAD-PORT (MUST) — Abstract L4 container workloads behind ContainerWorkloadPort and compile to L4-over-L3 Kubernetes conformance primitives
- **Why:** Leaking Kubernetes CRDs or cloud-vendor container APIs into application manifests couples workloads to one orchestrator and prevents compile-time port conformance checks.
- **Fix:** Target ContainerWorkloadPort in application workload specs and isolate Kubernetes L3 primitives (Deployment, Service, HTTPRoute, HPA, PDB, NetworkPolicy) or cloud-vendor APIs inside thin adapters.

<!-- rule:RFC-002-NO-FILE-LINK-DEPS -->
## RFC-002-NO-FILE-LINK-DEPS (SHOULD) — Avoid cross-repo `file:../` dependency links in package.json
- **Why:** Relative `file:../` links break standalone clean-checkout CI builds and mask tarball packaging bugs.
- **Fix:** Depend on a semver range (`^0.1.x`) published to `npmjs.org` or test locally via `NPM_REGISTRY_URL=http://127.0.0.1:4873` (Verdaccio).

<!-- rule:RFC-007-AUTOMATED-ROLLBACK-AND-REVERT -->
## RFC-007-AUTOMATED-ROLLBACK-AND-REVERT (SHOULD) — Support automated origin rollback with SHA verification, unmerged auto-revert PRs, and uniform AGENTIC_KILL_SWITCH
- **Why:** Reopening failed tickets without verifying the restored live origin leaves production broken, while inconsistent kill-switch checks leave gaps during incident containment.
- **Fix:** Wire StaticHostingAndCdnPort.rollbackToRelease(lastLiveVerifiedSha) with --verify-url provenance probing, unmerged auto-revert PRs, and uniform AGENTIC_KILL_SWITCH=1 guards.

<!-- rule:RFC-007-COMPACT-MCP-TOOL-FLOOR -->
## RFC-007-COMPACT-MCP-TOOL-FLOOR (SHOULD) — Expose delta-first --compact CLI output, <= 600-token stdio MCP floor, and agent-native llms.txt discovery
- **Why:** Verbose passing logs and 15,000-token MCP tool catalogs waste subscription quota on every agent turn and slow adoption of alternative CLI harnesses.
- **Fix:** Add --compact output to governance/agentic CLIs, expose build-once-gov mcp <= 600 schema tokens, and publish llms.txt + docs/agent-setup.md.

<!-- rule:RFC-007-FOCUSED-CONTEXT-PROFILES -->
## RFC-007-FOCUSED-CONTEXT-PROFILES (SHOULD) — Scope agentic context loading to minimal per-task-class module profiles
- **Why:** Loading irrelevant domain modules dilutes Principal-level reasoning and wastes prompt tokens.
- **Fix:** Declare focused per-task-class context profiles and verify byte/token budgets via context check --report.

<!-- rule:RFC-007-LEAST-PRIVILEGE-TOOL-FLOOR -->
## RFC-007-LEAST-PRIVILEGE-TOOL-FLOOR (MUST) — Enforce minimum floor-level tool and MCP access per agent task class
- **Why:** Over-privileged default tool access increases mutation blast radius and injects thousands of unused tool-schema tokens per turn.
- **Fix:** Bind each agent task class to its minimum tool floor, park inactive skill packs, and keep Zone 1 public mutations human-gated.

<!-- rule:RFC-007-SESSION-OBSERVABILITY-LEDGER -->
## RFC-007-SESSION-OBSERVABILITY-LEDGER (SHOULD) — Record secret-free structured JSONL session telemetry and empirical quota/cost advisories for agent runs
- **Why:** Without measured session telemetry and empirical advisories, cost-routing and Goodhart optimization claims remain unverified estimates.
- **Fix:** Emit append-only secret-free JSONL session records, empirical advisories via observe summary, and optional PR summaries via @build-once-spa/agentic.
