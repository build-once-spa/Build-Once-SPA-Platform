import type { InvariantRatchetMode } from '@build-once-spa/contracts/governance';

/** Category of a deterministic validator in `@build-once-spa/governance` or `@build-once-spa/deploy-cli`. */
export type DeterministicValidatorCategory =
  | 'lint'
  | 'coverage'
  | 'rfc'
  | 'changeset'
  | 'tracker'
  | 'security-privacy'
  | 'browser-ui'
  | 'live-origin';

/** Individual finding emitted by `runPublishSafetyAudit`. */
export interface PublishSafetyFinding {
  readonly file: string;
  readonly line?: number;
  readonly category: 'forbidden-file' | 'secret-pattern' | 'workstation-path' | 'forbidden-term';
  readonly severity: 'error' | 'warning';
  readonly message: string;
}

/** Options accepted by `runPublishSafetyAudit`. */
export interface PublishSafetyAuditOptions {
  readonly rootDir: string;
  readonly strict?: boolean;
  readonly includeTests?: boolean;
  readonly forbiddenTerms?: readonly string[];
  readonly skipDirs?: readonly string[];
  readonly allowlistFiles?: readonly string[];
}

/** Structured report returned by `runPublishSafetyAudit`. */
export interface PublishSafetyAuditReport {
  readonly ok: boolean;
  readonly strict: boolean;
  readonly filesScanned: number;
  readonly errorCount: number;
  readonly warningCount: number;
  readonly findings: readonly PublishSafetyFinding[];
}

/** Inventory descriptor for a consolidated deterministic validator across the platform. */
export interface DeterministicValidatorEntry {
  readonly id: string;
  readonly package: '@build-once-spa/governance' | '@build-once-spa/deploy-cli';
  readonly command?: string;
  readonly exportName: string;
  readonly category: DeterministicValidatorCategory;
  readonly deterministic: true;
  readonly description: string;
}

/** Enforcement mode for `build-once-gov check-bundles`. */
export type BundleGateMode = InvariantRatchetMode;

/** Single chunk entry emitted in a container `bundle-manifest.json`. */
export interface BundleManifestChunk {
  readonly fileName: string;
  readonly isEntry?: boolean;
  readonly imports?: readonly string[];
  readonly dynamicImports?: readonly string[];
  readonly moduleIds?: readonly string[];
}

/** Optional container bundle manifest describing entry, chunk graph, and module IDs. */
export interface BundleManifestLike {
  readonly entry?: string;
  readonly chunks: readonly BundleManifestChunk[];
}

/** Input options for `evaluateBundleGate`. */
export interface BundleGateOptions {
  readonly rootDir: string;
  readonly distDir?: string;
  readonly entry?: string;
  readonly manifestPath?: string;
  readonly maxEagerGzipKb?: number;
  readonly forbidEager?: readonly string[];
  readonly requirePreload?: readonly string[];
  readonly allowMockImports?: boolean;
  readonly mode?: BundleGateMode;
}

/** Per-chunk byte and module summary for an eager boot chunk. */
export interface BundleChunkSummary {
  readonly fileName: string;
  readonly rawBytes: number;
  readonly gzipBytes: number;
  readonly gzipKb: number;
  readonly moduleCount: number;
}

/** Result returned by `evaluateBundleGate`. */
export interface BundleGateReport {
  readonly ok: boolean;
  readonly mode: BundleGateMode;
  readonly distDir: string;
  readonly entry: string;
  readonly maxEagerGzipKb: number;
  readonly eagerRawBytes: number;
  readonly eagerGzipBytes: number;
  readonly eagerGzipKb: number;
  readonly eagerChunks: readonly BundleChunkSummary[];
  readonly preloadedHrefs: readonly string[];
  readonly violations: readonly string[];
  readonly warnings: readonly string[];
}
