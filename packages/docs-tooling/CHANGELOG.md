# @build-once-spa/docs-tooling

## 0.2.3

### Patch Changes

- 538dc2e: Convert finite string-literal unions in leaf and runtime packages to frozen One-Way SSOT domain objects (`RFC-001 §6.7.9` Pass 2).

## 0.2.2

### Patch Changes

- fbc70e8: Consolidate cross-package closed-world seam enums, `1+1` cross-package defaults, and `DEFAULT_META_TAG_NAME` into `@build-once-spa/contracts` and `@build-once-spa/runtime-base-path` (`#800`).

## 0.2.1

### Patch Changes

- 0216d21: Co-locate PDF and hero-audit Python skill scripts under `packages/docs-tooling/skills/` (`Refs #481`).

## 0.2.0

### Minor Changes

- 74ede13: Create Wave-0 `@build-once-spa/docs-tooling` (`./pdf`, `./tables`, `./skills`) with Chrome HTML/Markdown-to-PDF rendering, Markdown table helpers, and co-located `markdown-to-pdf-docs` + `oss-docs-and-demos` Agent Skills (`tools/render-docs-pdf.ts` delegates to it), and add opt-in `lint.placement.genericBuckets` and `lint.placement.skillDomainAffinity` checks to `@build-once-spa/governance`.
