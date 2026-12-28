# `@build-once-spa/math`

Zero-dependency Wave-0 deterministic math primitives for scalar bounds/interpolation, 2D spatial geometry, virtualized scroll ranges, bandit/telemetry statistics, and continuous-to-discrete quantization (`sideEffects: false`, `0` runtime dependencies).

## Quickstart

```ts
import { clamp, lerp, remap, snap } from '@build-once-spa/math/scalar';
import { directionalDistance, findNearestRectCandidate, rectsOverlap } from '@build-once-spa/math/geometry';
import { computeScrollSnapOffset, computeVirtualWindowRange } from '@build-once-spa/math/scroll';
import { ewma, percentile, sampleBeta, ucb1Score } from '@build-once-spa/math/stats';
import { createContinuousQuantizer, createUniformQuantizer } from '@build-once-spa/math/quantize';
```

## Subpaths & Contracts

| Subpath | Exports | Notes |
| :--- | :--- | :--- |
| `.` | Root barrel | Re-exports all subpath symbols. |
| `./scalar` | `clamp`, `snap`, `lerp`, `inverseLerp`, `remap` | Handles inverted bounds, zero-span ranges, and non-finite inputs. |
| `./geometry` | `Point2D`, `Rect2D`, `DirectionalAxis`, `DirectionalDistanceOptions`, `rectCenter`, `rectsOverlap`, `rectIntersectionArea`, `directionalDistance`, `findNearestRectCandidate` | 2D AABB overlap/intersection and orthogonal-weighted focus scoring. |
| `./scroll` | `VirtualWindowInput`, `VirtualWindowRange`, `computeVirtualWindowRange`, `computeScrollSnapOffset`, `easeOutCubic`, `easeInOutCubic`, `interpolateScrollOffset` | Virtualized track windowing, snap offsets, and cubic easing. |
| `./stats` | `Ucb1ArmLike`, `ewma`, `quantile`, `percentile`, `sampleNormal`, `sampleGamma`, `sampleBeta`, `ucb1Score`, `selectUcb1Index` | EWMA, quantiles, Box-Muller Normal, Marsaglia-Tsang Gamma/Beta, UCB1. |
| `./quantize` | `ContinuousBand`, `ContinuousQuantizerSpec`, `ContinuousQuantizer`, `createContinuousQuantizer`, `createUniformQuantizer` | Immutable continuous-to-discrete band mapper with optional hysteresis. |

## Where to Go Next

- [`@build-once-spa/governance`](../governance/README.md) — Uses `@build-once-spa/math/quantize`
- [`@build-once-spa/contracts`](../contracts/README.md) — Zero-dependency structural contracts
