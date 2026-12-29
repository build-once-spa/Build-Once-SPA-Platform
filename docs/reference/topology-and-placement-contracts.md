# Topology, Wave-Depth, Placement & Publish-Graph Contracts

> Property-by-property interface contracts and plain-language intent for `@build-once-spa/governance` (`check-deps`, `metrics`, `placement`) and `@build-once-spa/npm-publisher`.

---

## Problem Solved

Teams refactoring monorepos need deterministic answers to four structural questions: **what order packages build and publish in**, **which dependency chain sets the longest wave depth**, **which folders are hitchhiking in the wrong package**, and **whether runtime imports stay free of cycles**. This reference documents every input parameter and output field backing those checks.

```mermaid
flowchart LR
  P["package.json + TS AST"] --> K["Kahn BFS (Package Waves & Critical Path)"]
  P --> T["Tarjan SCC (File-Level Runtime vs Full DAG)"]
  P --> PL["Placement Engine (Islands, Gravity, Lifecycle)"]
  P --> NP["Publish Graph (topologicalSortPackages)"]
```

---

## 1. Package Wave Depth & Cycle Contracts

Source: `packages/governance/src/lint/dependencyDepthCheck.ts` and `packages/governance/src/config/types/dependencyDepthPolicy.ts`.

### Input: `LintDependencyDepthConfig`

| Property | Type | Technical & Plain-Language Intent |
| :--- | :--- | :--- |
| `mode` | `'off' \| 'warn' \| 'error'` | Controls whether depth and cycle findings are ignored (`off`), emitted as warnings (`warn`), or fail CI (`error`). |
| `packagesDir` | `string` | Relative workspace directory under `rootDir` containing package manifests (default `'packages'`). |
| `scope` | `string` | Optional npm scope filter (such as `'@openwebclient'`) so only scoped packages enter the workspace DAG. |
| `warnDepth` | `number` | Soft wave-depth threshold where a package begins emitting warnings before hitting the hard ceiling. |
| `maxDepth` | `number` | Hard ceiling on topological wave depth; in `error` mode, non-excluded packages with `depth > maxDepth` fail CI. |
| `excludePackages` | `readonly string[]` | Package names exempt from depth caps (such as legacy facades); still included in the report with `excluded: true`. |

### Output: `WorkspacePackageDepthMetric` (per package)

| Property | Type | Technical & Plain-Language Intent |
| :--- | :--- | :--- |
| `name` | `string` | Package name from `package.json`. |
| `dir` | `string` | Relative folder path from repository root. |
| `depth` | `number` | Minimum Kahn BFS wave index (`0` for leaves, `1 + max(dep.depth)` otherwise); sets parallel build/publish stage. |
| `fanIn` | `number` | Count of internal packages depending on this package (higher `fanIn` means wider breaking-change blast radius). |
| `fanOut` | `number` | Count of internal packages this package imports (higher `fanOut` marks heavier orchestrators or facades). |
| `dependencies` | `readonly string[]` | Sorted direct internal workspace dependencies imported by this package. |
| `excluded` | `boolean` | `true` when matched by `excludePackages`. |

### Output: `WorkspaceDependencyDepthReport`

| Property | Type | Technical & Plain-Language Intent |
| :--- | :--- | :--- |
| `packages` | `readonly WorkspacePackageDepthMetric[]` | Per-package depth, fan-in, fan-out, and exclusion metrics. |
| `internalEdges` | `number` | Total directed workspace dependency edges across discovered packages. |
| `waveCount` | `number` | Sequential build/publish waves required (`maxDepth + 1` when acyclic). |
| `maxDepth` | `number` | Longest topological wave chain across all packages. |
| `maxIncludedDepth` | `number` | Highest `depth` excluding `excludePackages`; evaluated against `maxDepth`. |
| `criticalPath` | `readonly string[]` | Exact ordered package chain (`leaf -> ... -> top`) causing `maxDepth`; cut or split an edge here to flatten waves. |
| `cycles` | `readonly string[]` | Canonicalized circular rings (`A -> B -> A`) extracted by DFS on unpeeled Kahn nodes; empty when acyclic. |
| `warnings` / `violations` | `readonly string[]` | Policy messages grouped by severity. |

---

## 2. File-Level Tarjan SCC & Topology Contracts

Source: `packages/governance/src/metrics/types.ts`. Analyzes **runtime** (value imports) separately from **full** (runtime plus `import type`) edges.

### Input: `AnalyzeTopologyOptions`

| Property | Type | Technical & Plain-Language Intent |
| :--- | :--- | :--- |
| `rootDir` | `string` | Absolute path to the repository root. |
| `targetSubdir` | `string` | Subdirectory to scan (defaults to `'packages'`). |
| `skipDirs` | `readonly string[]` | Directory names skipped during scan (`dist`, `node_modules`, `coverage`). |
| `includeTests` | `boolean` | Includes test files in the graph when `true` (default `false` so test harnesses do not skew production topology). |

### Output: `TopoGraphMetrics` (`runtime` & `full`)

| Property | Type | Technical & Plain-Language Intent |
| :--- | :--- | :--- |
| `nodeCount` | `number` | Total TypeScript source files analyzed. |
| `edgeCount` | `number` | Total resolved file-to-file import edges. |
| `sccCount` | `number` | Tarjan Strongly Connected Components count; equals `nodeCount` when every file is acyclic (`0` cycles). |
| `cycles` | `readonly (readonly string[])[]` | Strongly connected components with `>= 2` files (or self-loops), listing exact circular file groups. |
| `maxDepth` | `number` | Longest directed path in the condensed SCC DAG (worst-case transitive file import chain). |
| `avgReach` | `number` | Mean transitive files reachable per source file; lower values mean tighter isolation and faster typechecks. |
| `isolatedCount` | `number` | Files with zero incoming and zero outgoing edges (standalone CLIs or dead modules). |

### Output: `TopologicalAnalysisReport`

| Property | Type | Technical & Plain-Language Intent |
| :--- | :--- | :--- |
| `schemaVersion` | `'1.0'` | Schema version for deterministic `metrics capture` and `metrics diff` comparisons. |
| `scope` | `string` | Resolved `targetSubdir` scanned. |
| `undeclaredBarrelCount` / `undeclaredBarrels` | `number` / `readonly string[]` | Internal `index.ts` barrels not declared in `package.json` `"exports"`, which hide transitive coupling. |
| `barrelImportCount` | `number` | Count of imports passing through a barrel instead of targeting a leaf module directly. |
| `phantomEdgeCount` | `number` | Extra edges introduced via barrel indirection or type-only coupling beyond direct runtime imports. |
| `runtime` / `full` | `TopoGraphMetrics` | Separate graph summaries for browser/Node execution (`runtime`) vs. full `tsc` compilation (`full`). |

---

## 3. Deterministic Placement & Grouping Contracts

Source: `packages/governance/src/config/types/lintPolicy.ts` and `packages/governance/src/lint/placement/types.ts`. Replaces subjective folder debates with five static checks: lifecycle boundaries, **islands**, **gravity**, generic buckets, and skill domain affinity.

### Enums & Per-Package Metadata

- **`PackageLifecycleKind`** (`'prod-runtime' | 'build-time' | 'dev-test-ci'`): Declares *when* code runs so test fixtures or build scripts never leak into production bundles.
- **`PackageEnvironmentKind`** (`'isomorphic-pure' | 'browser-dom' | 'node-cli' | 'cloud-iac'`): Declares *where* code runs so `window`/`document` or `node:fs` never leak into pure isomorphic libraries.
- **`LintPlacementPackageMetadata`**: `{ lifecycle?, environment? }` per-package override record.

### Input: `LintPlacementConfig` (`ResolvedLintPlacementConfig`)

| Property | Type | Technical & Plain-Language Intent |
| :--- | :--- | :--- |
| `mode` | `'off' \| 'warn' \| 'error'` | Severity gate for all placement checks. |
| `lifecycle` / `environment` | Enum values | Default repository-wide lifecycle and environment when a package has no explicit override. |
| `packages` | `Readonly<Record<string, LintPlacementPackageMetadata>>` | Per-package `{ lifecycle, environment }` map keyed by package name or relative directory. |
| `multiUtilityPackages` | `readonly string[]` | Allowlist for intentional multi-tool packages (such as `primitives`) exempt from `checkDisconnectedIslands`. |
| `exemptSubdirs` | `readonly string[]` | Subdirectory names skipped by island and gravity scans (such as `__fixtures__`). |
| `checkDisconnectedIslands` | `boolean` | Flags any `src/<subdir>/` with **zero** intra-package edges to sibling subdirs (**island**: hitchhiking code belonging in its own package). |
| `checkLifecycleBoundaries` | `boolean` | Flags forbidden lifecycle or environment imports (such as DOM globals in `'isomorphic-pure'` packages). |
| `checkDependencyGravity` | `boolean` | Flags files whose transitive dependencies all live strictly below their current package wave (**gravity**: file belongs in a lower wave). |
| `genericBuckets` (`genericBucketNames`) | `boolean \| readonly string[]` | Flags vague grab-bag directories (`utils`, `helpers`, `common`, `misc`, `skills`). |
| `skillDomainAffinity` | `boolean` | Ensures agent `SKILL.md` directories live inside their owning domain package rather than a central monolith. |

### Internal Context & Output (`placement/types.ts`)

| Interface & Field | Type | Technical & Plain-Language Intent |
| :--- | :--- | :--- |
| `PlacementPackageContext` | `{ name, dir, relDir, depth, dependencies, lifecycle?, environment? }` | Package metadata joined with its Kahn topological `depth` so gravity checks know which wave a file sits in. |
| `PlacementCheckResult` | `{ warnings: readonly string[], violations: readonly string[] }` | Uniform result object emitted by every placement rule. |

---

## 4. Publish Graph Contract (`@build-once-spa/npm-publisher`)

Source: `packages/npm-publisher/src/types.ts` and `packages/npm-publisher/src/packageGraph.ts`.

| Interface & Field | Type | Technical & Plain-Language Intent |
| :--- | :--- | :--- |
| `DiscoveredPackage` | `{ name, version, dir, manifestPath, manifest, internalDependencies }` | Immutable record emitted by `discoverPublishablePackages` for every non-private package; sorted by `topologicalSortPackages` (Kahn's BFS) so dependencies always publish before dependents. |

---

## Where to Go Next

- [**← Back to Reference Index**](./README.md)
- [**Repo Metrics Capture & Diff Engine →**](./repo-metrics.md)
- [**`@build-once-spa/governance` README →**](../../packages/governance/README.md)
- [**`@build-once-spa/npm-publisher` README →**](../../packages/npm-publisher/README.md)
