<div align="center">

# Reference — Repo-Agnostic Metrics Capture & Before/After Diff Engine

**Authoritative specification for `@build-once-spa/governance/metrics`, `@build-once-spa/agentic/metrics`, `build-once-gov metrics`, and `build-once-agentic metrics`.**

[![Diataxis: Reference](https://img.shields.io/badge/Quadrant-Reference-0ea5e9.svg)](#captured-metric-dimensions)

**Jump to:** &nbsp; [**← Reference Index**](./README.md) &nbsp;·&nbsp; [**CLI Commands →**](#cli-commands) &nbsp;·&nbsp; [**Captured Dimensions →**](#captured-metric-dimensions) &nbsp;·&nbsp; [**Programmatic API →**](#programmatic-api)

</div>

---

## Problem Solved

Engineering improvements—modularizing packages, removing undeclared barrels, converting legacy functions to arrow-first TypeScript, or shrinking `dist/` bundles—need repeatable Before vs. After measurements across any single-package or workspace repository without writing one-off scripts or hardcoding repository names.

`@build-once-spa/governance/metrics` reuses the platform's existing AST, dependency-depth, topology, and placement scanners directly (`analyzeWorkspaceDependencyDepth`, `analyzeRepoTopology`, `runPlacementChecks`, `countModuleExports`, `checkPreferArrowFunctions`, `countParentDepth`) and emits deterministic JSON and Markdown diff reports. `@build-once-spa/agentic/metrics` delegates to the same implementation with zero duplicated logic.

---

## CLI Commands

Both `build-once-gov metrics` and `build-once-agentic metrics` share the exact same subcommands and flags:

```bash
# Capture a baseline snapshot across one or multiple arbitrary repo roots
npx build-once-gov metrics capture --root . --pack --cmd "npm run lint" --json before.json --md before.md
npx build-once-agentic metrics capture --repo ./repo-a --repo ./repo-b --json after.json

# Compare Before vs. After snapshots and emit JSON + Markdown delta tables
npx build-once-gov metrics diff --before before.json --after after.json --json diff.json --md diff.md
```

| Subcommand | Flags | Behavior |
| :--- | :--- | :--- |
| `capture` | `--root <path>`, `--repo <path>` *(repeatable)*, `--cmd "<script>"` *(repeatable)*, `--dist-dir <path>` *(repeatable)*, `--pack`, `--json [<out.json>]`, `--md [<out.md>]` | Scans 1+ arbitrary repo roots (defaults to `--root .`), runs optional timed commands, optionally runs `npm pack --dry-run --json` on non-private packages, and writes/prints JSON or Markdown (`0` ok, `2` usage error). |
| `diff` | `--before <before.json>`, `--after <after.json>`, `--json [<out.json>]`, `--md [<out.md>]` | Matches repositories by `repoName` (`matched`, `added`, `removed`), computes numeric deltas and percentage changes, and writes/prints JSON or Markdown (`0` ok, `2` missing/invalid input). |

---

## Captured Metric Dimensions

All dimensions fall back gracefully when optional structures (such as `packages/`, `dist/`, or `npm pack` metadata) are absent in single-package repositories.

| Dimension | Fields | Source Scanner Reused |
| :--- | :--- | :--- |
| **Report Provenance (`1.1`)** | `schemaVersion` (`"1.1"`), `capturedAt`, `toolVersion`, `captureCommand`, `repos[].repoCommitSha` (`git rev-parse HEAD` or `null` if non-git) | `@build-once-spa/governance/package.json` + `git rev-parse HEAD` (`diffRepoMetrics` remains backwards-compatible with `"1.0"` baselines) |
| **Graph Topology** | `workspacePackageCount`, `maxWaveDepth`, `avgWaveDepth`, `dependencyEdges`, `cycleCount` (`workspaceCycleCount` + `moduleCycleCount`), `internalBarrelCount`, `placement.{total,lifecycle,islands,gravity}` | `analyzeWorkspaceDependencyDepth`, `analyzeRepoTopology`, `runPlacementChecks` |
| **Encapsulation & Purity** | `filesScanned`, `maxExportsPerFile`, `meanExportsPerFile`, `maxUpwardRelativeImportDepth`, `nonArrowFunctionCount`, `arrowFunctionCount`, `arrowFirstPct` | `countModuleExports`, `collectSpecifiers` + `countParentDepth`, `checkPreferArrowFunctions` (`strictness=1`) |
| **Bundle / Dist Space** | `distDirs[].{path,fileCount,rawBytes,gzipBytes}`, `totalRawBytes`, `totalGzipBytes`, `totalDistFiles`, `tarballs[]`, `totalTarballBytes`, `totalTarballEntries` | Auto-detected `dist`/`dist-*`/`build`/`out` + `--dist-dir` + optional `npm pack --dry-run --json` |
| **Manifest Completeness** | `manifestsScanned`, `passedChecks`, `totalChecks`, `completenessRatio`, `fieldHits.{typeModule,sideEffects,packageJsonExport,engines,packageManager,repository,homepage,bugs}` | Root, `packages/*`, and `apps/*` `package.json` scanner (`8` checks per manifest) |
| **Command Timings** | `commands[].{command,ok,exitCode,durationMs}` | Sequential timed command runner per `--cmd` entry |

---

## Programmatic API

Import directly from `@build-once-spa/governance/metrics` (or `@build-once-spa/agentic/metrics`):

```ts
import {
  captureRepoMetrics,
  diffRepoMetrics,
  formatDiffReportMarkdown,
} from '@build-once-spa/governance/metrics';

const before = await captureRepoMetrics({ roots: ['/path/to/repo-before'], pack: true });
const after = await captureRepoMetrics({ roots: ['/path/to/repo-after'], pack: true });
const diff = diffRepoMetrics(before, after);
console.log(formatDiffReportMarkdown(diff));
```

---

## Where to Go Next

- [**← Back to Reference Index**](./README.md)
- [**Topology, Wave-Depth & Placement Contracts →**](./topology-and-placement-contracts.md)
- [**`@build-once-spa/governance` README →**](../../packages/governance/README.md)
- [**`@build-once-spa/agentic` README →**](../../packages/agentic/README.md)
