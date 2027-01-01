# GitOps Bundle Emitter & Gateway API Canary Weight-Shift Planner

This document details the progressive production delivery architecture in `@build-once-spa/k8s-paas`: deterministic Argo CD / Flux v2 GitOps bundle emission (`emitGitOpsBundle`) and Gateway API `HTTPRoute` canary weight-shift planning (`planCanaryWeightShift`).

## 1. GitOps Pull Reconciliation vs. CI SSA Push

### Decision
Provide **both** CI Server-Side Apply (`executeSsaApply`) for fast ephemeral PR previews and a deterministic GitOps bundle emitter (`emitGitOpsBundle`) for Argo CD (`Application`) and Flux v2 (`Kustomization`) production pull reconciliation.

### Trade-Offs

| Dimension | GitOps Pull Reconciliation (Argo CD / Flux v2) | CI Server-Side Apply Push (`executeSsaApply`) |
| :--- | :--- | :--- |
| **Drift Self-Healing** | Continuous cluster-side reconciliation (`selfHeal: true`, `prune: true`) reverts manual `kubectl` hotfixes automatically | Point-in-time push; drift persists until the next CI workflow run |
| **Cluster-Side Security** | Cluster pulls from Git over read-only deploy keys/OIDC; no long-lived kubeconfig or cluster-admin token stored in CI | CI runner requires network reachability and RBAC write credentials to `kube-apiserver` |
| **Auditability** | Every production state transition is a signed Git commit with `Application` / `Kustomization` revision history | Audit trail lives in CI job logs and Kubernetes API audit logs |
| **Feedback Latency** | Asynchronous reconciliation (`fluxInterval` / Argo CD polling or webhook) delays synchronous CI pass/fail signal | Synchronous dry-run preflight and immediate SSA conflict/status feedback in the PR pipeline |

### Bundle Layout
`emitGitOpsBundle` emits a sorted, byte-identical directory layout:

```mermaid
flowchart LR
  Spec["WorkloadSpec / ResolvedWorkloadOverlay"] --> Compiler["compileK8sManifests"]
  Compiler --> Manifests["manifests/01-namespace.yaml ... 0N-networkpolicy.yaml"]
  Manifests --> Kustomize["kustomization.yaml (kustomize.config.k8s.io/v1beta1)"]
  Kustomize --> Argo["argocd/application.yaml (argoproj.io/v1alpha1)"]
  Kustomize --> Flux["flux/kustomization.yaml (kustomize.toolkit.fluxcd.io/v1)"]
```

## 2. Gateway API Weighted Canary vs. Custom Traffic Controllers

### Decision
Use standard Gateway API `gateway.networking.k8s.io/v1` `HTTPRoute` `backendRefs[].weight` progression (`planCanaryWeightShift`, defaulting to `10/90 -> 50/50 -> 100/0` with health-gate checkpoints) rather than coupling to Flagger `Canary`, Argo Rollouts `Rollout`, or Istio `VirtualService` CRDs.

### Trade-Offs

| Dimension | Gateway API `HTTPRoute` Weighted Canary (Chosen) | Custom Traffic Controllers (Flagger / Argo Rollouts / Istio `VirtualService`) |
| :--- | :--- | :--- |
| **API Portability** | Vendor-neutral Kubernetes SIG-Network standard supported by Envoy Gateway, Cilium, Contour, and cloud LBs | Locks manifests to controller-specific CRDs (`argoproj.io/v1alpha1`, `flagger.app/v1beta1`, `networking.istio.io/v1beta1`) |
| **Operational Footprint** | Zero extra traffic-controller CRDs or Prometheus/Kayenta controller loops required in the cluster | Requires installing and upgrading dedicated rollout controllers and metric provider integrations |
| **Progression Automation** | Emits deterministic `HTTPRoute` steps with explicit `CanaryHealthGate` checkpoints driven by CI/GitOps or operator promotion | Automated in-cluster metric polling, auto-promotion, and automatic rollback on SLO breach |
| **Validation** | Weights are validated as integers in `[0, 100]` summing to `100` at compile/plan time (`validateCanaryWeightPair`) | Runtime controller validation; misconfigured templates may fail only after reconciliation |

### Progression Invariants
- Every step in `CanaryWeightShiftPlan` enforces `canaryWeight + stableWeight === 100` with integer bounds `[0, 100]`.
- Steps are strictly monotonically non-decreasing (`10/90 -> 50/50 -> 100/0` by default).
- Each step carries explicit `CanaryHealthGate` checkpoints (`http-health`, `error-rate`, `latency-p99`, `manual-approval`) and a canonical `HTTPRoute` YAML manifest.
