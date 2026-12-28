import type { CommandRunner, DiscoveredPackage } from '../types.ts';

/** Canonical schema version for boundary-lint and tarball-audit reports. */
export type BoundaryLintSchemaVersion = '1.0';

/** Options controlling `exportMapLint` checks on a publishable package. */
export interface ExportMapLintOptions {
  readonly requireExplicitExports?: boolean;
  readonly checkTargetsExist?: boolean;
  readonly checkDeepImports?: boolean;
  readonly workspacePackages?: ReadonlyArray<DiscoveredPackage>;
}

/** Deterministic export-map and cross-package import boundary check outcome. */
export interface ExportMapLintResult {
  readonly ok: boolean;
  readonly packageName: string;
  readonly errors: ReadonlyArray<string>;
}

/** One forbidden file leak detected inside an `npm pack --dry-run --json` tarball. */
export interface TarballLeak {
  readonly path: string;
  readonly reason: string;
}

/** Options controlling `npm pack --dry-run --json` tarball hygiene auditing. */
export interface TarballAuditOptions {
  readonly runner?: CommandRunner;
  readonly cacheDir?: string;
  readonly allowSourceMaps?: boolean;
  readonly env?: Record<string, string | undefined>;
}

/** Deterministic tarball hygiene audit result for one package. */
export interface TarballAuditResult {
  readonly ok: boolean;
  readonly packageName: string;
  readonly fileCount: number;
  readonly unpackedBytes: number;
  readonly leaks: ReadonlyArray<TarballLeak>;
  readonly errors: ReadonlyArray<string>;
}

/** Combined package boundary lint configuration passed to `validatePackageForPublish` / `buildPublishPlan`. */
export interface BoundaryLintOptions {
  readonly requireExplicitExports?: boolean;
  readonly checkDeepImports?: boolean;
  readonly auditTarball?: boolean;
  readonly cacheDir?: string;
  readonly allowSourceMaps?: boolean;
  readonly runner?: CommandRunner;
  readonly workspacePackages?: ReadonlyArray<DiscoveredPackage>;
}

/** Restorable staged manifest handle returned by `stageManifestWithoutSourceCondition`. */
export interface StagedManifestHandle {
  readonly manifestPath: string;
  readonly modified: boolean;
  restore(): Promise<void>;
}

/** Aggregated boundary lint report emitted by `boundary-lint` CLI and API. */
export interface WorkspaceBoundaryLintReport {
  readonly schemaVersion: BoundaryLintSchemaVersion;
  readonly ok: boolean;
  readonly packagesChecked: number;
  readonly results: ReadonlyArray<{
    readonly name: string;
    readonly dir: string;
    readonly ok: boolean;
    readonly errors: ReadonlyArray<string>;
    readonly tarball?: TarballAuditResult;
  }>;
}
