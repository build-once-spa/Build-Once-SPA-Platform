---
"@build-once-spa/create-app": patch
"@build-once-spa/deploy-cli": patch
"@build-once-spa/npm-publisher": patch
---

Convert unbacked union types and implicit branch ladders in create-app, deploy-cli, and npm-publisher to one-way SSOT frozen domain objects (`RFC-001 §6.7.9`).
