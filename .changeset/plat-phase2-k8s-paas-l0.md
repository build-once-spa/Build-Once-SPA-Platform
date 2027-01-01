---
'@build-once-spa/k8s-paas': patch
---

Phase-2 L0 lift: narrow `Record<string, ...>` hotspots in `types.ts` and `overlayMerge.ts` and lift remaining canary, GitOps, SSA, reaper, and validation discriminants into frozen enums with `is*` runtime guards.
