# Server-Side Apply (SSA) & Ephemeral PR Namespaces (`#560`)

`@build-once-spa/k8s-paas` pairs a push-based **Server-Side Apply (SSA)** executor with an isolated **ephemeral PR namespace lifecycle (`#391`)** and an idempotent **TTL reaper**, wired into `@build-once-spa/deploy-cli` (`k8s plan|apply|preview|reap`).

## 1. Server-Side Apply (SSA) vs. Client-Side Apply / Custom Operator

### Decision
Use Kubernetes **Server-Side Apply (SSA)** from CI/CD via an injectable `K8sSsaClient` transport port with a dedicated `fieldManager: 'build-once-spa-k8s-paas'` and mandatory dry-run preflight, rather than `kubectl apply` Client-Side Apply (CSA) or deploying a stateful in-cluster custom operator.

### Trade-Off Matrix

| Dimension | Server-Side Apply (SSA) (Chosen) | Client-Side Apply (CSA) | Custom In-Cluster Operator |
| :--- | :--- | :--- | :--- |
| **Field-Level Ownership** | Native `managedFields` per field path; HPA `spec.replicas` or ingress status never clobbered | Coarse `last-applied-configuration` annotation; frequent 3-way merge drift | Custom reconciliation loop; must manually ignore HPA/mutating webhook fields |
| **Drift & Conflict Detection** | Deterministic server-side conflict errors before mutation (`dryRun: true` preflight) | Silent overwrites or brittle client-side diffing | Continuous reconcile, but adds CRD + controller failure modes |
| **Operational Footprint** | Zero in-cluster controller pods, CRDs, or leader-election state (Anti-Reinventing-K8s) | Zero in-cluster state, but requires client-side state/annotations | High: RBAC cluster-admin surface, controller upgrades, watch-cache memory |
| **Testability** | Pure `K8sSsaClient` port (`createInMemorySsaClient`) with zero cluster dependency | Requires `kubectl` binary or live cluster | Requires `envtest` / `kind` cluster |

### Execution Flow
1. **Deterministic Ordering:** `executeSsaApply` sorts resources (`Namespace` -> `ResourceQuota` -> `LimitRange` -> `NetworkPolicy` -> `Service` -> `Deployment` -> `HTTPRoute` -> `HPA` -> `PDB`).
2. **Dry-Run Preflight:** Runs `dryRun: true` across all resources with `fieldManager: 'build-once-spa-k8s-paas'`. Any ownership conflict aborts before live mutation and emits a sorted `SsaExecutionReport`.
3. **Live Apply:** Only executes when preflight succeeds (or `dryRun: false` with `dryRunPreflight: false`). Explicit `--force` transfers ownership intentionally.

## 2. Namespace-per-PR + `ResourceQuota` + TTL Reaper vs. Shared Namespaces

### Decision
Provision a dedicated `pr-<number>-<slug>` `Namespace` per PR (`#391`) stamped with `pod-security.kubernetes.io/enforce: restricted`, `ResourceQuota`, `LimitRange`, and TTL annotations (`build-once-spa.dev/expires-at`, `build-once-spa.dev/pr-number`), cleaned up by an idempotent TTL reaper (`reapExpiredPrNamespaces`).

### Trade-Off Matrix

| Dimension | Namespace-per-PR + Quota + TTL Reaper (Chosen) | Shared Preview Namespace |
| :--- | :--- | :--- |
| **Blast-Radius Isolation** | Full namespace boundary (`NetworkPolicy`, `PodSecurity`, `Service` DNS `web.pr-391-web.svc`) | Shared DNS, shared `NetworkPolicy`, risk of cross-PR secret/configmap reads |
| **Noisy-Neighbor Prevention** | Hard `ResourceQuota` (`2` CPU / `2Gi` req, `4` CPU / `4Gi` limit, `20` pods) + `LimitRange` defaults/maxima | One runaway PR can exhaust shared namespace CPU/memory/pod quotas |
| **RBAC Simplicity** | Single namespace-scoped role per PR (`pr-<number>-<slug>`) | Complex label-based or resource-name RBAC rules |
| **Teardown Hygiene** | Single atomic `DELETE Namespace` reclaims all child workloads, services, and policies | Requires label-selector GC across every resource kind; orphaned PVCs/routes common |
| **Overhead** | ~100–300ms API server namespace creation + quota admission | Zero namespace creation overhead |

### TTL Reaper Safety Invariants
`reapExpiredPrNamespaces` is **fail-closed** and **idempotent**:
- **Protected System Guardrail:** Never deletes `default`, `kube-*`, `gateway-system`, `cert-manager`, `ingress-nginx`, or `monitoring`.
- **Dual-Signal PR Match:** Requires both `^pr-([1-9]\d*)-[a-z0-9-]+$` naming and preview metadata (`build-once-spa.dev/pr-number` or `build-once-spa.dev/preview=true`).
- **Fail-Closed TTL Parsing:** Missing or malformed `build-once-spa.dev/expires-at` timestamps are skipped (`skipped-invalid-ttl`) rather than deleted.
- **Idempotency:** `Terminating` and `not-found` responses are recorded cleanly without failing the sweep, and a structured `ReaperReport` summarizes reclaimed namespaces, pods, CPU, and memory.
