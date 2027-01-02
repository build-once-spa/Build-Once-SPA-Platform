---
description: Evidence-first verification, behavioral tests, fail-closed workflow DAGs, and live delivery checks
---

# verification-delivery

<!-- rule:RFC-002-CLOUD-AGNOSTIC-BOUNDARY -->
## RFC-002-CLOUD-AGNOSTIC-BOUNDARY (SHOULD) — Target provider-agnostic delivery & CI capability ports with thin AWS/GCP/Azure/Cloudflare adapters (Advisory)
- **Why:** Coupling application and CLI contracts directly to one cloud vendor turns account restrictions or quota blocks into hard delivery outages.
- **Fix:** Route static hosting, preview channels, object storage, DNS/TLS, and keyless OIDC identity through portable capability interfaces backed by thin native provider adapters.
- **Examples:** `examples/rfc-002.md#rfc-002-cloud-agnostic-boundary`

<!-- rule:RFC-002-CONTAINER-WORKLOAD-PORT -->
## RFC-002-CONTAINER-WORKLOAD-PORT (MUST) — Abstract L4 container workloads behind ContainerWorkloadPort and compile to L4-over-L3 Kubernetes conformance primitives
- **Why:** Leaking Kubernetes CRDs or cloud-vendor container APIs into application manifests couples workloads to one orchestrator and prevents compile-time port conformance checks.
- **Fix:** Target ContainerWorkloadPort in application workload specs and isolate Kubernetes L3 primitives (Deployment, Service, HTTPRoute, HPA, PDB, NetworkPolicy) or cloud-vendor APIs inside thin adapters.
- **Examples:** `examples/rfc-002.md#rfc-002-container-workload-port`

<!-- rule:RFC-007-AUTOMATED-ROLLBACK-AND-REVERT -->
## RFC-007-AUTOMATED-ROLLBACK-AND-REVERT (SHOULD) — Support automated origin rollback with SHA verification, unmerged auto-revert PRs, and uniform AGENTIC_KILL_SWITCH
- **Why:** Reopening failed tickets without verifying the restored live origin leaves production broken, while inconsistent kill-switch checks leave gaps during incident containment.
- **Fix:** Wire StaticHostingAndCdnPort.rollbackToRelease(lastLiveVerifiedSha) with --verify-url provenance probing, unmerged auto-revert PRs, and uniform AGENTIC_KILL_SWITCH=1 guards.
- **Examples:** `examples/rfc-007.md#rfc-007-automated-rollback-and-revert`

<!-- rule:RFC-007-LEAST-PRIVILEGE-TOOL-FLOOR -->
## RFC-007-LEAST-PRIVILEGE-TOOL-FLOOR (MUST) — Enforce minimum floor-level tool and MCP access per agent task class
- **Why:** Over-privileged default tool access increases mutation blast radius and injects thousands of unused tool-schema tokens per turn.
- **Fix:** Bind each agent task class to its minimum tool floor, park inactive skill packs, and keep Zone 1 public mutations human-gated.
- **Examples:** `examples/rfc-007.md#rfc-007-least-privilege-tool-floor`

<!-- rule:RFC-007-SESSION-OBSERVABILITY-LEDGER -->
## RFC-007-SESSION-OBSERVABILITY-LEDGER (SHOULD) — Record secret-free structured JSONL session telemetry and empirical quota/cost advisories for agent runs
- **Why:** Without measured session telemetry and empirical advisories, cost-routing and Goodhart optimization claims remain unverified estimates.
- **Fix:** Emit append-only secret-free JSONL session records, compute empirical advisories via `observe summary`, and include the 11-dimension AI cost ledger in milestone notes without trading Tier 1 gates.
- **Examples:** `examples/rfc-007.md#rfc-007-session-observability-ledger`
