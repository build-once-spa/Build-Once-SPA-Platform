# CI Verification Strategy: `kubeconform` + Ephemeral `kind` + Gateway API (`#561`)

This document specifies the two-stage CI verification architecture for `@build-once-spa/k8s-paas`:

1. **Fast Schema Gate (`kubeconform`):** Strict offline/catalog JSON-schema validation (`-strict -ignore-missing-schemas=false`) covering core Kubernetes APIs and Gateway API `HTTPRoute` CRDs (`gateway.networking.k8s.io/v1`).
2. **Ephemeral Cluster E2E (`kind` + Envoy Gateway):** Single-node `kind` cluster in GitHub Actions exercising Server-Side Apply (SSA), `PodSecurity: restricted` namespace admission, `HTTPRoute` controller reconciliation, and TTL reaper namespace deletion.

## 1. Two-Stage Verification Pipeline

```
PR touching packages/k8s-paas/**
  │
  ├─► Job 1: Kubeconform Schema Gate (~30s)
  │     ├── npm build / typecheck / unit tests
  │     ├── cli.ts emit (deterministic core K8s + HTTPRoute + pr-561-ci-e2e YAML)
  │     └── kubeconform -strict -ignore-missing-schemas=false + CRDs-catalog
  │
  └─► Job 2: Kind Gateway API E2E (~3m)
        ├── kind cluster + Gateway API CRDs v1.2.1 + Envoy Gateway v1.2.4
        ├── kubectl apply --server-side --field-manager=build-once-spa-k8s-paas
        ├── Verify Deployment, HTTPRoute Accepted=True, and Gateway HTTP path
        ├── Verify reapExpiredPrNamespaces() deletes expired pr-561-ci-e2e
        └── if: failure() -> cli.ts diagnostics (pods, events, httproute)
```

## 2. Trade-Off Matrix: `kubeconform` + Ephemeral `kind` vs. Mock-Only vs. Live Cloud Cluster CI

| Dimension | Mock-Only Unit Tests | `kubeconform` + Ephemeral `kind` (Chosen) | Live Cloud Cluster CI (EKS / GKE) |
| :--- | :--- | :--- | :--- |
| **API-Server Admission Fidelity** | Low — `MemorySsaClient` cannot validate OpenAPI schemas, `PodSecurity: restricted`, or `ResourceQuota` admission | **High** — real `kube-apiserver` validates SSA field ownership, `PodSecurity`, and `LimitRange` | High — identical to prod, but shared state risks cross-PR interference |
| **Gateway API Controller Validation** | None — YAML syntax only | **High** — Envoy Gateway reconciles `GatewayClass`, `Gateway`, and `HTTPRoute` status (`Accepted`) | High — requires cloud load-balancer provisioning per PR |
| **CI Latency & Cost** | Fast (~1s), $0 | **Balanced** (~30s schema gate + ~3m `kind`), $0 on GitHub-hosted runners | Slow (5–15m LB/DNS propagation) + cloud NAT/LB/control-plane cost |
| **Determinism & Teardown** | 100% deterministic | **100% deterministic** — cluster destroyed with runner; zero leaked cloud resources | Flaky — susceptible to AWS/GCP IAM, quota exhaustion, and orphaned LBs |

### Trade-Off Accepted
- **External CRD Schema Catalog Dependency:** `kubeconform` fetches Gateway API JSON schemas from `datreeio/CRDs-catalog` at CI time (mitigated by strict `-ignore-missing-schemas=false` so missing schemas fail closed rather than silently passing).
- **Single-Node `kind` Constraints:** `kind` does not exercise multi-zone `PodDisruptionBudget` eviction or cloud-provider `LoadBalancer` provisioning; those remain covered by staging/prod canary rollouts.

## 3. Failure Diagnostics Contract

On `kind` E2E failure (`if: failure()`), `collectK8sFailureDiagnostics` (`packages/k8s-paas/src/ci/diagnostics.ts`) emits a single structured log block containing:
- `kubectl get pods -n <ns> -o wide`
- `kubectl get events -n <ns> --sort-by=.lastTimestamp`
- `kubectl get httproute -n <ns> -o yaml`
- `kubectl get deployment,service,networkpolicy -n <ns> -o wide`
