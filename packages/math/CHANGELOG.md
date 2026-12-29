# @build-once-spa/math

## 0.2.1

### Patch Changes

- 482d723: Standardize root and workspace `package.json` contracts (`type: module`, `packageManager`, `devEngines`, `./package.json` exports, explicit `sideEffects`, scoped `engines`, and package metadata hygiene lint), add configurable workflow/CLI npm provenance (`--provenance` / `--no-provenance` / `auto` with per-package `publishConfig.provenance`), and align `@build-once-spa/agentic` observability and `aiContext` documentation (`#480`, `#177`, `#230`).

## 0.2.0

### Minor Changes

- 88fcfeb: Create canonical Wave-0 `@build-once-spa/math` package (`./scalar`, `./geometry`, `./scroll`, `./stats`, `./quantize`, `.`), migrate `@build-once-spa/governance` off its local continuous quantizer copy, add `newFilesStrictness` / `baseRef` / `newFiles` ratcheting to `lint.functions`, and enable `0.25` / new-file `1.0` enforcement across Platform.
