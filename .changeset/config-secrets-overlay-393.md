---
"@build-once-spa/deploy-cli": minor
"@build-once-spa/cdk-spa-preview": minor
---

**What Changed & Why It Matters:** Added schema-versioned (`1.0.0`) environment config validation, allowlist resolution, secret-leak scanning, and HMAC-SHA256 overlay signing/verification (`configSecretsLoader` / `configOverlaySigner` + `build-once-spa config validate|resolve`) to `@build-once-spa/deploy-cli`, paired with pure CDK signed runtime-config overlay artifact emission (`runtimeConfigOverlay`) in `@build-once-spa/cdk-spa-preview`.

- Closes `#393`.
