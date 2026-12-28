# 4-Tier UI Verification Gate (`@build-once-spa/governance/ui-gate`)

Provides a strict-typed, dependency-injected 4-tier verification gate and pure CDP builders so CI pipelines and downstream browser apps enforce boundary, cross-feature, pointer-drag, and WCAG contrast invariants uniformly.

## Why `@build-once-spa/governance/ui-gate` (5-Axis Placement Proof)

1. **Zero Runtime Dependencies:** Pure TypeScript helpers (`buildCdpPointerDragSequence`, `buildMediaEmulationParams`, `computeWcagContrastRatio`, `assertLightDarkShadowContrast`) with zero DOM, Web Component, or Playwright runtime coupling.
2. **Dependency-Injected Port (`FourTierUiGateRunner`):** Decouples policy evaluation (`runFourTierUiVerificationGate`, `formatFourTierUiGateMarkdown`) from browser transport so any Playwright, Puppeteer, or raw CDP runner plugs in cleanly.
3. **Cross-Repo Governance Alignment:** Lives alongside `pr`, `coverage-gate`, and `rfc` verification contracts under `@build-once-spa/governance` (`schemaVersion: '1.0'`), avoiding duplicate gate logic in UI component libraries.
4. **Subpath Isolation:** Exposed at `@build-once-spa/governance/ui-gate` so lightweight consumers never load the TypeScript AST linter.
5. **Bounded Strict Modules:** Arrow-first strict TypeScript (`<= 150` LOC per source module, `<= 4` value exports) with 1:1 mirrored unit tests.

## 4-Tier Workflow

| Tier | Scope | Enforced Invariants |
| :--- | :--- | :--- |
| **Tier 1** | Happy Paths | Every `route` renders `expectSelector` with `expectText`. |
| **Tier 2** | Boundary & Media | `minWidthPx >= 320`, `zeroValue === 0`, finite `min < max`, `prefers-reduced-motion`, `forced-colors`, optional `prefers-color-scheme`. |
| **Tier 3** | Cross-Feature Matrix | Ordered transitions (`fromState -> action -> toState`, e.g., `tv-720p -> drag+light-mode -> shadow-dom-border`). |
| **Tier 4** | Real CDP + WCAG | Deterministic `Input.dispatchMouseEvent` drags + Light/Dark Shadow DOM contrast (`>= 4.5` text, `>= 3.0` large/UI). |

## Quick Example

```ts
import {
  formatFourTierUiGateMarkdown,
  runFourTierUiVerificationGate,
  type FourTierUiGateRunner,
  type FourTierUiGateSpec,
} from '@build-once-spa/governance/ui-gate';

const report = await runFourTierUiVerificationGate(spec, runner);
if (!report.ok) console.error(formatFourTierUiGateMarkdown(report));
```

## Error Codes

`runFourTierUiVerificationGate()` returns `FourTierUiGateReport` (`ok: false`, `exitCode: 1`) with deduplicated `errorCodes`: `INVALID_SPEC`, `TIER1_HAPPY_PATH_FAILED`, `TIER2_BOUNDARY_FAILED`, `TIER3_MATRIX_FAILED`, `TIER4_CDP_DRAG_FAILED`, `TIER4_CONTRAST_FAILED`, `INVALID_COLOR_INPUT`, and `RUNNER_ERROR`.

See [`@build-once-spa/governance` README](../README.md) and [`src/ui-gate/index.ts`](../src/ui-gate/index.ts).
