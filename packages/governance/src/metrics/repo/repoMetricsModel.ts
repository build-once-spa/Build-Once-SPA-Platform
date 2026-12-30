import type { MetricsSchemaVersion } from '../types.ts';

/** Breakdown of `lint.placement` findings across lifecycle, island, and gravity checks. */
export interface RepoPlacementHits {
  readonly total: number;
  readonly lifecycle: number;
  readonly islands: number;
  readonly gravity: number;
}

/** Workspace and module graph topology metrics for one repository root. */
export interface RepoGraphTopologyMetrics {
  readonly workspacePackageCount: number;
  readonly maxWaveDepth: number;
  readonly avgWaveDepth: number;
  readonly dependencyEdges: number;
  readonly cycleCount: number;
  readonly workspaceCycleCount: number;
  readonly moduleCycleCount: number;
  readonly internalBarrelCount: number;
  readonly placement: RepoPlacementHits;
}

/** Encapsulation and arrow-first purity metrics across non-test TypeScript source files. */
export interface RepoEncapsulationMetrics {
  readonly filesScanned: number;
  readonly maxExportsPerFile: number;
  readonly meanExportsPerFile: number;
  readonly maxUpwardRelativeImportDepth: number;
  readonly nonArrowFunctionCount: number;
  readonly arrowFunctionCount: number;
  readonly arrowFirstPct: number;
}

/** Byte and file counts for one detected distribution output directory. */
export interface DistDirMetric {
  readonly path: string;
  readonly fileCount: number;
  readonly rawBytes: number;
  readonly gzipBytes: number;
}

/** Dry-run `npm pack --dry-run --json` tarball size and entry count for one packable package. */
export interface PackTarballMetric {
  readonly name: string;
  readonly dir: string;
  readonly tarballBytes: number;
  readonly unpackedBytes: number;
  readonly entryCount: number;
}

/** Aggregated dist output and optional tarball footprint metrics for one repository. */
export interface RepoBundleSpaceMetrics {
  readonly distDirs: readonly DistDirMetric[];
  readonly totalRawBytes: number;
  readonly totalGzipBytes: number;
  readonly totalDistFiles: number;
  readonly tarballs: readonly PackTarballMetric[];
  readonly totalTarballBytes: number;
  readonly totalTarballEntries: number;
}

/** Per-field count of `package.json` manifests satisfying standard metadata hygiene fields. */
export interface PackageJsonFieldCoverage {
  readonly typeModule: number;
  readonly sideEffects: number;
  readonly packageJsonExport: number;
  readonly engines: number;
  readonly packageManager: number;
  readonly repository: number;
  readonly homepage: number;
  readonly bugs: number;
}

/** Aggregate `package.json` metadata completeness ratio across discovered manifests. */
export interface RepoManifestCompletenessMetrics {
  readonly manifestsScanned: number;
  readonly passedChecks: number;
  readonly totalChecks: number;
  readonly completenessRatio: number;
  readonly fieldHits: PackageJsonFieldCoverage;
}

/** Timing and exit status recorded for one verification command execution. */
export interface TimedCommandResult {
  readonly command: string;
  readonly ok: boolean;
  readonly exitCode: number | null;
  readonly durationMs: number;
}

/** Detected DX verification scripts and timed command totals for one repository. */
export interface RepoDxLatencyExtendedMetrics {
  readonly availableScripts: {
    readonly typecheck: string | null;
    readonly build: string | null;
    readonly test: string | null;
  };
  readonly timedCommandCount: number;
  readonly totalDurationMs: number;
}

/** Lint violation/warning rule counts and `*Like` interface escape-hatch totals. */
export interface RepoLintExtendedMetrics {
  readonly lintOk: boolean;
  readonly violationCount: number;
  readonly warningCount: number;
  readonly violationsByRule: Readonly<Record<string, number>>;
  readonly warningsByRule: Readonly<Record<string, number>>;
  readonly likeInterfaceCount: number;
}

/** Runtime and Smart TV bundle budget indicators for one repository. */
export interface RepoRuntimeBudgetsExtendedMetrics {
  readonly hasBenchTvScript: boolean;
  readonly hasBenchContainerScript: boolean;
  readonly distLibGzipKb: number | null;
  readonly smartTvCapKb: number;
  readonly distLibUnderSmartTvCap: boolean | null;
  readonly containerEagerGzipKb: number | null;
  readonly containerEagerCapKb: number;
}

/** Test file count and optional coverage summary percentages for one repository. */
export interface RepoTestHealthExtendedMetrics {
  readonly testFileCount: number;
  readonly coverageLinesPct: number | null;
  readonly coverageBranchesPct: number | null;
  readonly coverageFuncsPct: number | null;
}

/** AI context file presence and L0 token estimate metrics for one repository. */
export interface RepoAiContextExtendedMetrics {
  readonly hasAiDir: boolean;
  readonly agentsMdBytes: number;
  readonly geminiMdBytes: number;
  readonly agentsEstTokens: number;
}

/** Additive extended metrics payload captured when `--extended` is enabled. */
export interface RepoExtendedMetrics {
  readonly dxLatency: RepoDxLatencyExtendedMetrics;
  readonly lint: RepoLintExtendedMetrics;
  readonly runtimeBudgets: RepoRuntimeBudgetsExtendedMetrics;
  readonly testHealth: RepoTestHealthExtendedMetrics;
  readonly aiContext: RepoAiContextExtendedMetrics;
}

/** Complete point-in-time metrics snapshot captured for one repository root. */
export interface RepoMetricsSnapshot {
  readonly repoName: string;
  readonly rootDir: string;
  readonly repoCommitSha?: string | null;
  readonly topology: RepoGraphTopologyMetrics;
  readonly encapsulation: RepoEncapsulationMetrics;
  readonly bundleSpace: RepoBundleSpaceMetrics;
  readonly packageMetadata: RepoManifestCompletenessMetrics;
  readonly commands: readonly TimedCommandResult[];
  readonly extended?: RepoExtendedMetrics;
}

/** Schema-validated multi-repo metrics capture report. */
export interface RepoMetricsCaptureReport {
  readonly schemaVersion: MetricsSchemaVersion;
  readonly capturedAt: string;
  readonly toolVersion?: string;
  readonly captureCommand?: string;
  readonly repos: readonly RepoMetricsSnapshot[];
}

/** Input options for `captureRepoMetrics`. */
export interface CaptureRepoMetricsOptions {
  readonly roots?: readonly string[];
  readonly commands?: readonly string[];
  readonly distDirs?: readonly string[];
  readonly pack?: boolean;
  readonly extended?: boolean;
  readonly skipDirs?: readonly string[];
  readonly captureCommand?: string;
  readonly now?: () => Date;
  readonly commandRunner?: (cmd: string, cwd: string) => TimedCommandResult;
  readonly packRunner?: (pkgDir: string) => PackTarballMetric | null;
  readonly lintRunner?: (rootDir: string) => Promise<{ readonly ok: boolean; readonly violations: readonly string[]; readonly warnings?: readonly string[] }>;
}

/** Numeric Before vs. After delta for a single metric key. */
export interface MetricNumericDelta {
  readonly before: number;
  readonly after: number;
  readonly delta: number;
  readonly deltaPct: number | null;
}

/** Before vs. After comparison entry for a single repository key. */
export interface RepoMetricsDiffEntry {
  readonly repoKey: string;
  readonly status: 'matched' | 'added' | 'removed';
  readonly before?: RepoMetricsSnapshot;
  readonly after?: RepoMetricsSnapshot;
  readonly metrics: Readonly<Record<string, MetricNumericDelta>>;
}

/** Schema-validated Before vs. After diff report across captured repositories. */
export interface RepoMetricsDiffReport {
  readonly schemaVersion: MetricsSchemaVersion;
  readonly comparedAt: string;
  readonly entries: readonly RepoMetricsDiffEntry[];
}
