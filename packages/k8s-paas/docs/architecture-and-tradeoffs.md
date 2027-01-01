# Architecture & Trade-Offs: `@build-once-spa/k8s-paas`

This document consolidates the normative design decisions and trade-offs for `WorkloadSpec`, `#390` channel overlays, and immutable OCI digest enforcement (`#558`, `engineering-rfcs#151`).

## 1. Design Decisions & Trade-Offs: `score.dev` Alignment

### Decision
Adopt a `score.dev/v1b1`-aligned TypeScript `WorkloadSpec` implementing `ContainerWorkloadPort` rather than authoring a bespoke YAML schema, adopting OAM (`KubeVela`), or exposing raw Helm `values.yaml`.

### Alternatives Evaluated

| Option | Portability | Cognitive Load | Upstream Ecosystem | Diffability |
| :--- | :--- | :--- | :--- | :--- |
| **`score.dev`-aligned `WorkloadSpec` (Chosen)** | High — workload-centric spec compiles to Kubernetes, Cloud Run, ECS, or Docker Compose | Low — ~40–60 lines per service (`containers`, `service`, `resources`, `route`) | Active CNCF Sandbox specification with Score CLI & platformizer ecosystem | High — canonical JSON/TS objects with sorted-key overlay provenance |
| **Bespoke YAML Schema** | Medium — locked to internal tooling | Medium — requires custom onboarding & docs | None — zero external community or editor schemas | High |
| **OAM (`KubeVela`)** | Medium-High — Kubernetes-coupled | High — `Component`, `Trait`, `Policy`, `Workflow` CRDs | Heavy Kubernetes control-plane dependency | Low — verbose CRD nesting |
| **Raw Helm `values.yaml`** | Low — tightly coupled to chart template internals | High — template conditionals (`{{- if }}`) leak K8s `PodSpec` | Large, but chart-specific and non-portable | Poor — whitespace/template drift |

### Trade-Off Accepted
`score.dev` intentionally models the portable L4 contract (~90% of web/API workloads). Workloads needing L3 Kubernetes primitives (`DaemonSet`, GPU scheduling, custom `NetworkPolicy` tuning) drop cleanly to isolated `adapters/` modules rather than polluting `WorkloadSpec` with Kubernetes `PodSpec` escape hatches.

## 2. OCI Digest Trade-Offs: Mandatory `image@sha256:...`

### Decision
Reject mutable image tags (`:latest`, `:main`, semver tags) in all non-local channels (`dev`, `staging`, `prod`, `pr-<n>`) and require immutable `image@sha256:<64-hex>` references.

### Why Mandatory Digests Beat Mutable Tags
- **Reproducible Rollbacks:** Rolling back to a previous `WorkloadSpec` or channel manifest guarantees byte-identical container layers, whereas `:v1.2.3` or `:latest` can be overwritten in a registry.
- **Supply-Chain Integrity:** Digests bind the deployed artifact to its exact SLSA provenance / SBOM attestation at build time.
- **Cache Determinism:** Kubernetes `imagePullPolicy: IfNotPresent` and node image caches behave deterministically only when keyed by `@sha256:...`.

### Trade-Off Accepted
CI pipelines must run an explicit digest-resolution step (e.g., `crane digest` or `docker buildx imagetools inspect` after pushing) before stamping channel overlays. Local developer loops (`channel: "local"`) retain mutable tag ergonomics by default.

## 3. Deterministic Manifest Compiler (`compileK8sManifests`)

For L3 Kubernetes targets, `compileK8sManifests` compiles a validated `WorkloadSpec` (or `ResolvedWorkloadOverlay`) into sorted, byte-identical `Namespace`, `Deployment`, `Service`, Gateway API `HTTPRoute`, `HorizontalPodAutoscaler`, `PodDisruptionBudget`, and default-deny `NetworkPolicy` manifests.

- **Pure-TS Compiler vs. Helm / Kustomize / CDK8s:** Zero Go/Helm binary footprint, full strict-TypeScript type safety, and byte-identical sorted-key YAML/JSON output without Turing-complete template spaghetti.
- **Gateway API `HTTPRoute` vs. Legacy `Ingress`:** Role-oriented `Gateway`/`HTTPRoute` separation and native `backendRefs[].weight` canary splitting instead of vendor annotation sprawl, trading off the Gateway API CRD prerequisite.
- **Restricted `PodSecurity` & Default-Deny `NetworkPolicy`:** Defense-in-depth defaults (`restricted` PodSecurity, `readOnlyRootFilesystem: true`, `capabilities.drop: ['ALL']`, default-deny ingress/egress) trading off onboarding friction for legacy root/mutable-filesystem containers.

See [Deterministic Manifest Compiler](./manifest-compiler.md) for the full comparison matrix and resource invariants.

## 4. Server-Side Apply (SSA) & Ephemeral PR Namespaces (`#560`, `#391`)

- **SSA vs. Client-Side Apply / Custom Operator:** `executeSsaApply` uses Kubernetes Server-Side Apply with `fieldManager: 'build-once-spa-k8s-paas'`, dry-run preflight, and an injectable `K8sSsaClient` port. This gives field-level ownership and deterministic conflict reporting without deploying a stateful in-cluster custom operator (Anti-Reinventing-K8s).
- **Namespace-per-PR + `ResourceQuota` + TTL Reaper vs. Shared Namespaces:** `buildEphemeralPrNamespaceBundle` provisions isolated `pr-<number>-<slug>` namespaces stamped with `pod-security.kubernetes.io/enforce: restricted`, `ResourceQuota`, `LimitRange`, and `build-once-spa.dev/expires-at` TTL annotations. `reapExpiredPrNamespaces` idempotently deletes expired PR namespaces while failing closed on protected, non-PR, or missing-TTL namespaces.

See [SSA & Ephemeral PR Namespaces](./ssa-and-ephemeral-namespaces.md) for the full trade-off matrices and safety invariants.

## 5. CI Verification Strategy: `kubeconform` + Ephemeral `kind` (`#561`)

- **`kubeconform` + Ephemeral `kind` vs. Mock-Only vs. Live Cloud Cluster CI:** Mock-only unit tests run in ~1s but miss real `kube-apiserver` admission (`PodSecurity: restricted`, `ResourceQuota`, OpenAPI validation) and Gateway API controller reconciliation. Live cloud cluster CI (EKS/GKE) introduces cloud IAM/LB flakiness, cost, and orphaned-resource risk.
- **Two-Stage Gate (Chosen):**
  1. **Fast Schema Gate:** `kubeconform -strict -ignore-missing-schemas=false` validates compiled core K8s + Gateway API `HTTPRoute` manifests in ~30s.
  2. **Ephemeral `kind` + Gateway API E2E:** Spins up a disposable `kind` cluster with Gateway API CRDs + Envoy Gateway, executes SSA push, verifies `HTTPRoute` acceptance and `reapExpiredPrNamespaces` cleanup, and dumps `pods`/`events`/`httproute` diagnostics on failure.

See [CI Verification Strategy](./ci-verification-strategy.md) for the full pipeline diagram and comparison matrix.

## 6. GitOps Bundle Emitter & Gateway API Canary Weight-Shift (`#563`)

- **GitOps Pull Reconciliation vs. CI SSA Push:** `emitGitOpsBundle` emits deterministic Argo CD (`Application`) and Flux v2 (`Kustomization`) bundles alongside `compileK8sManifests` L3 output. Production clusters gain continuous drift self-healing, read-only cluster-side pull security, and Git-backed auditability, trading off synchronous CI feedback latency (retained by `executeSsaApply` for ephemeral PR previews).
- **Gateway API Weighted Canary vs. Custom Traffic Controllers:** `planCanaryWeightShift` generates deterministic `HTTPRoute` `backendRefs` weight steps (`10/90 -> 50/50 -> 100/0`, validated to sum to `100`) with explicit `CanaryHealthGate` checkpoints. This preserves vendor-neutral Kubernetes Gateway API portability without requiring Flagger, Argo Rollouts, or Istio CRDs, trading off automated in-cluster metric-driven progression.

See [GitOps Bundle Emitter & Gateway API Canary Weight-Shift](./gitops-and-canary.md) for the full trade-off matrices and progression invariants.
