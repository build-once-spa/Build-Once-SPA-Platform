---
"@build-once-spa/governance": patch
"@build-once-spa/agentic": patch
"@build-once-spa/deploy-cli": patch
"@build-once-spa/npm-publisher": patch
"@build-once-spa/cdk-spa-preview": patch
"@build-once-spa/runtime-base-path": patch
"@build-once-spa/vite": patch
---

**What Changed & Why It Matters:** Updated `package.json` `#subpath` `"imports"` condition maps across all seven `@build-once-spa/*` packages to resolve `"types"` to compiled `./dist/*.d.ts` declarations rather than raw `./src/*.ts` files, while enabling `"customConditions": ["@openclient/source"]` in monorepo `tsconfig.base.json` so workspace builds stay cleanly source-linked. Downstream consumers using `moduleResolution: NodeNext` without `esModuleInterop: true` no longer fail `tsc --noEmit` inside packaged `src/*.ts` files.

- Resolves `build-once-spa/Build-Once-SPA-Platform#365`.
