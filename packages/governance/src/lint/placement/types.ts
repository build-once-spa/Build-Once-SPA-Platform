import type { PackageEnvironmentKind, PackageLifecycleKind } from '#config/types/lintPolicy.ts';

/** Resolved workspace package metadata and topological wave depth for placement checks. */
export interface PlacementPackageContext {
  readonly name: string;
  readonly dir: string;
  readonly relDir: string;
  readonly depth: number;
  readonly dependencies: readonly string[];
  readonly lifecycle?: PackageLifecycleKind;
  readonly environment?: PackageEnvironmentKind;
}

/** Structured warnings and violations returned by deterministic placement checks. */
export interface PlacementCheckResult {
  readonly warnings: readonly string[];
  readonly violations: readonly string[];
}
