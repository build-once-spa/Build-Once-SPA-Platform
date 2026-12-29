import fs from 'node:fs/promises';
import path from 'node:path';
import { lintPackageExportMap } from './boundaryLint/exportMapLint.ts';
import { auditPackageTarball } from './boundaryLint/tarballAudit.ts';
import type { BoundaryLintOptions } from './boundaryLint/types.ts';
import type { DiscoveredPackage } from './types.ts';

/** Options controlling manifest, export-map, deep-import, and tarball hygiene checks. */
export interface ValidatePackageOptions {
  readonly boundaryLint?: boolean | BoundaryLintOptions;
}

const checkEntryExists = async (
  dir: string,
  relPath: string,
  fieldLabel: 'main' | 'types',
): Promise<string | null> => {
  const fullPath = path.resolve(dir, relPath);
  try {
    await fs.access(fullPath);
    return null;
  } catch {
    return `Declared ${fieldLabel} entry does not exist: ${relPath}`;
  }
};

/**
 * Validates required manifest metadata (name, semver, license, entrypoints),
 * verifies build outputs exist on disk, and enforces boundary/tarball hygiene when enabled.
 */
export const validatePackageForPublish = async (
  pkg: DiscoveredPackage,
  options: ValidatePackageOptions = {},
): Promise<string[]> => {
  const errors: string[] = [];

  if (!pkg.name) errors.push('Missing package "name".');
  if (!/^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/.test(pkg.version)) {
    errors.push(`Invalid semver version "${pkg.version}".`);
  }
  if (!pkg.manifest.license) errors.push('Missing "license" field.');
  if (!pkg.manifest.main && !pkg.manifest.exports) {
    errors.push('Package must declare "main" or "exports".');
  }

  if (pkg.manifest.main) {
    const err = await checkEntryExists(pkg.dir, pkg.manifest.main, 'main');
    if (err) errors.push(err);
  }
  if (pkg.manifest.types) {
    const err = await checkEntryExists(pkg.dir, pkg.manifest.types, 'types');
    if (err) errors.push(err);
  }

  const boundaryCfg = typeof options.boundaryLint === 'object' ? options.boundaryLint : undefined;
  const strictBoundaries = Boolean(options.boundaryLint);

  if (strictBoundaries || pkg.manifest.exports) {
    const expRes = await lintPackageExportMap(pkg, {
      requireExplicitExports: boundaryCfg?.requireExplicitExports ?? strictBoundaries,
      checkDeepImports: boundaryCfg?.checkDeepImports ?? strictBoundaries,
      ...(boundaryCfg?.workspacePackages !== undefined ? { workspacePackages: boundaryCfg.workspacePackages } : {}),
    });
    errors.push(...expRes.errors);
  }

  if (strictBoundaries && (boundaryCfg?.auditTarball ?? true)) {
    const tarballRes = await auditPackageTarball(pkg, {
      ...(boundaryCfg?.runner !== undefined ? { runner: boundaryCfg.runner } : {}),
      ...(boundaryCfg?.cacheDir !== undefined ? { cacheDir: boundaryCfg.cacheDir } : {}),
      ...(boundaryCfg?.allowSourceMaps !== undefined ? { allowSourceMaps: boundaryCfg.allowSourceMaps } : {}),
    });
    errors.push(...tarballRes.errors);
  }

  return errors;
};
