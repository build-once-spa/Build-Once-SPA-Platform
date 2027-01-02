---
"@build-once-spa/contracts": minor
"@build-once-spa/agentic": patch
"@build-once-spa/cdk-spa-preview": patch
"@build-once-spa/deploy-cli": patch
"@build-once-spa/k8s-paas": patch
"@build-once-spa/npm-publisher": patch
---

Hoist stateless regex/glob escaping helpers (`escapeRegExp`, `escapeGlobLiteral`, `globToRegExp`) into `@build-once-spa/contracts/regex` and couple all 8 non-governance error-code families into frozen `{ code, message, ... }` descriptor registries.
