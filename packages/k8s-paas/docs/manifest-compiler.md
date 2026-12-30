# Deterministic Kubernetes Manifest Compiler (`@build-once-spa/k8s-paas`)

The manifest compiler (`compileK8sManifests`) transforms a validated, overlay-resolved `WorkloadSpec` into a byte-identical, sorted bundle of hardened L3 Kubernetes manifests:

1. `Namespace` (`v1`) — `pod-security.kubernetes.io/enforce: restricted`, `audit: restricted`, `warn: restricted`
2. `Deployment` (`apps/v1`) — `runAsNonRoot: true`, `readOnlyRootFilesystem: true`, `allowPrivilegeEscalation: false`, `capabilities.drop: ['ALL']`, `seccompProfile: RuntimeDefault`, `automountServiceAccountToken: false`, resource requests/limits, and HTTP readiness/liveness probes
3. `Service` (`v1`) — `ClusterIP` with sorted named ports
4. `HTTPRoute` (`gateway.networking.k8s.io/v1`) — Gateway API route bound to `parentRefs` with `PathPrefix` matching and canary weights
5. `HorizontalPodAutoscaler` (`autoscaling/v2`) — bounded `minReplicas..maxReplicas` CPU/memory utilization targets
6. `PodDisruptionBudget` (`policy/v1`) — `minAvailable` (`minReplicas - 1` when `>= 2`) or `maxUnavailable: 1`
7. `NetworkPolicy` (`networking.k8s.io/v1`) — default-deny `Ingress` and `Egress` with explicit Gateway namespace ingress and `kube-system` DNS egress (`53/UDP`, `53/TCP`)

## Design Decisions & Trade-Offs

### 1. Pure-TS Deterministic Compiler vs. Helm / Kustomize / CDK8s

| Option | Runtime Footprint | Determinism & Diffability | Type Safety & Testability | Template Complexity |
| :--- | :--- | :--- | :--- | :--- |
| **Pure-TS Deterministic Compiler (Chosen)** | Zero external binaries (no Go, Helm, or Kustomize CLI) | Byte-identical sorted-key YAML/JSON; zero timestamps or UUIDs | Full `tsc --strict` compile-time checks + `node --test` golden snapshots | Pure functions; no Turing-complete template loops |
| **Helm Charts** | Requires `helm` binary + Go template engine | Whitespace/indent drift; release secrets stored in cluster | Untyped `values.yaml` until runtime `helm template` | `{{- if }}` / `{{- range }}` template spaghetti |
| **Kustomize** | Requires `kustomize` / `kubectl` binary | Patch order sensitivity across strategic merge overlays | No schema-level type checking across bases/overlays | YAML-only; brittle JSON6902 patches |
| **CDK8s** | Heavy `constructs` + JSII runtime tree | Synthesis order can vary unless strictly normalized | Good TypeScript types, but couples apps to L3 constructs | Imperative construct tree overhead |

**Trade-off accepted:** Adding a new Kubernetes CRD requires writing a focused TypeScript builder module rather than dropping raw YAML into a `templates/` directory. That friction is intentional—every emitted resource is schema-checked, security-hardened, and snapshot-tested.

### 2. Gateway API `HTTPRoute` vs. Legacy `Ingress`

- **Chosen:** `gateway.networking.k8s.io/v1` `HTTPRoute` with `parentRefs`, `hostnames`, `PathPrefix` matches, and standard `backendRefs[].weight` for canary traffic splitting.
- **Why:** Gateway API separates infrastructure ownership (`GatewayClass`/`Gateway` owned by platform) from application routing (`HTTPRoute` owned by workload), eliminates vendor-specific `nginx.ingress.kubernetes.io/*` annotation sprawl, and provides native weighted traffic splitting.
- **Trade-off accepted:** Target clusters must have Gateway API CRDs (`v1`) and a conformant controller (e.g., Envoy Gateway, Cilium) installed.

### 3. Restricted `PodSecurity` & Default-Deny `NetworkPolicy`

- **Chosen:** Every compiled workload enforces `pod-security.kubernetes.io/enforce: restricted` at the `Namespace` level, `runAsNonRoot` (`UID 65532`), `readOnlyRootFilesystem: true` (with a bounded `64Mi` `/tmp` `emptyDir`), `capabilities.drop: ['ALL']`, and a default-deny `NetworkPolicy` allowing only Gateway ingress and `kube-system` DNS egress (plus explicit `egressCidrs`).
- **Trade-off accepted:** Legacy containers that run as `root` (`UID 0`), write to `/` outside `/tmp`, or require undeclared egress destinations fail closed at admission/runtime until hardened or explicitly granted `egressCidrs`.
