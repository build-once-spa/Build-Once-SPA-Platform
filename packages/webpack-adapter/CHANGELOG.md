# @build-once-spa/webpack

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
