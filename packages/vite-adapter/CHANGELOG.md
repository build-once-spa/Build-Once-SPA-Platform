# @build-once-spa/vite

## 0.1.3

### Patch Changes

- 4d1c22d: **What Changed & Why It Matters:** Updated `package.json` `#subpath` `"imports"` condition maps across all seven `@build-once-spa/*` packages to resolve `"types"` to compiled `./dist/*.d.ts` declarations rather than raw `./src/*.ts` files, while enabling `"customConditions": ["@openclient/source"]` in monorepo `tsconfig.base.json` so workspace builds stay cleanly source-linked. Downstream consumers using `moduleResolution: NodeNext` without `esModuleInterop: true` no longer fail `tsc --noEmit` inside packaged `src/*.ts` files.
  
  - Resolves `build-once-spa/Build-Once-SPA-Platform#365`.
- Updated dependencies [4d1c22d]
  - @build-once-spa/runtime-base-path@0.1.2

## 0.1.2

### Patch Changes

- 8712555: **What Changed & Why It Matters:** Promoted nine engineering, documentation, and workflow invariants to mechanical enforcement in `@build-once-spa/governance` (`1:1` mirrored unit tests with documented deterministic exemptions, `coverage.includes` completeness auditing, `#subpath` import enforcement, repo-wide composition-root defaults/env boundary checks, living package-doc sync, handoff freshness cadence, assign-at-start checks, explicit merge-queue validation, clickable reference hygiene, and living visual-doc provenance), fixed reusable deployment workflow SHA propagation (`Build-Once-SPA-Platform#360`), and brought every platform package and example application into full `v2.49` strict TypeScript and modular structural compliance.
  
  - Resolves `Build-Once-SPA-Platform#358`, `#359`, `#152`, `#150`, `#156`, `#179`, `#174`, `#173`, `#165`, `#292`, and `#360`.
- Updated dependencies [8712555]
  - @build-once-spa/runtime-base-path@0.1.1
