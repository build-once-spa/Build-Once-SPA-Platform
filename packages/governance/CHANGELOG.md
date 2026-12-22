# @build-once-spa/governance

## 0.1.8

### Patch Changes

- 260571c: ## What Changed & Why It Matters
  
  Previously, `check-pr`'s `RFC-005 §2.6` visual evidence gate only checked for at least `2` hosted images across the entire Pull Request. In a multi-app monorepo (`PM-003`), a PR that modified 4 deployed websites could pass CI by attaching screenshots for only 1 site.
  
  - Extended `VisualEvidencePolicyConfig` additively with optional `surfaces` (`id`, `label`, `endpoint`, `globs`) and `sharedUiGlobs` fan-out so changing shared UI files automatically requires Before & After screenshots for every downstream deployed surface (`2 × N` hosted images plus per-surface mentions).
  - Added zero-config fallback detection when a PR modifies `>= 2` distinct `examples/<app>` or `apps/<app>` UI directories, while keeping single-surface repos 100% backwards compatible.

## 0.1.7

### Patch Changes

- 6c96cc8: Add `max-words` file-metric engine, atomic PR diff ceiling (`warnLines: 400`, `maxLines: 1000`, `chore:large-diff-approved` exemption), diff-scoped RFC-005 §2.6 UI PR visual evidence gate (`visualEvidence`), and Universal Floor + context-driven `Operational Readiness Checklist` gate and `render-checklist` CLI renderer. (`0.2.0` remains reserved for the `business-logic` alias sunset.)

## 0.1.6

### Patch Changes

- d00aebf: Add additive `aiContext` config and `build-once-gov context init|sync|check|handoff` for portable AI context (single `.ai/` source, generated vendor adapters, RFC pins from the manifest, 16,384-byte always-loaded budget, handoff ledger). Configs without `aiContext` behave identically. Version `0.2.0` stays reserved for the planned `business-logic` alias sunset.
- b38bbff: RFC-005 spec validator now accepts `SPEC-LAY-*` (layout) and `SPEC-MED-*` (media) ids, and accepts `business-logic` as a deprecated alias of `business` (sunset at 0.2.0). `rfc-score` pattern rules honor a line-scoped `// rfc-allow <RULE-ID>: <reason>` suppression (next line only; empty reason never suppresses).
