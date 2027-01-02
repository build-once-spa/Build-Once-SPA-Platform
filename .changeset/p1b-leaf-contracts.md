---
"@build-once-spa/deploy-cli": patch
"@build-once-spa/k8s-paas": patch
"@build-once-spa/npm-publisher": patch
"@build-once-spa/create-app": patch
---

Wire `@build-once-spa/contracts` L0 primitives (`HTTP_METHOD`, `CONTENT_TYPE`, `CHECK_STATUS`, `STDIO_MODE`, `PACKAGE_MANIFEST_FILENAME`, `DTS_EXTENSION`) via narrow subpath imports across `deploy-cli`, `k8s-paas`, `npm-publisher`, and `create-app`.
