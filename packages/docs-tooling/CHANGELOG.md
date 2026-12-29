# @build-once-spa/docs-tooling

## 0.2.1

### Patch Changes

- 0216d21: Co-locate PDF and hero-audit Python skill scripts under `packages/docs-tooling/skills/` (`Refs #481`).

## 0.2.0

### Minor Changes

- 74ede13: Create Wave-0 `@build-once-spa/docs-tooling` (`./pdf`, `./tables`, `./skills`) with Chrome HTML/Markdown-to-PDF rendering, Markdown table helpers, and co-located `markdown-to-pdf-docs` + `oss-docs-and-demos` Agent Skills (`tools/render-docs-pdf.ts` delegates to it), and add opt-in `lint.placement.genericBuckets` and `lint.placement.skillDomainAffinity` checks to `@build-once-spa/governance`.
