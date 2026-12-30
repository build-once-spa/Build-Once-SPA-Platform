# `WorkloadSpec` Schema, Channel Overlays (`#390`), and OCI Digest Policy

## 1. `score.dev`-Aligned `WorkloadSpec` (`ContainerWorkloadPort`)

`@build-once-spa/k8s-paas` models L4 container workloads using `apiVersion: "score.dev/v1b1"` and projects validated specs directly to `ContainerWorkloadPort` (`RFC-002 §1.6` / `engineering-rfcs#151`):

| Section | Purpose | `ContainerWorkloadPort` Mapping |
| :--- | :--- | :--- |
| `containers` | Container image digest, bounded CPU/memory `requests` + `limits`, `livenessProbe`, `readinessProbe`, optional `startupProbe`, non-secret `variables` | `imageDigest`, `compute`, `probes` |
| `service` | Cluster-internal port declarations (`TCP`/`UDP`) | `ports` |
| `resources` | Managed stateful dependency claims (`postgres`, `redis`, `objectStore`, `secret`) | Bridges to `StatefulResourceClaimPort` (`RFC-003 §2.7`) |
| `route` | Host, `pathPrefix`, TLS, split-cache headers, and canary weight | `ingress` |
| `autoscaling` | Bounded `minReplicas..maxReplicas` and CPU/memory/RPS targets | `autoscaling` |
| `rollout` | `maxSurge`, `maxUnavailable`, optional canary weight | `rollout` |
| `preview` | Ephemeral `pr-<n>` TTL and `X-Robots-Tag: noindex` flag | `preview` |

Validation is fail-closed: unknown top-level keys, missing compute bounds, missing health probes, or secret-like variable names/values (`API_TOKEN`, `AKIA*`, private keys) are rejected at CI time via `validateWorkloadSpec`.

## 2. Channel Overlay Integration (`#390`)

`mergeWorkloadChannelOverlay` and `applyReleaseChannelToWorkload` integrate with `@build-once-spa/deploy-cli`'s `#390` `base -> channel -> env` overlay model:

- **Non-mutating:** `base` is deep-cloned before merging `dev`, `staging`, `prod`, or `pr-<n>` overlays.
- **Deterministic precedence:** `env` overrides `channel`, which overrides `base`, with per-field `sources` provenance.
- **Post-merge validation:** Every merged `WorkloadSpec` is re-validated against the schema and the target channel's OCI digest policy.

## 3. OCI Digest Policy (`image@sha256:...`)

- **Non-local channels (`dev`, `staging`, `prod`, `canary`, `pr-<n>`):** Mutable tags (`:latest`, `:main`, `:v1.0.0`, or untagged `nginx`) are **rejected** with `MUTABLE_IMAGE_REFERENCE` and a `crane digest` remediation hint.
- **Local channel (`local`, `localhost`):** Mutable tags are permitted by default (`allowMutableInLocal: true`) for fast inner-loop development.
- **Digest format:** Digests must match `sha256:<64 lowercase hex>`.

See [Architecture & Trade-Offs](./architecture-and-tradeoffs.md) for the rationale behind `score.dev` alignment and mandatory OCI digests.
