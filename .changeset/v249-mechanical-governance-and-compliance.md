---
"@build-once-spa/governance": minor
"@build-once-spa/agentic": minor
"@build-once-spa/cdk-spa-preview": patch
"@build-once-spa/deploy-cli": patch
"@build-once-spa/npm-publisher": patch
"@build-once-spa/react": patch
"@build-once-spa/runtime-base-path": patch
"@build-once-spa/vite": patch
"@build-once-spa/vue": patch
---

**What Changed & Why It Matters:** Promoted nine engineering, documentation, and workflow invariants to mechanical enforcement in `@build-once-spa/governance` (`1:1` mirrored unit tests with documented deterministic exemptions, `coverage.includes` completeness auditing, `#subpath` import enforcement, repo-wide composition-root defaults/env boundary checks, living package-doc sync, handoff freshness cadence, assign-at-start checks, explicit merge-queue validation, clickable reference hygiene, and living visual-doc provenance), fixed reusable deployment workflow SHA propagation (`Build-Once-SPA-Platform#360`), and brought every platform package and example application into full `v2.49` strict TypeScript and modular structural compliance.

- Resolves `Build-Once-SPA-Platform#358`, `#359`, `#152`, `#150`, `#156`, `#179`, `#174`, `#173`, `#165`, `#292`, and `#360`.
