---
"@build-once-spa/deploy-cli": patch
"@build-once-spa/k8s-paas": patch
"@build-once-spa/npm-publisher": patch
"@build-once-spa/create-app": patch
"@build-once-spa/client-router": patch
---

Rewire bypassed SSOT constants and hoist package-local atomic constants across leaf packages (`deploy-cli`, `k8s-paas`, `npm-publisher`, `create-app`, and `client-router`).
