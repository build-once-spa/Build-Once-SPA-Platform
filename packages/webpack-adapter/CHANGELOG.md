# @build-once-spa/webpack

## 0.1.5

### Patch Changes

- fbc70e8: Consolidate cross-package closed-world seam enums, `1+1` cross-package defaults, and `DEFAULT_META_TAG_NAME` into `@build-once-spa/contracts` and `@build-once-spa/runtime-base-path` (`#800`).
- Updated dependencies [fbc70e8]
  - @build-once-spa/runtime-base-path@0.3.1

## 0.1.4

### Patch Changes

- Updated dependencies [812d7b5]
  - @build-once-spa/runtime-base-path@0.3.0

## 0.1.3

### Patch Changes

- f910f30: Add configurable 3-class `runtimeEngines` structural lint (`class-a-browser`, `class-b-node`, `class-c-private`) enforcing `engines.node` lower-bound LTS hygiene (`RFC-001-RUNTIME-ENGINE-HYGIENE`), banning pure-JS upper bounds (`RFC-001-NO-PURE-JS-ENGINE-UPPER-BOUND`), validating root `devEngines.runtime` against `.nvmrc`, and removing Node `engines` constraints from pure Class A browser/isomorphic packages (`@build-once-spa/vite`, `@build-once-spa/webpack`) (`#487`).

## 0.1.2

### Patch Changes

- 482d723: Standardize root and workspace `package.json` contracts (`type: module`, `packageManager`, `devEngines`, `./package.json` exports, explicit `sideEffects`, scoped `engines`, and package metadata hygiene lint), add configurable workflow/CLI npm provenance (`--provenance` / `--no-provenance` / `auto` with per-package `publishConfig.provenance`), and align `@build-once-spa/agentic` observability and `aiContext` documentation (`#480`, `#177`, `#230`).
- Updated dependencies [482d723]
  - @build-once-spa/runtime-base-path@0.2.1

## 0.1.1

### Patch Changes

- Updated dependencies [8207184]
- Updated dependencies [963d667]
  - @build-once-spa/runtime-base-path@0.2.0

## 0.1.0

### Minor Changes

- Initial release of `@build-once-spa/webpack` (`BuildOnceSpaWebpackPlugin`) supporting Webpack 5 `compilation.hooks.processAssets`, `HtmlWebpackPlugin` or standalone `.html` assets, synchronous `__webpack_public_path__` bootstrap, and bundler-agnostic `transformAppShellHtml` (`'prerender'`, `'delayed'`, `'canvas-only'`).
