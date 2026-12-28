---
name: component-library-publishing
description: >-
  Guides packaging and releasing granular zero-framework Web Component
  packages with clean ESM exports, sideEffects flags, CSS/asset bundling, and
  consumer semver synchronization. Use when splitting, building, or validating
  reusable UI component packages.
---

# Granular Component Library Packaging & Publishing

## 1. Package Boundary & Manifest Invariants

1. **Strict tree-shakeable ESM:** Set `"type": "module"`, `"sideEffects": false`, explicit `"exports"` with `"types"` before `"import"`, and narrow `"files"` whitelists (`dist/`, `README.md`, `LICENSE`).
2. **No raw source leaks:** Consumers import compiled `dist/` JavaScript and `.d.ts` declarations — never uncompiled `.ts` paths or internal `src/` relative ladders.
3. **Topological layering:** Order component packages cleanly (`core/utils` -> `primitives` -> `domain-widgets` -> `umbrella`) with zero circular dependencies.

## 2. Build, Tarball & Consumer Verification

- **Pack audit:** Inspect tarball contents (`npm pack --dry-run --cache /tmp/npm-cache-audit`) to verify zero tests, fixtures, `.env` files, or private artifacts are included.
- **Custom element safety:** Guard `customElements.define` idempotently (`if (!customElements.get(tag))`) and keep SSR module imports free of top-level `window`/`document` side effects.
- **Consumer dry-run:** Verify downstream consumer resolution against a local mock/Verdaccio registry before tagging a release.
