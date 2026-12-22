# @build-once-spa/npm-publisher

## 0.1.2

### Patch Changes

- 64c379f: ### What Changed & Why It Matters
  
  Hardens `executePublishPlan` against npm registry CDN read-after-write lag when back-to-back PRs trigger topological publishing: if `npm publish` returns `E403 You cannot publish over the previously published versions` (or `EPUBLISHCONFLICT`) because the version was just published moments earlier, `@build-once-spa/npm-publisher` now records it as an idempotent `skipped` entry and continues publishing remaining packages in topological order instead of aborting.
