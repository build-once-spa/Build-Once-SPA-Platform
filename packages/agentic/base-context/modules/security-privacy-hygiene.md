---
description: Privacy boundary, secrets hygiene, verified walkthroughs, and safety terminology baseline
---

# security-privacy-hygiene

<!-- rule:RFC-003-CONSTRAINED-DEVICE-RESILIENCE -->
## RFC-003-CONSTRAINED-DEVICE-RESILIENCE (MUST) — Constrained-device & Smart TV storage, lifecycle, memory, DRM, and media resilience
- **Why:** Unguarded storage, TV remote/lifecycle races, immortal DRM caches, TextTrack cue leaks, unbounded QoE queues, and unguarded MSE/autoplay paths cause OOMs, white screens, and OEM certification rejections.
- **Fix:** Guard Web Storage with canary fallbacks, bind TV keys/focus-trapped Back/visibility suspend/live-edge wake/<=1500ms EME teardown/SSAI bounds, cap FairPlay TTL (6h), clear TextTrack cues, bound QoE ring buffers (500), and guard NotAllowedError/MSE/WakeLock.
- **Examples:** `examples/rfc-003.md#rfc-003-constrained-device-resilience`

<!-- rule:RFC-003-ES2017-ERROR-CAUSE -->
## RFC-003-ES2017-ERROR-CAUSE (SHOULD) — Assign `this.cause` explicitly instead of ES2022 `super(msg, { cause })`
- **Why:** Legacy Smart TV engines (ES2017/ES2019) ignore the second `{ cause }` argument to `Error()`, silently dropping root-cause diagnostics.
- **Fix:** Call `super(message)` and explicitly assign `this.cause = options?.cause;`.
- **Examples:** `examples/rfc-003.md#rfc-003-es2017-error-cause`

<!-- rule:RFC-003-NO-RAW-FETCH-UI -->
## RFC-003-NO-RAW-FETCH-UI (MUST) — Forbid raw `fetch()` calls inside UI components and views
- **Why:** Raw `fetch()` calls in UI components bypass centralized auth headers, `AbortSignal` timeouts, `HttpApiError` normalization, and single-flight 401 refresh.
- **Fix:** Route network calls through an injected backend adapter or `createJsonHttpClient`.
- **Examples:** `examples/rfc-003.md#rfc-003-no-raw-fetch-ui`

<!-- rule:RFC-003-NO-WILDCARD-IAM -->
## RFC-003-NO-WILDCARD-IAM (MUST) — Forbid wildcard IAM actions or resources in AWS CDK stacks
- **Why:** Wildcard IAM actions or resources violate least privilege and expand blast radius if a single Lambda or role is compromised.
- **Fix:** Enumerate exact IAM actions (e.g., `dynamodb:GetItem`, `kms:Sign`) and exact resource ARNs with `dynamodb:LeadingKeys` conditions.
- **Examples:** `examples/rfc-003.md#rfc-003-no-wildcard-iam`

<!-- rule:RFC-003-PROVIDER-AGNOSTIC-SECURITY-PORTS -->
## RFC-003-PROVIDER-AGNOSTIC-SECURITY-PORTS (SHOULD) — Isolate security-plane persistence, KMS, secrets, HTTPS compute, and WSS behind portable ports with thin native IaC (Advisory)
- **Why:** Hardcoding cloud SDK calls inside security domain logic blocks cloud portability and makes deterministic offline wire testing impossible.
- **Fix:** Inject DocumentAndTtlKvStorePort, CryptographicKmsPort, SecretAndConfigVaultPort, and RealtimeWssPort into domain services and isolate cloud SDKs in thin native adapters.
- **Examples:** `examples/rfc-003.md#rfc-003-provider-agnostic-security-ports`

<!-- rule:RFC-003-STATEFUL-RESOURCE-CLAIM-PORT -->
## RFC-003-STATEFUL-RESOURCE-CLAIM-PORT (MUST) — Request managed stateful dependencies via StatefulResourceClaimPort with explicit ownership, backup/PITR, and workload-identity binding
- **Why:** Direct Crossplane XRD or cloud-vendor database/secret schemas in application manifests risk accidental production data deletion, static credential leaks, and wildcard IAM drift.
- **Fix:** Declare stateful dependencies through StatefulResourceClaimPort with explicit ownership, Retain deletionPolicy in production, backup/PITR bounds, and keyless workload-identity bindings.
- **Examples:** `examples/rfc-003.md#rfc-003-stateful-resource-claim-port`
