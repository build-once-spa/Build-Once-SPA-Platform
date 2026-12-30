---
description: Privacy boundary, secrets hygiene, verified walkthroughs, and safety terminology baseline
---

# security-privacy-hygiene

<!-- rule:RFC-003-DEVICE-LAB-MEDIA-AND-INPUT -->
## RFC-003-DEVICE-LAB-MEDIA-AND-INPUT (SHOULD) — Device-Lab Autoplay, MSE Gap/Quota/Clock-Skew Recovery, Legacy-Safe Scroll/Focus, One-Shot Auto-Skip & Wake Lock (Advisory)
- **Why:** Swallowed autoplay rejections, unbounded MSE seek-thrash or SourceBuffer QuotaExceededError stalls, undetected cold-boot NTP clock skew, mid-animation smooth-scroll focus drift, re-triggering intro auto-skips, and mid-movie screensaver interruptions degrade 10-foot playback reliability and trigger OEM QA failures.
- **Fix:** Handle NotAllowedError explicitly, cap MSE gap jumps with a stall watchdog, guard scrollIntoView with recoverFocus(), track skipped MediaSegment IDs per session, emit drm:clock-skew-detected when HTTP Date skew exceeds 60s, configure low-memory safeSeekOffset/manifest.retryParameters with structured quota/decode signals, and manage W3C/Tizen Screen Wake Lock across visibility transitions.

<!-- rule:RFC-003-DEVICE-LAB-MEMORY-AND-DRM -->
## RFC-003-DEVICE-LAB-MEMORY-AND-DRM (MUST) — Device-Lab FairPlay Cert TTL/Auto-Rotation, TextTrack Cue Cleanup & Bounded QoE Ring-Buffer Cap (Advisory)
- **Why:** Immortal FairPlay certificate caches brick playback across server rotations, uncleaned HTML5 TextTrack cues leak native memory in Chromium 53-68 and WebKit WebViews over long sessions, and unbounded offline QoE queues trigger OOM crashes on low-RAM Smart TVs.
- **Fix:** Bound FairPlay cert caching to a 6h TTL with explicit invalidation and single 401/403/412 retry, disable media.textTracks and remove cues during teardown before clearing src, and enforce a maxQueueSize (default 500) ring buffer with droppedCount accounting in createQoeBeaconTransport.

<!-- rule:RFC-003-DEVICE-LAB-STORAGE-AND-LIFECYCLE -->
## RFC-003-DEVICE-LAB-STORAGE-AND-LIFECYCLE (MUST) — Device-Lab Storage Boot Guard, Visibility Suspend/Resume, Bounded EME Teardown & Native Player Fault Isolation (Advisory)
- **Why:** Unguarded Web Storage, unregistered TV remote media keys, silent root-Back exits, unpaused background decoders, hung EME/CDM teardown promises, and unhandled native AVPlay INVALID_STATE transitions cause white-screen crashes, hardware DRM QuotaExceededError lockouts, and 1-2 week Samsung Seller Office / LG Seller Lounge certification rejections.
- **Fix:** Wrap Web Storage with a try/catch write/delete canary and in-memory fallback, register Tizen playback keys with IME/input guards, wire a focus-trapped root-Back Exit Confirmation modal, bind visibilitychange/pagehide decoder suspend + beacon flush + focus recovery, bound EME teardown with <= 1500ms Promise.allSettled timeouts, and guard native avplay state transitions.

<!-- rule:RFC-003-ES2017-ERROR-CAUSE -->
## RFC-003-ES2017-ERROR-CAUSE (SHOULD) — Assign `this.cause` explicitly instead of ES2022 `super(msg, { cause })`
- **Why:** Legacy Smart TV engines (ES2017/ES2019) ignore the second `{ cause }` argument to `Error()`, silently dropping root-cause diagnostics.
- **Fix:** Call `super(message)` and explicitly assign `this.cause = options?.cause;`.

<!-- rule:RFC-003-NO-RAW-FETCH-UI -->
## RFC-003-NO-RAW-FETCH-UI (MUST) — Forbid raw `fetch()` calls inside UI components and views
- **Why:** Raw `fetch()` calls in UI components bypass centralized auth headers, `AbortSignal` timeouts, `HttpApiError` normalization, and single-flight 401 refresh.
- **Fix:** Route network calls through an injected backend adapter or `createJsonHttpClient`.

<!-- rule:RFC-003-NO-WILDCARD-IAM -->
## RFC-003-NO-WILDCARD-IAM (MUST) — Forbid wildcard IAM actions or resources in AWS CDK stacks
- **Why:** Wildcard IAM actions or resources violate least privilege and expand blast radius if a single Lambda or role is compromised.
- **Fix:** Enumerate exact IAM actions (e.g., `dynamodb:GetItem`, `kms:Sign`) and exact resource ARNs with `dynamodb:LeadingKeys` conditions.

<!-- rule:RFC-003-PROVIDER-AGNOSTIC-SECURITY-PORTS -->
## RFC-003-PROVIDER-AGNOSTIC-SECURITY-PORTS (SHOULD) — Isolate security-plane persistence, KMS, secrets, HTTPS compute, and WSS behind portable ports with thin native IaC (Advisory)
- **Why:** Hardcoding cloud SDK calls inside security domain logic blocks cloud portability and makes deterministic offline wire testing impossible.
- **Fix:** Inject DocumentAndTtlKvStorePort, CryptographicKmsPort, SecretAndConfigVaultPort, and RealtimeWssPort into domain services and isolate cloud SDKs in thin native adapters.

<!-- rule:RFC-003-STATEFUL-RESOURCE-CLAIM-PORT -->
## RFC-003-STATEFUL-RESOURCE-CLAIM-PORT (MUST) — Request managed stateful dependencies via StatefulResourceClaimPort with explicit ownership, backup/PITR, and workload-identity binding
- **Why:** Direct Crossplane XRD or cloud-vendor database/secret schemas in application manifests risk accidental production data deletion, static credential leaks, and wildcard IAM drift.
- **Fix:** Declare stateful dependencies through StatefulResourceClaimPort with explicit ownership, Retain deletionPolicy in production, backup/PITR bounds, and keyless workload-identity bindings.
