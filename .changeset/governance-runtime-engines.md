---
"@build-once-spa/governance": minor
"@build-once-spa/vite": patch
"@build-once-spa/webpack": patch
---

Add configurable 3-class `runtimeEngines` structural lint (`class-a-browser`, `class-b-node`, `class-c-private`) enforcing `engines.node` lower-bound LTS hygiene (`RFC-001-RUNTIME-ENGINE-HYGIENE`), banning pure-JS upper bounds (`RFC-001-NO-PURE-JS-ENGINE-UPPER-BOUND`), validating root `devEngines.runtime` against `.nvmrc`, and removing Node `engines` constraints from pure Class A browser/isomorphic packages (`@build-once-spa/vite`, `@build-once-spa/webpack`) (`#487`).
