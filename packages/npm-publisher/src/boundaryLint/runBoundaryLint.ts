import { discoverPublishablePackages, topologicalSortPackages } from '../packageGraph.ts';
import { lintPackageExportMap } from './exportMapLint.ts';
import { auditPackageTarball } from './tarballAudit.ts';
import type { BoundaryLintOptions, WorkspaceBoundaryLintReport } from './types.ts';

/** Canonical schema version for workspace boundary-lint reports. */
export const BOUNDARY_LINT_SCHEMA_VERSION = '1.0' as const;

/** Runs explicit export-map, deep-import, and `npm pack --dry-run` tarball audits across a packages directory. */
export const runWorkspaceBoundaryLint = async (
  packagesDir: string,
  options: BoundaryLintOptions = {},
): Promise<WorkspaceBoundaryLintReport> => {
  const discovered = await discoverPublishablePackages(packagesDir);
  const sorted = topologicalSortPackages(discovered);
  const results: Array<{
    readonly name: string;
    readonly dir: string;
    readonly ok: boolean;
    readonly errors: ReadonlyArray<string>;
    readonly tarball?: Awaited<ReturnType<typeof auditPackageTarball>>;
  }> = [];

  for (const pkg of sorted) {
    const expRes = await lintPackageExportMap(pkg, {
      requireExplicitExports: options.requireExplicitExports ?? true,
      checkDeepImports: options.checkDeepImports ?? true,
      workspacePackages: options.workspacePackages ?? sorted,
    });
    const errors = [...expRes.errors];
    let tarball: Awaited<ReturnType<typeof auditPackageTarball>> | undefined;

    if (options.auditTarball ?? true) {
      tarball = await auditPackageTarball(pkg, {
        ...(options.runner !== undefined ? { runner: options.runner } : {}),
        ...(options.cacheDir !== undefined ? { cacheDir: options.cacheDir } : {}),
        ...(options.allowSourceMaps !== undefined ? { allowSourceMaps: options.allowSourceMaps } : {}),
      });
      errors.push(...tarball.errors);
    }

    results.push({
      name: pkg.name,
      dir: pkg.dir,
      ok: errors.length === 0,
      errors,
      ...(tarball !== undefined ? { tarball } : {}),
    });
  }

  return Object.freeze({
    schemaVersion: BOUNDARY_LINT_SCHEMA_VERSION,
    ok: results.every((r) => r.ok),
    packagesChecked: results.length,
    results,
  });
};
